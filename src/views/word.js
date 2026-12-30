// One word, up close: who sings it, what it goes with, what it rhymes with, how it was
// translated, and every verse that has it.
import { h, fill, icon, typeset } from '../dom.js'
import { t, num, getLang } from '../i18n.js'
import { loadWords } from '../data.js'
import { openCorpus } from '../corpus.js'
import { fold, spelling } from '../text.js'
import { glossOf, written } from '../lexicon.js'
import { highlight, lineMatcher } from '../search.js'
import { companions, concordance, rhymesWith } from '../stats.js'
import { askLink, hymnLink, hymnId, searchLink, studyLink, wordId } from '../links.js'
import { hymnTitle, wordChip } from './parts.js'
import { placesCard, singers, whereMap } from './portrait.js'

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
  result.docs = corpus.mainOf(matches)
  const word = spelling(result.docs.map(doc => doc.text), typed)
  const map = await whereMap(app, result.byHymnal, key => searchLink(word, key))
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
        h('div', { class: 'word-map' }, map),
        h('div', { class: 'stack' },
          singers(corpus, result.docs, t('word.people')),
          rhymes.length > 0 && h('section', { class: 'card' },
            h('h2', null, t('word.rhymes')), h('p', { class: 'small' }, t('word.rhymesNote')),
            h('p', { class: 'chips' }, rhymes.map(([w, n]) => wordChip(w, num(n), t('count.hymns', n)))))),
        h('div', { class: 'stack' },
          placesCard(result.docs, lineMatcher(result)),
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
