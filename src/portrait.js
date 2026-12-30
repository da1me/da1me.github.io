// What a set of hymns has in common, and what sets it apart from the others: the study
// that opens a search or a topic. Pure functions, as in stats.js.
import { fold } from './text.js'
import { isFoldedStopWord } from './lexicon.js'
import { atLeast, voicesIn } from './stats.js'
import { topicsOf } from './topics.js'

const bump = (map, key, by = 1) => map.set(key, (map.get(key) || 0) + by)

/** With fewer hymns than this, what they have in common may be chance. */
export const LEAST = 8

/**
 * Hundreds of words are compared at once, and some would stand out by luck. This is the part
 * of those shown that may do so: one in twenty.
 */
const BY_LUCK = 0.05

const isContent = new Map()
function saysSomething (word) {
  if (!isContent.has(word)) isContent.set(word, word.length > 2 && !/\d/.test(word) && !isFoldedStopWord(word))
  return isContent.get(word)
}

const known = new WeakMap()

/** What is counted in a hymn. Worked out once, because each search asks for all of them. */
export function traits (doc) {
  if (!known.has(doc)) {
    const list = doc.folded.split(' ').filter(w => w && w !== '|')
    known.set(doc, { content: new Set(list.filter(saysSomething)), voices: voicesIn(doc.stanzas), topics: topicsOf(doc) })
  }
  return known.get(doc)
}

/** In how many hymns each thing is found. */
function countIn (docs, name) {
  const counts = new Map()
  docs.forEach(doc => traits(doc)[name].forEach(x => bump(counts, x)))
  return counts
}

/**
 * Compares the hymns of `set` with the others in `all`, only those in Portuguese:
 *
 *   words   [folded word, hymns of the set with it, times more often than elsewhere], with
 *           Infinity for one that is found nowhere else
 *   topics  [topic, share of the set, share of the others], only those well above
 *   voices  the same, for the five voices
 *
 * `skip` has the words that were searched for: that they are there says nothing. Null when
 * there are too few hymns.
 */
export function portrait (set, all, { skip = [], skipTopics = [] } = {}) {
  const here = set.filter(doc => !doc.lang)
  const inside = new Set(here)
  const others = all.filter(doc => !doc.lang && !inside.has(doc))
  if (here.length < LEAST || others.length < LEAST) return null

  // Longer hymns have more of every word, which is no news about any of them. So what is
  // expected of these hymns comes from all of those about as long as each one.
  const everyone = [...here, ...others]
  const band = doc => Math.min(9, Math.floor(traits(doc).content.size / 8))
  const [asked, there] = [here, others].map(docs => {
    const sizes = Array(10).fill(0)
    docs.forEach(doc => { sizes[band(doc)] += 1 })
    return sizes
  })
  const weights = asked.map((n, k) => (n ? n / (n + there[k]) : 0))

  /** What is in more of these hymns than luck would explain, the surest first. */
  const above = (name, skipped, times, most) => {
    const [a, b] = [countIn(here, name), countIn(others, name)]
    const expected = new Map()
    everyone.forEach(doc => {
      const weight = weights[band(doc)]
      if (weight) traits(doc)[name].forEach(x => bump(expected, x, weight))
    })
    const left = new Set(skipped)
    // What is hardly ever sung could not stand out, whatever these hymns were.
    const tried = [...a].filter(([x, n]) => n + (b.get(x) || 0) > 2)
    const found = tried.filter(([x, n]) => n > 2 && !left.has(x)).map(([x, n]) => ({
      x, n, share: n / here.length, there: (b.get(x) || 0) / others.length, luck: atLeast(n, here.length, expected.get(x) / here.length)
    })).sort((x, y) => x.luck - y.luck)
    // Benjamini and Hochberg's rule: the longest list in which so few are expected by luck.
    const sure = found.reduce((all, { luck }, i) => (luck * tried.length < BY_LUCK * (i + 1) ? i + 1 : all), 0)
    return found.slice(0, sure).filter(x => x.share > x.there * times).slice(0, most)
  }

  const [p, q] = [countIn(here, 'voices'), countIn(others, 'voices')]
  return {
    hymns: here.length,
    words: above('content', skip, 1.2, 14).map(({ x, n, share, there }) => [x, n, there ? share / there : Infinity]),
    topics: above('topics', skipTopics, 1.15, 5).map(({ x, share, there }) => [x, share, there]),
    voices: ['eu', 'nos', 'vos', 'tu', 'voce'].map(id => [id, (p.get(id) || 0) / here.length, (q.get(id) || 0) / others.length])
  }
}

/**
 * In which fifth of a hymn the lines that match come, as five shares that add up to 1. Each
 * hymn counts once, however many of its lines match, and if the place did not matter each
 * share would be a fifth. `isEven` when luck alone could draw the shape they have. `isMatch`
 * receives a folded line with a space at each end.
 */
export function placesOf (docs, isMatch) {
  const fifths = [0, 0, 0, 0, 0]
  let hymns = 0
  docs.forEach(doc => {
    const lines = doc.stanzas.flatMap(s => s.split('\n')).map(line => ` ${fold(line)} `)
    if (lines.length < 5) return
    const at = lines.flatMap((line, i) => (isMatch(line) ? [i] : []))
    if (!at.length) return
    hymns += 1
    at.forEach(i => fifths.forEach((_, k) => {
      // A line may lie across two fifths.
      const overlap = Math.min((i + 1) / lines.length, (k + 1) / 5) - Math.max(i / lines.length, k / 5)
      if (overlap > 0) fifths[k] += (overlap * lines.length) / at.length
    }))
  })
  const shares = fifths.map(n => (hymns ? n / hymns : 0))
  // One line at random is in a given fifth or not: that is as uneven as luck gets.
  const error = Math.sqrt((0.2 * 0.8) / (hymns || 1))
  return { hymns, shares, isEven: shares.every(share => Math.abs(share - 0.2) < 2.6 * error) }
}

/**
 * How much of each hymnal is in a set, evened out so that a hymnal of three hymns with one
 * of them does not outshine all the others. `counts` has [hymnal, hymns in the set].
 */
export function presence (hymnals, counts) {
  const n = new Map(counts)
  const total = hymnals.reduce((all, x) => all + x.n, 0)
  const usual = counts.reduce((all, [, k]) => all + k, 0) / total
  return hymnals.map((x, h) => (n.has(h) ? (n.get(h) + 10 * usual) / (x.n + 10) : 0))
}
