// What the corpus shows when it is looked at as a whole: how words were translated, which
// verses and rhymes pass from one person to another, who speaks, which words go together.
import { words, fold } from '../src/text.js'
import { forms, isStopWord, isEnglishStopWord, themeOf } from '../src/lexicon.js'
import { rhymesIn, voicesIn, verseIndex, versesOf } from '../src/stats.js'
import { themeShares, variety } from './analysis.js'

const bump = (map, key, by = 1) => map.set(key, (map.get(key) || 0) + by)
const sum = list => list.reduce((a, b) => a + b, 0)
const percent = (n, of) => (of ? Math.round((100 * n) / of) : 0)

/* ------------------------------------------------------------ translations */

/** Pairs of verses, or of stanzas where the lines do not match, one in each language. */
function pairedLines (hymns) {
  const pairs = []
  hymns.filter(x => x.pt.length && x.pt.length === x.en.length).forEach(x => x.pt.forEach((stanza, k) => {
    const a = stanza.split('\n')
    const b = x.en[k].split('\n')
    if (a.length === b.length) a.forEach((line, i) => pairs.push([line, b[i]]))
    else pairs.push([stanza, x.en[k]])
  }))
  return pairs
    .map(([pt, en]) => [
      words(pt).filter(w => !isStopWord(w)),
      words(en).map(w => w.replace(/'s$/, '')).filter(w => !isEnglishStopWord(w))
    ])
    .filter(([pt, en]) => pt.length && en.length)
}

/**
 * How likely each word is to be the translation of another, learned from the hymns that
 * have one (IBM model 1). Nobody made this dictionary: it is how the translators did it.
 */
function learn (pairs, from, to) {
  let table = new Map()
  pairs.forEach(pair => pair[from].forEach(a => {
    if (!table.has(a)) table.set(a, new Map())
    pair[to].forEach(b => table.get(a).set(b, 1))
  }))
  for (let round = 0; round < 12; round++) {
    const next = new Map([...table.keys()].map(a => [a, new Map()]))
    pairs.forEach(pair => pair[to].forEach(b => {
      const all = sum(pair[from].map(a => table.get(a).get(b) || 0))
      if (all) pair[from].forEach(a => bump(next.get(a), b, (table.get(a).get(b) || 0) / all))
    }))
    next.forEach(row => {
      const all = sum([...row.values()])
      row.forEach((v, b) => { if (v / all > 1e-4) row.set(b, v / all); else row.delete(b) })
    })
    table = next
  }
  return table
}

/**
 * `toEnglish` has, for each word sung often enough in translated hymns, its usual
 * translations: Map(word → [[english, share], …]). `toPortuguese` turns one English word
 * into the Portuguese words it may stand for.
 */
export function learnTranslations (hymns) {
  const pairs = pairedLines(hymns)
  const seen = [new Map(), new Map()]
  pairs.forEach(pair => pair.forEach((list, k) => new Set(list).forEach(w => bump(seen[k], w))))
  const best = (row, least) => [...row].filter(([, p]) => p >= least).sort((a, b) => b[1] - a[1])

  const toEnglish = new Map()
  learn(pairs, 0, 1).forEach((row, w) => {
    if (seen[0].get(w) < 8) return
    const list = best(row, 0.12).slice(0, 4)
    if (list.length) toEnglish.set(w, list)
  })
  const back = new Map()
  learn(pairs, 1, 0).forEach((row, w) => {
    if (seen[1].get(w) < 4) return
    const list = best(row, 0.1).slice(0, 3)
    const all = sum(list.map(([, p]) => p))
    if (list.length) back.set(w, list.map(([to, p]) => [to, p / all]))
  })
  return { toEnglish, toPortuguese: w => back.get(w) || [] }
}

/* --------------------------------------------- verses, rhymes, words, voices */

// "E a sempre Virgem Maria" and "Da sempre Virgem Maria" are one verse here.
const opening = /^(?:(?:e|oh|ó|o|a|da|do|de|para|com|eu) )+/i

/** The verses sung by the most people, as they are most often written. */
export function sharedVerses (main, search, authorAt, most = 40) {
  const spelled = new Map()
  const portuguese = main.filter(x => x.tongue === 'pt')
  portuguese.forEach(x => x.sung.forEach(s => s.split('\n').forEach(line => {
    const key = fold(line)
    if (!spelled.has(key)) spelled.set(key, new Map())
    bump(spelled.get(key), line.replace(/[\s,.;:!?]+$/, ''))
  })))
  const known = list => new Set(list.map(x => x.author).filter(a => a >= 0)).size
  const kept = []
  ;[...verseIndex(portuguese, x => x.sung)]
    .map(([verse, list]) => [verse, known(list)])
    .sort((a, b) => b[1] - a[1])
    .slice(0, most * 3)
    .forEach(([verse]) => {
      const core = verse.replace(opening, '')
      if (!kept.some(x => x.core.includes(core) || core.includes(x.core))) kept.push({ verse, core })
    })
  return kept.slice(0, most * 1.5).map(({ verse }) => {
    const [line] = [...spelled.get(verse)].sort((a, b) => b[1] - a[1])[0]
    const text = line.replace(/^(e|oh|ó) /i, '').replace(/^./, letter => letter.toUpperCase())
    // Counted as the search does, so the number is the one the link leads to.
    const { matches } = search.find(`"${text}"`)
    return [text, matches.length, new Set(matches.map(authorAt).filter(a => a >= 0)).size]
  }).sort((a, b) => b[2] - a[2] || b[1] - a[1]).slice(0, most)
}

/** The rhymes in the most hymns: [word, word, hymns, people]. */
export function commonRhymes (main, most = 60) {
  const found = new Map()
  main.filter(x => x.tongue === 'pt').forEach(x =>
    new Set(x.sung.flatMap(rhymesIn).map(pair => pair.join(' '))).forEach(pair => {
      if (!found.has(pair)) found.set(pair, [])
      found.get(pair).push(x.author)
    }))
  return [...found].map(([pair, list]) => [...pair.split(' '), list.length, new Set(list.filter(a => a >= 0)).size])
    .sort((a, b) => b[2] - a[2]).slice(0, most)
}

/** How much of all that is sung the commonest words cover: [[words, percent], …]. */
export function coverage (main) {
  const counts = new Map()
  main.filter(x => x.tongue === 'pt').forEach(x => x.sung.forEach(s => words(s).forEach(w => bump(counts, w))))
  const list = [...counts].sort((a, b) => b[1] - a[1])
  const total = sum(list.map(([, n]) => n))
  let covered = 0
  const curve = []
  list.forEach(([, n], i) => {
    covered += n
    const at = i + 1
    if (at <= 1000 && (at % 20 === 0 || at === 1)) curve.push([at, Math.round((1000 * covered) / total) / 10])
  })
  return { distinct: list.length, once: list.filter(([, n]) => n === 1).length, curve }
}

/** In what share of the hymns each voice is heard. */
export function voices (list) {
  const portuguese = list.filter(x => x.tongue === 'pt')
  const heard = new Map()
  portuguese.forEach(x => voicesIn(x.sung).forEach(v => bump(heard, v)))
  return Object.fromEntries(['eu', 'nos', 'vos', 'tu', 'voce'].map(v => [v, percent(heard.get(v) || 0, portuguese.length)]))
}

/** Marks the hymns with a verse that someone else also sings. */
export function markShared (main) {
  const index = verseIndex(main, x => x.sung)
  main.forEach(x => {
    x.isShared = x.author >= 0 && [...versesOf(x.sung)].some(verse =>
      index.get(verse).some(y => y.author >= 0 && y.author !== x.author))
  })
}

/**
 * The measures by which groups of hymns are compared. A group with little Portuguese has
 * none: words, voices and variety do not compare across languages.
 */
export function measures (list, scale) {
  const portuguese = list.filter(x => x.tongue === 'pt' && x.sung.length)
  const sung = sum(portuguese.map(x => x.sung.flatMap(words).length))
  if (sung < 500 || portuguese.length < 5) return null
  const heard = voices(portuguese)
  return {
    hymns: portuguese.length,
    length: Math.round(sung / portuguese.length),
    variety: variety(portuguese),
    ...themeShares(portuguese, scale),
    eu: heard.eu,
    nos: heard.nos,
    vos: heard.vos,
    shared: percent(portuguese.filter(x => x.isShared).length, portuguese.length)
  }
}

/* --------------------------------------------------- words that go together */

/** The words in the most hymns, and which of them share stanzas more than expected. */
export function wordNetwork (main, count, most = 90) {
  const single = new Map()
  const portuguese = main.filter(x => x.tongue === 'pt')
  const spread = new Map()
  portuguese.forEach(x => x.counts.forEach((_, w) => bump(spread, w)))
  spread.forEach((_, w) => forms(w).slice(1).forEach(plural => { if (spread.has(plural)) single.set(plural, w) }))
  const chosen = [...spread].filter(([w]) => !single.has(w)).sort((a, b) => b[1] - a[1]).slice(0, most).map(([w]) => w)
  const at = new Map(chosen.map((w, i) => [w, i]))

  const seen = chosen.map(() => 0)
  const together = new Map()
  let stanzas = 0
  portuguese.forEach(x => new Set(x.sung).forEach(stanza => {
    stanzas += 1
    const here = [...new Set(words(stanza).map(w => at.get(single.get(w) || w)).filter(i => i !== undefined))].sort((a, b) => a - b)
    here.forEach((a, k) => {
      seen[a] += 1
      here.slice(k + 1).forEach(b => bump(together, `${a}.${b}`))
    })
  }))
  const pairs = [...together].map(([id, n]) => {
    const [a, b] = id.split('.').map(Number)
    const expected = (seen[a] * seen[b]) / stanzas
    return { a, b, n, score: (n - expected) / Math.sqrt(expected + 1) }
  }).filter(x => x.n > 9 && x.score > 2).sort((x, y) => y.score - x.score)
  return { nodes: chosen.map(w => [w, count(w), themeOf(w)]), pairs, placeOf: w => at.get(single.get(w) || w) }
}
