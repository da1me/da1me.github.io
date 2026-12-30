// The statistics behind the studies. Pure functions: the build counts the whole corpus
// with them, and the pages count what a reader asks for.
import { fold, words } from './text.js'
import { forms, isStopWord, isFoldedStopWord } from './lexicon.js'

const bump = (map, key, by = 1) => map.set(key, (map.get(key) || 0) + by)
const byCount = (a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)

/** What groups of hymns are compared by, in the order the build writes them. */
export const MEASURES = ['hymns', 'length', 'variety', 'names', 'nature', 'virtues', 'work', 'eu', 'nos', 'vos', 'shared']

/** What identifies a person in an address: "Padrinho Sebastião" → "padrinho-sebastiao". */
export const personKey = name => fold(name).replace(/ /g, '-')

/**
 * How surely a word is commoner here than there, as a z-score: above 2 is seldom chance.
 * `n` of `here` counts against `rest` of `there`. Log-odds with an informative prior
 * (Monroe, Colaresi and Quinn, 2008), which keeps rare words from winning by accident.
 */
export function logOdds (n, here, rest, there, share, prior = 60) {
  const p = Math.max(prior * share, 0.01)
  const odds = (x, size) => Math.log((x + p) / (size + prior - x - p))
  return (odds(n, here) - odds(rest, there)) / Math.sqrt(1 / (n + p) + 1 / (rest + p))
}

/* ------------------------------------------------------------------ rhymes */

const VOWEL = /[aeiouáéíóúâêôãõà]/
const plain = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '')

/** The sound a Portuguese word rhymes with: all from its stressed vowel on. */
export function rhymeOf (word) {
  const letters = [...word]
  const nasal = word.search(/(ão|ãos|ões|ães|ãe|ãs|ã)$/)
  if (nasal >= 0) return plain(word.slice(nasal)).replace(/s$/, '')
  const vowels = letters.flatMap((c, i) => (VOWEL.test(c) ? [i] : []))
  if (!vowels.length) return word
  const accent = letters.map(c => /[áéíóúâêô]/.test(c)).lastIndexOf(true)
  let at = accent
  if (at < 0) {
    at = vowels[vowels.length - 1]
    // Words that end in a, e, o, am, em are stressed on the vowel before.
    if (/([aeo]s?|[ae]m|ens)$/.test(word) && vowels.length > 1) {
      at = vowels[vowels.length - 2]
      const before = vowels[vowels.length - 3]
      // "terreiro", "noite": the stress is on the first of two vowels together.
      if (before === at - 1 && /[iu]/.test(letters[at]) && !/[qg]/.test(letters[before - 1] || '')) at = before
    } else if (/[aeo][iu]s?$/.test(word)) at = vowels[vowels.length - 2]
  }
  const sound = plain(word.slice(at))
  // "Jesus" rhymes with "luz"; at the end of an unstressed syllable, the s is a plural.
  return at === vowels[vowels.length - 1] ? sound.replace(/s$/, 'z') : sound.replace(/s$/, '')
}

/** The pairs of different words that rhyme at the ends of the lines of a stanza. */
export function rhymesIn (stanza) {
  const ends = stanza.split('\n').map(line => words(line).pop()).filter(Boolean)
  const found = new Set()
  ends.forEach((a, i) => ends.slice(i + 1, i + 4).forEach(b => {
    if (fold(a) !== fold(b) && rhymeOf(a) === rhymeOf(b)) found.add([a, b].sort().join(' '))
  }))
  return [...found].map(pair => pair.split(' '))
}

/* ------------------------------------------------------------------ voices */

// Who speaks and who is spoken to, by the words that say so.
const VOICES = {
  eu: 'eu me mim meu minha meus minhas comigo',
  nos: 'nos nosso nossa nossos nossas conosco vamos',
  vos: 'vos vosso vossa vossos vossas convosco',
  tu: 'tu te ti teu tua teus tuas contigo',
  voce: 'voce voces'
}
const VOICE_SETS = Object.entries(VOICES).map(([name, list]) => [name, new Set(list.split(' '))])
// "nos" is also "in the", and "vós" loses its accent with "vos": only the accent tells.
const isInThe = word => word === 'nos'

/** Which of the five voices a text has: ['eu', 'vos']. */
export function voicesIn (texts) {
  const list = texts.flatMap(words).filter(w => !isInThe(w)).map(plain)
  return VOICE_SETS.filter(([, set]) => list.some(w => set.has(w))).map(([name]) => name)
}

/* ------------------------------------------------------- one word, up close */

/** The verses with a word, split around it: { h, i, n, before, word, after }. */
export function concordance (matches, word) {
  const wanted = new Set(forms(fold(word)))
  const out = []
  matches.forEach(doc => {
    // A verse counts once in a hymn, and not again for being written in capitals.
    const lines = new Map()
    doc.stanzas.flatMap(s => s.split('\n')).forEach(line => {
      const key = fold(line)
      if (!lines.has(key) || lines.get(key) === lines.get(key).toUpperCase()) lines.set(key, line)
    })
    lines.forEach(line => {
      const found = [...line.matchAll(/[\p{L}\p{N}]+/gu)].find(m => wanted.has(fold(m[0])))
      if (!found) return
      const end = found.index + found[0].length
      out.push({ doc, before: line.slice(0, found.index), word: line.slice(found.index, end), after: line.slice(end) })
    })
  })
  return out
}

const contentOf = stanza => new Set(fold(stanza).split(' ').filter(w => w.length > 2 && !isFoldedStopWord(w)))

/**
 * The words that share a stanza with `word` more than chance would have it, from the most
 * telling: [word, stanzas together, times more than expected].
 */
export function companions (docs, word, most = 12) {
  const wanted = new Set(forms(fold(word)))
  const together = new Map()
  const all = new Map()
  const spelled = new Map()
  let stanzas = 0
  let here = 0
  docs.forEach(doc => new Set(doc.stanzas).forEach(stanza => {
    const list = contentOf(stanza)
    if (!list.size) return
    stanzas += 1
    const has = [...list].some(w => wanted.has(w))
    if (has) {
      here += 1
      words(stanza).forEach(w => { if (!isStopWord(w)) spelled.set(fold(w), w) })
    }
    list.forEach(w => {
      bump(all, w)
      if (has && !wanted.has(w)) bump(together, w)
    })
  }))
  if (!here) return []
  return [...together]
    .filter(([, n]) => n >= Math.max(3, here * 0.01))
    .map(([w, n]) => {
      const expected = (here * all.get(w)) / stanzas
      return [spelled.get(w) || w, n, n / expected, (n - expected) / Math.sqrt(expected + 1)]
    })
    .filter(([, , times]) => times > 1.3)
    .sort((a, b) => b[3] - a[3])
    .slice(0, most)
    .map(([w, n, times]) => [w, n, times])
}

/** The words that rhyme with `word` in the hymns, and in how many hymns each does. */
export function rhymesWith (matches, word) {
  const wanted = new Set(forms(fold(word)))
  const found = new Map()
  matches.forEach(doc => {
    const here = new Set()
    doc.stanzas.forEach(stanza => rhymesIn(stanza).forEach(([a, b]) => {
      if (wanted.has(fold(a))) here.add(b)
      else if (wanted.has(fold(b))) here.add(a)
    }))
    here.forEach(w => bump(found, w))
  })
  return [...found].sort(byCount)
}

/* ------------------------------------------------------------- shared verses */

/** Shorter lines, such as "Viva o Mestre", are everybody's. */
export const isLong = line => line.split(' ').length > 3

/** The different verses of a hymn that are long enough to compare, folded. */
export const versesOf = stanzas =>
  new Set(stanzas.flatMap(s => s.split('\n')).map(fold).filter(isLong))

/** Where each verse is sung: Map(folded verse → [hymn, …]). */
export function verseIndex (hymns, textOf) {
  const index = new Map()
  hymns.forEach(x => versesOf(textOf(x)).forEach(verse => {
    if (index.has(verse)) index.get(verse).push(x)
    else index.set(verse, [x])
  }))
  return index
}

/* ---------------------------------------------------- two groups, side by side */

/** In how many hymns each content word is found: { counts, total, spelled }. */
function wordsByHymn (docs) {
  const counts = new Map()
  const spelled = new Map()
  let total = 0
  docs.forEach(doc => {
    const here = new Set()
    doc.stanzas.forEach(s => words(s).forEach(w => {
      if (isStopWord(w) || isFoldedStopWord(fold(w)) || w.length < 3) return
      here.add(fold(w))
      spelled.set(fold(w), w)
    }))
    here.forEach(w => bump(counts, w))
    total += here.size
  })
  return { counts, total, spelled }
}

/**
 * What tells two groups of hymns apart: { a, b }, each a list of
 * [word, hymns of a with it, hymns of b with it, z], from the most telling.
 */
export function contrast (docsA, docsB, most = 14) {
  const a = wordsByHymn(docsA)
  const b = wordsByHymn(docsB)
  const all = [...new Set([...a.counts.keys(), ...b.counts.keys()])].map(w => {
    const [n, m] = [a.counts.get(w) || 0, b.counts.get(w) || 0]
    const z = logOdds(n, a.total, m, b.total, (n + m) / (a.total + b.total))
    return [a.spelled.get(w) || b.spelled.get(w), n, m, z]
  }).filter(([, n, m]) => n + m > 2)
  const side = sign => all.filter(x => x[3] * sign > 1).sort((x, y) => (y[3] - x[3]) * sign).slice(0, most)
  return { a: side(1), b: side(-1) }
}

/** The pairs of hymns, one from each group, that share the most of their rarer words. */
export function closestPairs (docsA, docsB, all, most = 6) {
  const df = new Map()
  const bag = doc => new Set(doc.stanzas.flatMap(s => [...contentOf(s)]))
  all.forEach(doc => bag(doc).forEach(w => bump(df, w)))
  const vector = doc => {
    const list = [...bag(doc)].map(w => [w, Math.log(all.length / df.get(w))])
    const length = Math.hypot(...list.map(([, v]) => v)) || 1
    return { doc, size: list.length, list: new Map(list.map(([w, v]) => [w, v / length])) }
  }
  const spelled = new Map()
  docsA.forEach(doc => doc.stanzas.forEach(s => words(s).forEach(w => spelled.set(fold(w), w))))
  const right = docsB.map(vector)
  const pairs = []
  docsA.map(vector).forEach(x => right.forEach(y => {
    if (x.doc === y.doc || Math.min(x.size, y.size) < 8) return
    const shared = []
    let score = 0
    x.list.forEach((v, w) => {
      const part = v * (y.list.get(w) || 0)
      if (part) shared.push([w, part])
      score += part
    })
    // Above this it is the same hymn, written down twice.
    if (score > 0.12 && score < 0.9) pairs.push({ a: x.doc, b: y.doc, score, shared: shared.sort(byCount).slice(0, 4).map(([w]) => spelled.get(w)) })
  }))
  const used = new Set()
  return pairs.sort((x, y) => y.score - x.score).filter(({ a, b }) => {
    if (used.has(a) || used.has(b)) return false
    used.add(a).add(b)
    return true
  }).slice(0, most)
}

const logs = [0]
function logFactorial (n) {
  for (let i = logs.length; i <= n; i++) logs.push(logs[i - 1] + Math.log(i))
  return logs[n]
}

/** How likely it is that luck gives `n` or more hits in `tries`, when each has the chance `p`. */
export function atLeast (n, tries, p) {
  if (n <= 0 || p >= 1) return 1
  if (p <= 0) return 0
  let total = 0
  for (let k = n; k <= tries; k++) {
    const part = Math.exp(logFactorial(tries) - logFactorial(k) - logFactorial(tries - k) + k * Math.log(p) + (tries - k) * Math.log(1 - p))
    total += part
    // Past the middle the parts only shrink.
    if (k > tries * p && part < total * 1e-6) break
  }
  return Math.min(1, total)
}
