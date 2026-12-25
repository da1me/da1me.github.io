import { h, fill, marked, typeset } from '../dom.js'
import { t, num, getLang } from '../i18n.js'
import { loadSearch, loadEnglishSearch } from '../data.js'
import { createSearch, findHymnals, highlight, numberQuery } from '../search.js'
import { fold } from '../text.js'
import { glossOf } from '../lexicon.js'
import { hymnalLink, hymnLink, searchLink, hymnId } from '../links.js'
import { showMore, hymnTitle } from './parts.js'

const engines = {}

/** Each language is loaded and indexed once; after that, searching is instant. */
function engine (lang, load, watch) {
  const request = load(watch)
  if (!engines[lang]) {
    engines[lang] = request.then(createSearch)
    engines[lang].catch(() => { delete engines[lang] })
  }
  return engines[lang]
}

const engineFor = watch => Promise.all([
  engine('pt', loadSearch, watch),
  getLang() === 'en' ? engine('en', loadEnglishSearch) : null
])

/** Start loading while the visitor is still choosing what to type. */
export const warmUp = () => { engineFor().catch(() => { /* reported when they search */ }) }

/** What to offer in place of an empty box. */
export const examples = () => (getLang() === 'en'
  ? ['hummingbird', 'force of the forest', 'cruzeiro 29']
  : ['beija-flor', 'eu pisei na terra fria', 'cruzeiro 29'])

export const exampleLinks = () => examples().map(q => h('a', { class: 'chip', href: searchLink(q) }, q))

const LINES = 4

/** The lines around the first match, with the matches marked. */
function excerpt (text, result) {
  const lines = typeset(text).split('\n')
  let before = ''
  const hit = highlight(typeset(text), result).some(([piece, on]) => {
    if (!on) before += piece
    return on
  })
  const at = hit ? before.split('\n').length - 1 : 0
  const from = Math.max(0, Math.min(at - 1, lines.length - LINES))
  return marked(highlight(lines.slice(from, from + LINES).join('\n'), result))
}

export function searchView (app) {
  const { hymnals } = app.index
  const title = h('h1', { class: 'found-title', tabindex: '-1', 'aria-live': 'polite', 'aria-atomic': 'true' })
  const body = h('div')
  const view = { title: t('nav.search'), node: h('div', { class: 'wrap found' }, title, body), update }
  let shown
  let latest = 0

  async function update ({ q, key }) {
    const asked = `${q}\n${key}`
    if (asked === shown) return
    const run = ++latest
    view.title = q ? `${q} · ${t('nav.search')}` : t('nav.search')
    if (!fold(q)) {
      shown = asked
      title.textContent = t('nav.search')
      fill(body, h('p', { class: 'lead' }, t('results.start')), h('p', { class: 'chips' }, exampleLinks()))
      return
    }
    if (!shown) title.textContent = t('load.wait')
    const [pt, en] = await engineFor(percent => {
      if (run === latest && percent < 99) title.textContent = t('load.hymns', percent)
    })
    if (run !== latest) return
    shown = asked
    render(q, hymnals.findIndex(x => x.k === key), pt, en)
  }

  const row = (result, lang) => x => h('li', null,
    h('a', {
      class: 'hit',
      href: hymnLink(hymnals[x.h].k, x.i),
      onclick: () => { app.found = { id: hymnId(hymnals[x.h].k, x.i), result: { ...result, lang } } }
    },
    h('span', { class: 'hit-title', lang: 'pt-BR' }, lang === 'en' ? hymnTitle(x.title, x.n) : marked(highlight(hymnTitle(x.title, x.n), result))),
    h('span', { class: 'hit-from', lang: 'pt-BR' }, `${typeset(hymnals[x.h].t)}, ${x.n}`),
    x.text && h('span', { class: 'hit-text', lang }, excerpt(x.text, result))
    ))

  /** Links to a hymnal by its name, or to a hymn by hymnal and number. */
  function direct (q, docs) {
    const numbered = numberQuery(q)
    const found = findHymnals(hymnals, numbered ? numbered.words : q)
    const hymns = numbered
      ? found.flatMap(hi => docs.filter(d => d.h === hi && String(d.n) === numbered.number)).slice(0, 6)
      : []
    return { hymns, hymnals: hymns.length ? [] : found.slice(0, 4) }
  }

  /** Narrow the results to one hymnal. */
  function facets (q, chosen, byHymnal) {
    if (byHymnal.length < 2) return null
    const top = byHymnal.slice(0, 8)
    if (chosen >= 0 && !top.some(([hi]) => hi === chosen)) {
      top.push(byHymnal.find(([hi]) => hi === chosen) || [chosen, 0])
    }
    const chip = (label, count, link, on) => h('a', { class: 'chip', href: link, 'aria-current': on && 'true' }, label, count !== null && h('small', null, num(count)))
    return h('nav', { class: 'chips facets', 'aria-label': t('results.where') },
      chip(t('results.all'), null, searchLink(q), chosen < 0),
      top.map(([hi, n]) => chip(typeset(hymnals[hi].t), n, searchLink(q, hymnals[hi].k), hi === chosen)))
  }

  function render (q, chosen, ptEngine, enEngine) {
    const pt = ptEngine.find(q, { hymnal: chosen })
    const en = enEngine && enEngine.find(q, { hymnal: chosen })
    // A word that exists in one language should not be "corrected" in the other.
    const usePt = pt.matches.length > 0 && !(pt.corrected && en && en.matches.length && !en.corrected)
    const useEn = en && en.matches.length > 0 && !(en.corrected && pt.matches.length && !pt.corrected)
    const first = usePt || !useEn ? pt : en
    const near = chosen < 0 ? direct(q, ptEngine.docs) : { hymns: [], hymnals: [] }
    const asked = first.corrected || q

    const count = first.matches.length
    if (count && chosen >= 0) title.textContent = t('results.countIn', { n: count, q: asked, title: typeset(hymnals[chosen].t) })
    else if (count) title.textContent = t('results.count', { n: count, q: asked, m: first.byHymnal.length })
    else if (near.hymns.length) title.textContent = t('results.number')
    else if (near.hymnals.length) title.textContent = t('results.hymnals')
    else title.textContent = t('results.none', q)

    const gloss = getLang() === 'en' && usePt && first.terms.length === 1 && glossOf(first.terms[0].word)
    const everywhere = chosen >= 0 ? (first === pt ? ptEngine : enEngine).find(q).byHymnal : first.byHymnal
    const list = (result, lang) => showMore(result.matches, 20, 40, row(result, lang), t('results.more'))
    const nothing = !count && !near.hymns.length && !near.hymnals.length

    fill(body,
      gloss && h('p', { class: 'lead' }, t('results.meaning', { word: first.terms[0].word, gloss })),
      count > 0 && first.corrected && h('p', { class: 'lead' }, t('results.corrected', first.corrected)),
      first === en && h('p', { class: 'lead' }, t('results.english')),
      nothing && h('p', { class: 'lead' }, t(/^[\d\s]+$/.test(q) ? 'results.start' : 'results.tip')),
      near.hymns.length > 0 && h('ul', { class: 'results', role: 'list' }, near.hymns.map(row(pt, 'pt-BR'))),
      near.hymnals.length > 0 && h('ul', { class: 'found-hymnals', role: 'list' }, near.hymnals.map(hi => h('li', null,
        h('a', { href: hymnalLink(hymnals[hi].k), lang: 'pt-BR' },
          h('b', null, typeset(hymnals[hi].t)), h('span', null, `${hymnals[hi].p}, ${t('count.hymns', hymnals[hi].n)}`))))),
      facets(q, chosen, everywhere),
      count > 0 && list(first, first === pt ? 'pt-BR' : 'en'),
      !usePt && !useEn && pt.maybe.length > 0 && [
        h('h2', null, t('results.maybe')),
        h('ul', { class: 'results', role: 'list' }, pt.maybe.map(row(pt, 'pt-BR')))
      ],
      usePt && useEn && [h('h2', null, t('results.english')), list(en, 'en')]
    )
  }

  return view
}
