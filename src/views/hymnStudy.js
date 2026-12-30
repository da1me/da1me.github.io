// One hymn among all the others: the verses it shares, its rarer words, its rhymes and
// its topics. It needs every hymn, so it waits until someone asks.
import { h, fill, icon, typeset } from '../dom.js'
import { t, num } from '../i18n.js'
import { openCorpus } from '../corpus.js'
import { fold, words } from '../text.js'
import { isStopWord, isEnglishStopWord, isFoldedStopWord, written } from '../lexicon.js'
import { TOPIC_IDS, findTopic } from '../topics.js'
import { rhymesIn, verseIndex, isLong } from '../stats.js'
import { hymnLink, searchLink, wordLink } from '../links.js'
import { topicChip, wordChip } from './parts.js'

let index = null
let spread = null

/** Where each verse and each word of the corpus is found. Counted once. */
function indexes (main) {
  if (index) return
  index = verseIndex(main, doc => doc.stanzas)
  spread = new Map()
  main.forEach(doc => new Set(doc.folded.split(' ')).forEach(w => spread.set(w, (spread.get(w) || 0) + 1)))
}

/** The verses that someone else also sings, as they are written here, with where. */
function sharedVerses (corpus, doc, author) {
  const seen = new Set()
  return doc.stanzas.flatMap(s => s.split('\n')).flatMap(line => {
    const verse = fold(line)
    if (!isLong(verse) || seen.has(verse)) return []
    seen.add(verse)
    const others = (index.get(verse) || []).filter(x => corpus.authorOf(x) !== author)
    return others.length ? [{ line, others }] : []
  })
}

/** Its rarer words: none is in more than one hymn in twenty. */
function tellingWords (corpus, doc) {
  const counts = new Map()
  doc.stanzas.flatMap(words).forEach(w => {
    if (isStopWord(w) || isFoldedStopWord(fold(w)) || (doc.lang && isEnglishStopWord(w))) return
    counts.set(w, (counts.get(w) || 0) + 1)
  })
  return [...counts]
    .map(([w, n]) => [w, spread.get(fold(w)) || 1, n])
    .filter(([, of]) => of > 1 && of < corpus.main.length / 20)
    .map(([w, of, n]) => [w, of, (1 + Math.log(n)) * Math.log(corpus.main.length / of)])
    .sort((a, b) => b[2] - a[2])
    .slice(0, 8)
}

/** `isOpen` is for a page that has nothing else to show. */
export function hymnStudy (app, hi, i, { isOpen = false } = {}) {
  const body = h('div', { class: 'study-body' })
  const button = h('button', { class: 'btn', type: 'button', onclick: open }, t('hymn.study'))
  const section = h('section', { class: 'hymn-study' }, h('h2', null, t('hymn.studyTitle')), h('p', { class: 'small' }, t('hymn.studyNote')), button, body)

  async function open () {
    button.setAttribute('aria-disabled', 'true')
    button.textContent = t('load.wait')
    let corpus
    try {
      corpus = await openCorpus(percent => { button.textContent = t('load.hymns', percent) })
    } catch (err) {
      console.warn('Could not load the study:', err)
      button.removeAttribute('aria-disabled')
      button.textContent = t('load.retry')
      return
    }
    indexes(corpus.main)
    const doc = corpus.docs.find(x => x.h === hi && x.i === i)
    const author = corpus.authorOf(doc)
    const { hymnals } = app.index
    const verses = sharedVerses(corpus, doc, author)
    const telling = tellingWords(corpus, doc)
    const rhymes = doc.lang ? [] : [...new Map(doc.stanzas.flatMap(rhymesIn).map(pair => [pair.join(' '), pair])).values()]
    const topics = TOPIC_IDS.filter(id => findTopic([{ ...doc, sameAs: null }], id).matches.length)
    const part = (title, ...content) => h('section', null, h('h3', null, title), content)
    const place = x => {
      const who = corpus.people[corpus.authorOf(x)]
      return h('a', { href: hymnLink(hymnals[x.h].k, x.i), lang: 'pt-BR' }, `${who ? `${who.t}, ` : ''}${typeset(hymnals[x.h].t)} ${x.n}`)
    }
    fill(body,
      part(t('hymn.verses', verses.length),
        verses.length > 0 && h('ul', { class: 'shared-verses', role: 'list' }, verses.map(({ line, others }) => h('li', null,
          h('q', { lang: doc.lang || 'pt-BR' }, typeset(line)),
          h('span', null, others.slice(0, 3).flatMap((x, k) => [k > 0 && ' · ', place(x)]),
            others.length > 3 && [' · ', h('a', { href: searchLink(`"${line.replace(/["“”]/g, '')}"`) }, t('hymn.more', others.length - 3))]))))),
      telling.length > 0 && part(t('hymn.words'), h('p', { class: 'chips' }, telling.map(([w, n]) => wordChip(w, num(n), t('count.hymns', n))))),
      rhymes.length > 0 && part(t('hymn.rhymes'), h('p', { class: 'rhyme-pairs', lang: 'pt-BR' }, rhymes.map(([a, b]) => h('span', null,
        h('a', { href: wordLink(a) }, written(a)), ' – ', h('a', { href: wordLink(b) }, written(b)))))),
      topics.length > 0 && part(t('nav.topics'), h('p', { class: 'chips' }, topics.map(id => topicChip(app, id)))))
    button.remove()
    if (isOpen) return
    const first = body.querySelector('h3')
    first.setAttribute('tabindex', '-1')
    first.focus({ preventScroll: true })
  }

  button.prepend(icon('book', 18))
  if (isOpen) open()
  return section
}
