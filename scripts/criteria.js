// The criteria that bring hymnals and people together in the constellation, and a test of
// how well each one knows a hymnal from the others.
//
// Most turn a hymn into counts of something: its words, its small words, the sounds its
// verses end in. Two groups are alike when they lean towards, and away from, the same ones.
import { words, fold } from '../src/text.js'
import { isStopWord } from '../src/lexicon.js'
import { rhymeOf, versesOf } from '../src/stats.js'
import { random } from './analysis.js'

const bump = (map, key, by = 1) => map.set(key, (map.get(key) || 0) + by)
const sum = list => list.reduce((a, b) => a + b, 0)
const count = list => {
  const map = new Map()
  list.forEach(x => bump(map, x))
  return map
}

// The same word however it was typed, or the hymnals would be told apart by their typists.
const SPELLED = { pra: 'para', pras: 'para', pro: 'para', pros: 'para', oh: '' }
const evened = new Map()
function even (word) {
  if (!evened.has(word)) {
    const plain = word === 'é' ? word : fold(word)
    evened.set(word, SPELLED[plain] === undefined ? plain : SPELLED[plain])
  }
  return evened.get(word)
}

const linesOf = x => x.sung.flatMap(s => s.split('\n'))
/** The words of the lines that differ: some hymnals write the repeated ones out, others not. */
const wordsOnce = x => [...new Map(linesOf(x).map(line => [fold(line), line])).values()].flatMap(words)
const isPortuguese = x => x.tongue === 'pt'

/**
 * What each criterion counts in a hymn, as [thing, times]. Only the first two can say
 * anything of a hymn in English, through the Portuguese of its words.
 */
const COUNTS = {
  sings: translate => x => isPortuguese(x)
    ? [...count(wordsOnce(x).map(even).filter(Boolean))]
    : x.tongue === 'en' ? [...x.counts].flatMap(([w, n]) => translate(w).map(([to, p]) => [even(to), n * p])) : [],
  words: translate => x => isPortuguese(x)
    ? [...x.counts.keys()].map(w => [w, 1])
    : x.tongue === 'en' ? [...x.counts.keys()].flatMap(translate) : [],
  small: () => x => isPortuguese(x) ? [...count(wordsOnce(x).filter(isStopWord).map(even).filter(Boolean))] : [],
  endings: () => x => isPortuguese(x)
    ? [...count(linesOf(x).map(line => words(line).pop()).filter(Boolean).map(rhymeOf))]
    : [],
  topics: () => x => isPortuguese(x) ? x.topics.map(id => [id, 1]) : []
}

/** The criteria, the best at telling hymnals apart first. */
export const CRITERIA = ['sings', 'words', 'small', 'endings', 'verses', 'topics']

/**
 * How far each group is from what would be expected of its size, for each thing counted.
 * Hymns in English are measured against the others in English. The square root keeps one
 * very loud word from deciding everything.
 */
function leanings (groups, bagOf, least) {
  const tongues = ['pt', 'en']
  const total = { pt: new Map(), en: new Map() }
  const size = { pt: 0, en: 0 }
  const spread = new Map()
  const sides = groups.map(list => {
    const side = { counts: new Map(), pt: 0, en: 0 }
    list.forEach(x => {
      if (!tongues.includes(x.tongue)) return
      bagOf(x).forEach(([thing, n]) => {
        bump(side.counts, thing, n)
        bump(total[x.tongue], thing, n)
        side[x.tongue] += n
      })
    })
    tongues.forEach(t => { size[t] += side[t] })
    side.counts.forEach((_, thing) => bump(spread, thing))
    return side
  })
  const things = [...spread.keys()].filter(thing => spread.get(thing) >= least)
  const shares = tongues.map(t => Float64Array.from(things, thing => (size[t] ? (total[t].get(thing) || 0) / size[t] : 0)))
  return {
    things,
    leans: sides.map(side => {
      if (!side.pt && !side.en) return null
      const lean = Float64Array.from(things, (thing, k) => {
        const expected = side.pt * shares[0][k] + side.en * shares[1][k]
        const off = ((side.counts.get(thing) || 0) - expected) / Math.sqrt(expected + 1)
        return Math.sign(off) * Math.sqrt(Math.abs(off))
      })
      const length = Math.sqrt(lean.reduce((all, v) => all + v * v, 0)) || 1
      return lean.map(v => v / length)
    })
  }
}

/** Pairs of groups from the closest: { a, b, score, shared }. `shared()` is what they lean to together. */
function byLeaning (groups, bagOf, least = 3) {
  const { things, leans } = leanings(groups, bagOf, least)
  const pairs = []
  leans.forEach((a, i) => leans.forEach((b, j) => {
    if (j <= i || !a || !b) return
    let score = 0
    for (let k = 0; k < a.length; k++) score += a[k] * b[k]
    pairs.push({
      a: i,
      b: j,
      score,
      shared: () => things.map((thing, k) => [thing, a[k] > 0 && b[k] > 0 ? a[k] * b[k] : 0])
        .filter(([, part]) => part).sort((p, q) => q[1] - p[1]).slice(0, 4).map(([thing]) => thing)
    })
  }))
  return pairs.sort((p, q) => q.score - p.score)
}

/** Pairs of groups by the whole verses that both sing, for their size. */
function byVerses (groups) {
  const sets = groups.map(list => new Set(list.filter(isPortuguese).flatMap(x => [...versesOf(x.sung)])))
  const singers = new Map()
  sets.forEach((set, i) => set.forEach(verse => {
    if (singers.has(verse)) singers.get(verse).push(i)
    else singers.set(verse, [i])
  }))
  const common = new Map()
  singers.forEach((list, verse) => list.forEach((a, k) => list.slice(k + 1).forEach(b => {
    const id = a * groups.length + b
    if (common.has(id)) common.get(id).push(verse)
    else common.set(id, [verse])
  })))
  return [...common].map(([id, verses]) => {
    const [a, b] = [Math.floor(id / groups.length), id % groups.length]
    return {
      a,
      b,
      // Added to both sizes, so that one verse does not decide for a very small hymnal.
      score: verses.length / Math.sqrt((sets[a].size + 200) * (sets[b].size + 200)),
      // The verse that the fewest others sing says the most.
      shared: () => [verses.length, verses.sort((v, w) => singers.get(v).length - singers.get(w).length || w.length - v.length)[0]]
    }
  }).sort((p, q) => q.score - p.score)
}

/** Compares groups of hymns by one of the CRITERIA. `translate` takes an English word to Portuguese. */
export const compareBy = (name, translate) => name === 'verses'
  ? byVerses
  : (bagOf => {
      const bags = new Map()
      // A hymn is counted once, however many times it is compared.
      return groups => byLeaning(groups, x => {
        if (!bags.has(x)) bags.set(x, bagOf(x))
        return bags.get(x)
      }, name === 'topics' ? 1 : 3)
    })(COUNTS[name](translate))

/**
 * Cuts each group in two by chance, and says how often one half finds the other among all
 * the halves: { share in percent, halves }. By luck it would be 1 in that many.
 */
export function recognise (groups, compare, rounds = 4) {
  const lists = groups.map(list => list.filter(isPortuguese)).filter(list => list.length >= 12)
  let right = 0
  for (let round = 1; round <= rounds; round++) {
    const rnd = random(round)
    const halves = lists.flatMap(list => {
      const mixed = list.map(x => [rnd(), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x)
      const middle = Math.floor(mixed.length / 2)
      return [mixed.slice(0, middle), mixed.slice(middle)]
    })
    const closest = new Map()
    compare(halves).forEach(({ a, b }) => {
      if (!closest.has(a)) closest.set(a, b)
      if (!closest.has(b)) closest.set(b, a)
    })
    right += [...closest].filter(([a, b]) => (a ^ 1) === b).length
  }
  return { share: Math.round((100 * right) / (rounds * lists.length * 2)), halves: lists.length * 2 }
}

/** The word that most often ends a verse in each sound: "or" is "amor". */
export function endingWords (hymns) {
  const found = new Map()
  hymns.filter(isPortuguese).forEach(x => linesOf(x).forEach(line => {
    const word = words(line).pop()
    if (!word) return
    const sound = rhymeOf(word)
    if (!found.has(sound)) found.set(sound, new Map())
    bump(found.get(sound), word)
  }))
  return new Map([...found].map(([sound, list]) => [sound, [...list].sort((a, b) => b[1] - a[1])[0][0]]))
}

/** The usual spelling of each word that was evened out. */
export function usualWords (hymns) {
  const found = new Map()
  hymns.filter(isPortuguese).forEach(x => x.sung.flatMap(words).forEach(word => {
    const plain = even(word)
    if (!found.has(plain)) found.set(plain, new Map())
    bump(found.get(plain), word)
  }))
  return new Map([...found].map(([plain, list]) => [plain, [...list].sort((a, b) => b[1] - a[1])[0][0]]))
}

/* ------------------------------------------------------------------- words */

/**
 * Words used in the same way: those with the same others beside them, up to two away, in
 * the verses. `verses` are lists of words, and `placeOf` gives the position of a word among
 * the `total` that are compared.
 */
export function sameUse (verses, placeOf, total) {
  const beside = Array.from({ length: total }, () => new Map())
  const all = new Map()
  const seen = Array(total).fill(0)
  verses.forEach(list => list.forEach((word, i) => {
    const w = placeOf(word)
    ;[-2, -1, 1, 2].forEach(step => {
      const other = list[i + step]
      if (!other) return
      const place = step < 0 ? `${other}<` : `>${other}`
      bump(all, place)
      if (w === undefined) return
      bump(beside[w], place)
      seen[w] += 1
    })
  }))
  const everything = sum([...all.values()])
  const vectors = beside.map((places, w) => {
    const vector = new Map()
    places.forEach((n, place) => {
      if (all.get(place) < 20) return
      const more = Math.log((n * everything) / (all.get(place) * seen[w]))
      if (more > 0) vector.set(place, more)
    })
    const length = Math.hypot(...vector.values()) || 1
    vector.forEach((v, place) => vector.set(place, v / length))
    return vector
  })
  const pairs = []
  vectors.forEach((a, i) => vectors.slice(i + 1).forEach((b, k) => {
    const both = [...a].filter(([place]) => b.has(place)).map(([place, v]) => [place, v * b.get(place)])
      .sort((p, q) => q[1] - p[1])
    pairs.push({
      a: i,
      b: i + 1 + k,
      score: sum(both.map(([, v]) => v)),
      shared: () => both.slice(0, 3).map(([place]) => place)
    })
  }))
  return pairs.sort((p, q) => q.score - p.score)
}

/** The words of the commonest rhymes, joined when they rhyme: { nodes, pairs }. */
export function rhymeNetwork (rhymes, most = 90) {
  const at = new Map()
  const pairs = []
  rhymes.forEach(([a, b, hymns]) => {
    const added = [a, b].filter(w => !at.has(w))
    if (at.size + added.length > most) return
    added.forEach(w => at.set(w, at.size))
    pairs.push({ a: at.get(a), b: at.get(b), n: hymns, score: Math.sqrt(hymns) })
  })
  return { nodes: [...at.keys()], pairs }
}
