// One word, up close: who sings it, what it goes with, what it rhymes with, how it was
// translated, and every verse that has it.
import { h, fill, icon, typeset } from '../dom.js'
import { t, num, getLang } from '../i18n.js'
import { loadWords } from '../data.js'
import { openCorpus } from '../corpus.js'
import { fold, tokens } from '../text.js'
import { glossOf, written } from '../lexicon.js'
import { highlight } from '../search.js'
import { companions, concordance, rhymesWith } from '../stats.js'
import { askLink, hymnLink, hymnId, personLink, searchLink, studyLink, wordId } from '../links.js'
import { barList } from '../charts.js'
import { hymnTitle, wordChip } from './parts.js'

const LEAST = 10 // hymns someone must have received, for a share of them to mean something

/** The word as the hymns write it most: "coracao" is "coração". */
function spelling (matches, word) {
  const wanted = fold(word)
  const found = new Map()
  matches.forEach(({ text }) => tokens(text).forEach(({ word: folded, start, end }) => {
    if (folded !== wanted) return
    const form = text.slice(start, end).toLowerCase()
    found.set(form, (found.get(form) || 0) + 1)
  }))
  const [best] = [...found].sort((a, b) => b[1] - a[1])
  return best ? best[0] : word
}

/** In alphabetical order, with those that have nothing there at the end. */
const inOrder = (a, b) => !a - !b || a.localeCompare(b)
/** What comes before the word, from the nearest word to the farthest. */
const back = x => fold(x.before).split(' ').reverse().join(' ')

/** Verses lined up by the word, in the order that shows best what surrounds it. */
function verses (app, corpus, result, word) {
  const lines = concordance(result.docs, word)
  const orders = {
    after: (a, b) => inOrder(fold(a.after), fold(b.after)) || inOrder(fold(a.before), fold(b.before)),
    before: (a, b) => inOrder(back(a), back(b)) || inOrder(fold(a.after), fold(b.after)),
    hymnal: (a, b) => a.doc.h - b.doc.h || a.doc.i - b.doc.i
  }
  const list = h('ul', { class: 'kwic', role: 'list' })
  const more = h('button', { class: 'btn more', type: 'button', onclick: () => grow(60) }, t('results.more'))
  let sorted = []
  let shown = 0

  const row = ({ doc, before, word: middle, after }) => {
    const hymnal = app.index.hymnals[doc.h]
    const author = corpus.people[corpus.authorOf(doc)]
    return h('li', null, h('a', {
      href: hymnLink(hymnal.k, doc.i),
      onclick: () => { app.found = { id: hymnId(hymnal.k, doc.i), lang: 'pt-BR', mark: text => highlight(text, result) } }
    },
    h('span', { class: 'kwic-line', lang: 'pt-BR' },
      h('span', null, h('span', null, typeset(before))), h('span', null, h('b', null, middle), typeset(after))),
    h('small', { lang: 'pt-BR' }, [author && author.t, hymnTitle(doc.title, doc.n)].filter(Boolean).join(' · '))))
  }
  function grow (by) {
    const next = sorted.slice(shown, shown + by).map(row)
    list.append(...next)
    if (shown && next[0]) next[0].firstChild.focus({ preventScroll: true })
    shown += next.length
    more.hidden = shown >= sorted.length
  }
  function sort (name) {
    sorted = [...lines].sort(orders[name])
    shown = 0
    fill(list)
    grow(24)
  }
  sort('after')
  return h('section', { class: 'band' }, h('div', { class: 'wrap' },
    h('div', { class: 'head' },
      h('div', null, h('h2', null, t('word.verses', lines.length)), h('p', null, t('word.versesNote'))),
      h('label', { class: 'field' }, t('word.order'),
        h('select', { onchange: e => sort(e.target.value) }, Object.keys(orders).map(name => h('option', { value: name }, t(`word.order.${name}`)))))),
    list, more))
}

/** Who has the word in the largest share of their hymns. */
function singers ({ main, people, authorOf }, result) {
  const count = list => {
    const out = new Map()
    list.forEach(x => out.set(authorOf(x), (out.get(authorOf(x)) || 0) + 1))
    return out
  }
  const all = count(main)
  const here = count(result.matches)
  const list = [...here]
    .filter(([a, n]) => a >= 0 && all.get(a) >= LEAST && n > 1)
    .map(([a, n]) => ({ person: people[a], n, of: all.get(a), share: Math.round((100 * n) / all.get(a)) }))
    .sort((a, b) => b.share - a.share || b.n - a.n)
    .slice(0, 10)
  if (list.length < 3) return null
  return h('section', { class: 'card' },
    h('h2', null, t('word.people')),
    h('p', { class: 'small' }, t('word.peopleNote', LEAST)),
    barList(list.map(({ person, n, of, share }) => ({
      label: person.t,
      value: share,
      text: `${num(share)}%`,
      href: personLink(person.k),
      tip: [`${num(share)}%`, t('word.outOf', { n, of })]
    })), { most: 100 }))
}

export async function wordView (app, { word: asked }) {
  const [corpus, dictionary] = await Promise.all([openCorpus(), loadWords()])
  const typed = fold(asked)
  const result = corpus.find(typed)
  const { matches } = result
  if (!matches.length || result.corrected || typed.includes(' ')) {
    return {
      title: asked,
      banner: h('div', { class: 'wrap banner' }, h('h1', { tabindex: '-1' }, `“${asked}”`)),
      node: h('div', { class: 'wrap notice' }, h('p', { class: 'lead' }, t('word.none')),
        h('a', { class: 'btn btn-main', href: searchLink(asked) }, t('search.button')))
    }
  }
  const byPlace = new Map(corpus.main.map(doc => [`${doc.h}.${doc.i}`, doc]))
  result.docs = matches.map(x => byPlace.get(`${x.h}.${x.i}`))
  const word = spelling(result.docs, typed)
  const authors = new Set(matches.map(corpus.authorOf).filter(a => a >= 0)).size
  const near = companions(corpus.main, word).sort((a, b) => b[2] - a[2])
  const rhymes = rhymesWith(result.docs.filter(x => !x.lang), word).filter(([, n]) => n > 1).slice(0, 12)
  const translations = dictionary[word]
  const meaning = getLang() === 'en' && glossOf(word)
  const gloss = meaning && fold(meaning) !== typed && meaning
  const share = Math.round((100 * matches.length) / app.index.totals.hymns)

  return {
    title: written(word),
    banner: h('div', { class: 'wrap banner' },
      h('p', { class: 'crumbs' }, h('a', { href: studyLink }, icon('left', 18), t('nav.study'))),
      h('h1', { lang: 'pt-BR', tabindex: '-1' }, written(word)),
      gloss && h('p', { class: 'banner-who' }, gloss),
      h('p', { class: 'banner-facts' }, t('word.facts', { hymns: matches.length, share, hymnals: result.byHymnal.length, people: authors })),
      h('div', { class: 'row' }, h('a', { class: 'btn btn-moon', href: searchLink(word) }, t('word.read')),
        h('a', { class: 'btn', href: askLink(wordId(word)) }, t('asks.study')))
    ),
    node: h('div', null,
      h('section', { class: 'band band-soft' }, h('div', { class: 'wrap split word-split' },
        h('div', { class: 'stack' },
          singers(corpus, result),
          rhymes.length > 0 && h('section', { class: 'card' },
            h('h2', null, t('word.rhymes')), h('p', { class: 'small' }, t('word.rhymesNote')),
            h('p', { class: 'chips' }, rhymes.map(([w, n]) => wordChip(w, num(n), t('count.hymns', n)))))),
        h('div', { class: 'stack' },
          near.length > 0 && h('section', { class: 'card' },
            h('h2', null, t('word.near')), h('p', { class: 'small' }, t('word.nearNote')),
            h('p', { class: 'chips' }, near.map(([w, n, times]) =>
              wordChip(w, `${num(times, times < 10 ? 1 : 0)}×`, t('sky.together', n))))),
          translations && h('section', { class: 'card' },
            h('h2', null, t('word.english')), h('p', { class: 'small' }, t('word.englishNote')),
            h('ul', { class: 'renderings', role: 'list' }, translations.map(([to, p]) => h('li', null,
              h('span', { lang: 'en' }, to), h('span', null, `${num(p)}%`)))))))),
      verses(app, corpus, result, word))
  }
}
