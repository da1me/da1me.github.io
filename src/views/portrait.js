// The study that opens a search, a topic or a word: where and by whom these hymns are sung,
// what else is in them, and where in a hymn it comes.
import { h, fill, typeset } from '../dom.js'
import { t, num } from '../i18n.js'
import { loadSky, loadHymnal, loadPeople } from '../data.js'
import { openCorpus } from '../corpus.js'
import { fold, spelling } from '../text.js'
import { written } from '../lexicon.js'
import { MEASURES } from '../stats.js'
import { portrait, placesOf, presence, traits, LEAST } from '../portrait.js'
import { fitNames, spread, widthsOf } from '../constellation.js'
import { hymnLink, hymnalLink, personLink, topicLink, inOrder } from '../links.js'
import { barList, strip, withTip } from '../charts.js'
import { hymnTitle, themeMeters, whose, wordChip } from './parts.js'

const RECEIVED = 10 // hymns someone must have received, for a share of them to mean something
const percent = share => `${num(100 * share, share > 0 && share < 0.0995 ? 1 : 0)}%`

const card = (title, note, ...content) => h('section', { class: 'card' },
  h('h2', null, title), note && h('p', { class: 'small' }, note), content)

/** Let the browser draw and answer, in the middle of a long count. */
const breathe = () => new Promise(resolve => setTimeout(resolve, 0))

/** Count every hymn a first time, a few at a time, so that typing does not stop. */
let counted = null
function countAll (docs) {
  counted = counted || (async () => {
    for (let at = 0; at < docs.length; at += 250) {
      docs.slice(at, at + 250).forEach(traits)
      await breathe()
    }
  })()
  return counted
}

/**
 * The map of the hymnals, with each star as large as the part of its hymns that is in the
 * set. `byHymnal` has [hymnal, hymns], and `link(key)` leads to those of one hymnal.
 */
export async function whereMap ({ index: { hymnals } }, byHymnal, link) {
  const { hymnals: { xy } } = await loadSky()
  const counts = new Map(byHymnal)
  const share = presence(hymnals, byHymnal)
  const most = Math.max(...share)
  // A phone has less room for the same stars.
  const radius = (i, width) => (share[i] ? (2 + 9 * Math.sqrt(share[i] / most)) * Math.min(1, 0.4 + width / 1100) : 1.5)
  const names = hymnals.map(x => typeset(x.t))
  const order = share.map((v, i) => i).filter(i => share[i]).sort((a, b) => share[b] - share[a])
  const stars = hymnals.map((x, i) => {
    const n = counts.get(i) || 0
    const star = h(n ? 'a' : 'span', {
      class: n ? 'star' : 'star is-none',
      href: n && link(x.k),
      // The list of hymnals below says the same to who does not use a pointer.
      tabindex: n && '-1',
      vars: { '--light': n ? (0.45 + 0.55 * (share[i] / most)).toFixed(2) : 1 }
    }, h('i'), n > 0 && h('span', { class: 'star-name', lang: 'pt-BR' }, names[i]))
    return n ? withTip(star, [`${percent(n / x.n)}`, `${names[i]}: ${t('word.outOf', { n, of: x.n })}`]) : star
  })
  const field = h('div', { class: 'sky-field where', 'aria-hidden': 'true' }, stars)
  let widths
  new window.ResizeObserver(() => {
    const size = { width: field.clientWidth, height: field.clientHeight }
    if (!size.width) return
    widths = widths || widthsOf(names)
    const points = spread(xy, size, 18, 18)
    points.forEach(([x, y], i) => {
      stars[i].style.left = `${x.toFixed(1)}px`
      stars[i].style.top = `${y.toFixed(1)}px`
      stars[i].style.setProperty('--r', `${radius(i, size.width).toFixed(1)}px`)
    })
    fitNames({ points, radius: i => radius(i, size.width), widths, order: order.slice(0, 40), size, first: 5 })
      .forEach((side, i) => { stars[i].dataset.name = side })
  }).observe(field)
  return h('section', { class: 'card where-card night-band' },
    h('h2', null, t('portrait.where')), h('p', { class: 'small' }, t('portrait.whereNote')), field)
}

/** Who has the largest share of their hymns in the set. */
export function singers ({ main, people, authorOf }, docs, title = t('portrait.who')) {
  const count = list => {
    const out = new Map()
    list.forEach(x => out.set(authorOf(x), (out.get(authorOf(x)) || 0) + 1))
    return out
  }
  const all = count(main)
  const list = [...count(docs)]
    .filter(([a, n]) => a >= 0 && all.get(a) >= RECEIVED && n > 1)
    .map(([a, n]) => ({ person: people[a], n, of: all.get(a), share: Math.round((100 * n) / all.get(a)) }))
    .sort((a, b) => b.share - a.share || b.n - a.n)
    .slice(0, 10)
  if (list.length < 3) return null
  return card(title, t('word.peopleNote', RECEIVED), barList(list.map(({ person, n, of, share }) => ({
    label: person.t,
    value: share,
    text: `${num(share)}%`,
    href: personLink(person.k),
    tip: [`${num(share)}%`, t('word.outOf', { n, of })]
  })), { most: 100 }))
}

/** Shares of these hymns, each against a mark with that of the others: [name, here, there, link]. */
function meters (rows) {
  const top = Math.max(...rows.flatMap(([, here, there]) => [here, there])) * 1.06
  return [
    h('ul', { class: 'meters t-study', role: 'list' }, rows.map(([name, here, there, href]) => {
      const value = t('portrait.against', { here: percent(here), there: percent(there) })
      return h('li', { title: value },
        href ? h('a', { href }, name) : h('span', { lang: 'pt-BR' }, name),
        h('b', null, percent(here)),
        h('span', { class: 'meter', role: 'img', 'aria-label': value },
          h('i', { vars: { width: `${(100 * here) / top}%` } }),
          h('em', { vars: { left: `${(100 * there) / top}%` } })))
    })),
    h('p', { class: 'small' }, t('portrait.mark'))
  ]
}

/** In which fifth of the hymns it comes. Few hymns would draw any shape by chance. */
export function placesCard (docs, isMatch) {
  const { hymns, shares, isEven } = placesOf(docs, isMatch)
  if (hymns < 20) return null
  const top = Math.max(...shares, 0.25)
  return card(t('portrait.places'), t('portrait.placesNote'),
    h('div', { class: 'fifths', role: 'img', 'aria-label': t('portrait.placesLabel', shares.map(percent).join(', ')) },
      h('em', { vars: { bottom: `${20 / top}%` } }),
      shares.map((share, k) => h('span', null, h('b', null, percent(share)), h('i', { vars: { height: `${(100 * share) / top}%` } })))),
    h('p', { class: 'fifths-ends', 'aria-hidden': 'true' }, h('span', null, t('portrait.start')), h('span', null, t('portrait.end'))),
    isEven && h('p', { class: 'small' }, t('portrait.placesEven')))
}

/** Two words asked for at once: are they together more than chance would have it? */
function pairFact (corpus, together, terms) {
  const telling = terms.filter(x => !x.stop)
  if (telling.length !== 2 || terms.length !== 2) return null
  const [a, b] = telling.map(x => corpus.find(x.word).matches.length)
  const expected = (a * b) / corpus.main.length
  if (expected < 3) return null
  return h('p', { class: 'portrait-fact' }, t('portrait.pair', {
    a: written(telling[0].word), b: written(telling[1].word), n: together, expected: Math.round(expected)
  }))
}

/** Where along one hymnal they are, and how that compares with the others. */
async function alongHymnal ({ index: { hymnals } }, corpus, matches, everywhere, hi) {
  const { k: key, n: size } = hymnals[hi]
  const data = await loadHymnal(key)
  const order = inOrder(data)
  const places = new Set(matches.map(x => x.i))
  const at = order.flatMap((i, place) => (places.has(i) ? [place] : []))
  const outside = everywhere.reduce((n, [other, k]) => n + (other === hi ? 0 : k), 0)
  const rest = hymnals.reduce((n, x, i) => n + (i === hi ? 0 : x.n), 0)
  const label = t('portrait.alongLabel', { n: at.length, of: size })
  return h('div', { class: 'portrait-grid' },
    order.length > 11 && card(t('portrait.along'), t('portrait.alongNote'),
      strip({
        at,
        total: order.length,
        name: x => [hymnTitle(data.hymns[order[x]].t, data.hymns[order[x]].n), t('course.at', data.hymns[order[x]].n)],
        open: x => { window.location.hash = hymnLink(key, order[x]) },
        label
      }),
      h('p', { class: 'fifths-ends', 'aria-hidden': 'true' }, h('span', null, t('course.first')), h('span', null, t('course.last')))),
    card(t('portrait.compared'), label, meters([[t('portrait.here'), at.length / size, outside / rest]])))
}

/**
 * The study of the hymns found: `matches` as they come from a search or a topic, `byHymnal`
 * with [hymnal, hymns], and `link(key)` to those of one hymnal. `isMatch` tells the lines
 * that were looked for, `skip` are the words asked for, and `hymnal` is where it was
 * limited to, or -1. Null when there is not enough to say anything.
 */
export async function studyOf (app, { matches, byHymnal, link, isMatch, terms = [], skipTopics = [], hymnal = -1, everywhere }) {
  const corpus = await openCorpus()
  if (hymnal >= 0) return matches.length ? alongHymnal(app, corpus, matches, everywhere, hymnal) : null
  const docs = corpus.mainOf(matches)
  if (docs.length < 2) return null
  const authors = new Set(docs.map(corpus.authorOf).filter(a => a >= 0)).size
  const facts = h('p', { class: 'lead portrait-facts' }, t('portrait.facts', {
    share: percent(docs.length / corpus.main.length), people: authors
  }))
  const map = await whereMap(app, byHymnal, link)
  const who = singers(corpus, docs)
  let found = null
  if (docs.length >= LEAST) {
    await countAll(corpus.main)
    found = portrait(docs, corpus.main, { skip: terms.flatMap(x => x.forms), skipTopics })
  }
  const texts = docs.filter(doc => !doc.lang)
  const spelled = w => spelling(texts.filter(doc => traits(doc).content.has(w)).slice(0, 12).map(doc => doc.text), w)
  return h('div', { class: 'portrait-in' }, facts, pairFact(corpus, docs.length, terms),
    h('div', { class: who ? 'portrait-grid is-wide' : 'portrait-grid is-one' }, map, who),
    found && h('div', { class: 'portrait-grid' },
      found.words.length > 0 && card(t('portrait.words'), t('portrait.wordsNote'),
        h('p', { class: 'chips' }, found.words.map(([w, n, times]) =>
          wordChip(spelled(w), times === Infinity ? t('portrait.only') : `${num(times, times < 10 ? 1 : 0)}×`, t('count.hymns', n))))),
      found.topics.length > 0 && card(t('portrait.topics'), t('portrait.topicsNote'),
        meters([...found.topics].sort((a, b) => b[1] - a[1]).map(([id, here, there]) => [t(`topic.${id}`), here, there, topicLink(id)]))),
      card(t('portrait.voices'), t('portrait.voicesNote'),
        meters(found.voices.map(([id, here, there]) => [t(`voice.${id}`), here, there]))),
      isMatch && placesCard(docs, isMatch)))
}

/** A person or a hymnal in brief, for who searches by the name. */
function profile ({ title, sub, href, words, themes, near, average, label }) {
  return h('section', { class: 'card profile' },
    h('div', { class: 'profile-head' },
      h('div', null, h('h2', { lang: 'pt-BR' }, h('a', { href }, title)), h('p', { class: 'small' }, sub)),
      h('a', { class: 'btn btn-main', href }, label)),
    h('div', { class: 'profile-in' },
      h('div', null,
        words.length > 0 && [h('h3', null, t('person.words')),
          h('p', { class: 'chips' }, words.slice(0, 14).map(([w, n]) => wordChip(w, num(n), t('count.hymns', n))))],
        near.length > 0 && [h('h3', null, t('near.title')),
          h('p', { class: 'chips' }, near.map(([name, link]) => h('a', { class: 'chip', href: link, lang: 'pt-BR' }, name)))]),
      themes && h('div', null, themeMeters(average, themes))))
}

export async function personProfile ({ index }, person) {
  const { people } = await loadPeople()
  return profile({
    title: person.t,
    sub: [t('person.received', person.n), person.h && t('count.hymnals', person.h.length)].filter(Boolean).join(' · '),
    href: personLink(person.k),
    label: t('sky.open.people'),
    words: person.w || [],
    themes: person.m && Object.fromEntries(MEASURES.map((name, k) => [name, person.m[k]])),
    near: (person.near || []).slice(0, 4).map(([i]) => [people[i].t, personLink(people[i].k)]),
    average: index.average.themes
  })
}

export async function hymnalProfile ({ index }, hi) {
  const hymnal = index.hymnals[hi]
  const data = await loadHymnal(hymnal.k)
  return profile({
    title: typeset(hymnal.t),
    sub: `${whose(hymnal)} · ${t('count.hymns', hymnal.n)}`,
    href: hymnalLink(hymnal.k),
    label: t('sky.open.hymnals'),
    words: data.apart,
    themes: data.themes,
    near: data.near.map(([i]) => [typeset(index.hymnals[i].t), hymnalLink(index.hymnals[i].k)]),
    average: index.average.themes
  })
}

const plainName = name => fold(name).replace(/^(padrinho|madrinha|mestre conselheiro|mestre|os?|as?) (?=.)/, '')
/** Whether a name is just what was typed, but for its title: "Irineu", "Cruzeiro". */
export const isNamed = (name, q) => plainName(name) === plainName(q)

/**
 * A place for a study that comes after the page: it keeps the room, and only the last study
 * asked for is shown. `ask(make)` waits for the typing to stop.
 */
export function studyHolder () {
  const node = h('div', { class: 'portrait' })
  let latest = 0
  let timer
  const ask = (make, wait = 0) => {
    const run = ++latest
    clearTimeout(timer)
    if (!make) {
      node.removeAttribute('aria-busy')
      return fill(node)
    }
    node.setAttribute('aria-busy', 'true')
    timer = setTimeout(async () => {
      let made = null
      try {
        made = await make()
      } catch (err) {
        // The hymns are below in any case.
        console.warn('Could not make the study:', err)
      }
      if (run !== latest) return
      fill(node, made)
      node.removeAttribute('aria-busy')
    }, wait)
  }
  return { node, ask }
}
