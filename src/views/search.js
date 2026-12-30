import { h, fill, marked, typeset } from '../dom.js'
import { t, num, getLang } from '../i18n.js'
import { loadPeople } from '../data.js'
import { hymnSearch, translationSearch } from '../corpus.js'
import { findHymnals, findPeople, highlight, lineMatcher, numberQuery } from '../search.js'
import { topicsFor } from '../topics.js'
import { fold } from '../text.js'
import { glossOf } from '../lexicon.js'
import { hymnalLink, hymnLink, searchLink, hymnId, personLink, wordLink } from '../links.js'
import { showMore, hymnTitle, topicChip, whose } from './parts.js'
import { hymnStudy } from './hymnStudy.js'
import { hymnalProfile, isNamed, personProfile, studyHolder, studyOf } from './portrait.js'

const engineFor = watch => Promise.all([
  hymnSearch(watch),
  getLang() === 'en' ? translationSearch() : null
])

/** Start loading while the visitor is still choosing what to type. */
export const warmUp = () => { engineFor().catch(() => { /* reported when they search */ }) }

/** What to offer in place of an empty box. */
export const exampleLinks = () => t('search.examples').map(q => h('a', { class: 'chip', href: searchLink(q) }, q))

const LINES = 4

/** The lines around the first match, with the matches marked. */
function excerpt (text, mark) {
  const lines = typeset(text).split('\n')
  let before = ''
  const hit = mark(typeset(text)).some(([piece, on]) => {
    if (!on) before += piece
    return on
  })
  const at = hit ? before.split('\n').length - 1 : 0
  const from = Math.max(0, Math.min(at - 1, lines.length - LINES))
  return marked(mark(lines.slice(from, from + LINES).join('\n')))
}

/** One hymn in a list of results. `mark` splits a text into [piece, isMatch] pairs. */
export function hitItem (app, x, { lang, mark, title = hymnTitle(x.title, x.n) }) {
  const hymnal = app.index.hymnals[x.h]
  return h('li', null,
    h('a', {
      class: 'hit',
      href: hymnLink(hymnal.k, x.i),
      onclick: () => { app.found = { id: hymnId(hymnal.k, x.i), lang, mark } }
    },
    h('span', { class: 'hit-title', lang: 'pt-BR' }, title),
    h('span', { class: 'hit-from', lang: 'pt-BR' }, `${typeset(hymnal.t)}, ${x.n}`),
    x.text && h('span', { class: 'hit-text', lang: x.lang || lang }, excerpt(x.text, mark))
    ))
}

/** The hymnals with the most results, to narrow them to one. */
export function facets ({ hymnals }, byHymnal, link) {
  if (byHymnal.length < 2) return null
  return h('nav', { class: 'chips facets', 'aria-label': t('results.where') },
    byHymnal.slice(0, 5).map(([hi, n]) =>
      h('a', { class: 'chip', href: link(hymnals[hi].k), lang: 'pt-BR' },
        typeset(hymnals[hi].t), h('small', null, num(n)))))
}

/** From the top of a study to the hymns it is about. */
export const toHymns = n => n > 0 && h('button', {
  class: 'link',
  type: 'button',
  onclick: () => {
    const heading = document.getElementById('hinos')
    heading.setAttribute('tabindex', '-1')
    heading.scrollIntoView()
    heading.focus({ preventScroll: true })
  }
}, t('portrait.toHymns', n))

export function searchView (app) {
  const { hymnals } = app.index
  const title = h('h1', { class: 'found-title', tabindex: '-1', 'aria-live': 'polite', 'aria-atomic': 'true' })
  const scope = h('select', { 'aria-label': t('results.where') },
    h('option', { value: '' }, t('results.any')),
    [...hymnals].sort((a, b) => a.t.localeCompare(b.t, 'pt-BR')).map(x =>
      h('option', { value: x.k, lang: 'pt-BR' }, typeset(x.t))))
  const reset = h('a', { class: 'link', hidden: true }, t('hymnal.clear'))
  const jump = h('span')
  const heading = h('div', { class: 'found-head' }, title, h('div', { class: 'row' }, jump, scope, reset))
  const body = h('div')
  const study = studyHolder()
  const view = { title: t('nav.search'), node: h('div', { class: 'wrap found' }, heading, body), update }
  let shown
  let latest = 0

  async function update ({ q, key }) {
    const asked = `${q}\n${key}`
    const run = ++latest
    if (asked === shown) return
    const chosen = hymnals.findIndex(x => x.k === key)
    scope.value = chosen < 0 ? '' : key
    scope.onchange = () => { window.location.hash = searchLink(q, scope.value) }
    reset.href = searchLink(q)
    reset.hidden = chosen < 0
    view.title = q ? `${q} · ${t('nav.search')}` : t('nav.search')
    if (!fold(q)) {
      shown = asked
      title.textContent = t('nav.search')
      fill(jump)
      study.ask(null)
      fill(body, h('p', { class: 'lead' }, t(chosen < 0 ? 'results.start' : 'results.scoped')),
        chosen < 0 && h('p', { class: 'chips' }, exampleLinks()))
      return
    }
    if (!shown) title.textContent = t('load.wait')
    const [[pt, en], people] = await Promise.all([
      engineFor(percent => {
        if (run === latest && percent < 99) title.textContent = t('load.hymns', percent)
      }),
      // The search is useful without the names, if they fail to load.
      loadPeople().then(x => x.people, () => [])
    ])
    if (run !== latest) return
    shown = asked
    render(q, chosen, pt, en, people)
  }

  function row (result, lang) {
    const mark = text => highlight(text, result)
    return x => hitItem(app, x, {
      lang,
      mark,
      title: lang === 'en' ? undefined : marked(mark(hymnTitle(x.title, x.n)))
    })
  }

  /** Links to a hymnal by its name, or to a hymn by hymnal and number. */
  function direct (q, docs, chosen) {
    if (chosen >= 0) {
      const hymns = /^\d+$/.test(q) ? docs.filter(d => d.h === chosen && Number(d.n) === Number(q)) : []
      return { hymns, hymnals: [] }
    }
    const numbered = numberQuery(q)
    const found = findHymnals(hymnals, numbered ? numbered.words : q)
    const hymns = numbered
      ? found.flatMap(hi => docs.filter(d => d.h === hi && String(d.n) === numbered.number)).slice(0, 6)
      : []
    return { hymns, hymnals: hymns.length ? [] : found.slice(0, 4) }
  }

  function render (q, chosen, ptEngine, enEngine, people) {
    const pt = ptEngine.find(q, { hymnal: chosen })
    const en = enEngine && enEngine.find(q, { hymnal: chosen })
    // A word that exists in one language should not be "corrected" in the other.
    const usePt = pt.matches.length > 0 && !(pt.corrected && en && en.matches.length && !en.corrected)
    const useEn = en && en.matches.length > 0 && !(en.corrected && pt.matches.length && !pt.corrected)
    const first = usePt || !useEn ? pt : en
    const near = direct(q, ptEngine.docs, chosen)
    const who = chosen < 0 ? findPeople(people, q).slice(0, 4) : []
    const single = chosen < 0 && usePt && first.terms.length === 1 && !first.terms[0].prefix && !first.terms[0].stop && first.terms[0].word
    const asked = first.corrected || q.replace(/^["“”]+|["“”]+$/g, '')

    const count = first.matches.length
    if (count && chosen >= 0) title.textContent = t('results.countIn', { n: count, q: asked, title: typeset(hymnals[chosen].t) })
    else if (count) title.textContent = t('results.count', { n: count, q: asked, m: first.byHymnal.length })
    else if (near.hymns.length) title.textContent = t('results.number')
    else if (near.hymnals.length) title.textContent = t('results.hymnals')
    else if (who.length) title.textContent = t('nav.people')
    else title.textContent = t('results.none', asked)

    const gloss = getLang() === 'en' && usePt && first.terms.length === 1 && glossOf(first.terms[0].word)
    const list = (result, lang) => showMore(result.matches, 20, 40, row(result, lang), t('results.more'))
    const nothing = !count && !near.hymns.length && !near.hymnals.length && !who.length

    const topics = chosen < 0 ? topicsFor(q) : []

    // Whoever types a name wants to know of the person or the hymnal.
    const person = who.find(p => isNamed(p.t, q))
    const named = chosen < 0 && !near.hymns.length && near.hymnals.find(hi => isNamed(hymnals[hi].t, q))
    const profiles = [person && (() => personProfile(app, person)), Number.isInteger(named) && (() => hymnalProfile(app, named))].filter(Boolean)
    const others = who.filter(p => p !== person)
    const only = count === 1 && first === pt && chosen < 0 && first.matches[0]
    fill(jump, count > 1 && toHymns(count))
    study.ask(count > 1 || profiles.length
      ? async () => {
        const made = await Promise.all([
          ...profiles.map(make => make()),
          count > 1 && studyOf(app, {
            matches: first.matches,
            byHymnal: first.byHymnal,
            link: key => searchLink(q, key),
            isMatch: first === pt && lineMatcher(first),
            terms: first === pt ? first.terms : [],
            hymnal: chosen,
            everywhere: chosen < 0 ? first.byHymnal : (first === pt ? ptEngine : enEngine).find(q).byHymnal
          })
        ])
        return h('div', { class: 'portrait-in' }, made.filter(Boolean))
      }
      : null, 300)

    fill(body,
      topics.length > 0 && h('p', { class: 'chips on-topic' }, h('span', null, t('results.topic')), topics.map(id => topicChip(app, id))),
      gloss && h('p', { class: 'lead' }, t('results.meaning', { word: first.terms[0].word, gloss })),
      single && h('p', { class: 'to-study' }, h('a', { class: 'btn', href: wordLink(single) }, t('results.study', single))),
      others.length > 0 && h('p', { class: 'chips on-topic' }, h('span', null, t('results.people')), others.map(p =>
        h('a', { class: 'chip', href: personLink(p.k), lang: 'pt-BR' }, p.t, h('small', null, num(p.n))))),
      count > 0 && first.corrected && h('p', { class: 'lead' }, t('results.corrected', first.corrected)),
      first === en && h('p', { class: 'lead' }, t('results.english')),
      nothing && h('p', { class: 'lead' }, t(chosen < 0 && /^[\d\s]+$/.test(q) ? 'results.start' : 'results.tip')),
      near.hymns.length > 0 && h('ul', { class: 'results', role: 'list' }, near.hymns.map(row(pt, 'pt-BR'))),
      study.node,
      near.hymnals.some(hi => hi !== named) && h('ul', { class: 'found-hymnals', role: 'list' }, near.hymnals.filter(hi => hi !== named).map(hi => h('li', null,
        h('a', { href: hymnalLink(hymnals[hi].k), lang: 'pt-BR' },
          h('b', null, typeset(hymnals[hi].t)), h('span', null, `${whose(hymnals[hi])}, ${t('count.hymns', hymnals[hi].n)}`))))),
      count > 1 && h('h2', { id: 'hinos' }, t('portrait.hymns', count)),
      chosen < 0 && facets(app.index, first.byHymnal, key => searchLink(q, key)),
      count > 0 && list(first, first === pt ? 'pt-BR' : 'en'),
      only && hymnStudy(app, only.h, only.i, { isOpen: true }),
      !usePt && !useEn && pt.maybe.length > 0 && [
        h('h2', null, t('results.maybe')),
        h('ul', { class: 'results', role: 'list' }, pt.maybe.map(row(pt, 'pt-BR')))
      ],
      usePt && useEn && [h('h2', null, t('results.english')), list(en, 'en')]
    )
  }

  return view
}
