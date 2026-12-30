// Search over the hymn texts. Pure functions: the build script uses the same
// code to count words, so a number shown on the site matches the search it opens.
import { fold, tokens } from './text.js'
import { forms, isFoldedStopWord } from './lexicon.js'

const SEP = ' | '
const pad = s => ` ${s} `

/**
 * How many slips apart two words are: a letter added, left out or changed, or two
 * neighbours swapped. Gives up once it exceeds `max`.
 */
function distance (a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let before = []
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost)
      const swapped = i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]
      if (swapped) row[j] = Math.min(row[j], before[j - 2] + 1)
    }
    // A swap looks two rows back, so both rows must be past the limit.
    if (Math.min(...row) > max && Math.min(...prev) >= max) return max + 1
    before = prev
    prev = row
  }
  return prev[b.length]
}

/**
 * Build a search over `data`, one list of hymns per hymnal:
 * [number, title, "stanza\n\nstanza…", sameAs?, lang?], where `sameAs` is the
 * [hymnal, position] of the hymn's main entry when it appears in several hymnals, and
 * `lang` is there when the hymn was not received in Portuguese.
 */
export function createSearch (data, { titles = true } = {}) {
  const docs = []
  const byPlace = new Map()

  data.forEach((hymns, h) => {
    hymns.forEach(([n, title, text, sameAs, lang], i) => {
      const doc = { h, i, n, title, text, sameAs: sameAs || null, lang: lang || '' }
      docs.push(doc)
      byPlace.set(`${h}.${i}`, doc)
    })
  })
  // A repeated hymn carries no text of its own; read it from its main entry.
  docs.forEach(doc => {
    if (!doc.text && doc.sameAs) doc.text = byPlace.get(doc.sameAs.join('.')).text
    doc.stanzas = doc.text ? doc.text.split('\n\n') : []
    doc.folded = pad(doc.stanzas.map(fold).join(SEP))
    // The translation index retains the original titles to label results only.
    doc.foldedTitle = titles ? pad(fold(doc.title)) : ''
  })

  // How many distinct hymns contain each word, for ranking and for typos.
  const vocabulary = new Map()
  const main = docs.filter(doc => !doc.sameAs && doc.stanzas.length)
  main.forEach(doc => {
    new Set(doc.folded.split(' ')).forEach(word => {
      if (word && word !== '|') vocabulary.set(word, (vocabulary.get(word) || 0) + 1)
    })
  })

  const known = [...vocabulary.keys()]

  /**
   * The word someone most likely meant: the fewest slips, then the same first
   * letter, which people seldom miss, then the commonest. "Beja" is "beija", not "seja".
   */
  function closest (word) {
    const max = word.length >= 7 ? 2 : word.length >= 4 ? 1 : 0
    if (!max) return ''
    let best = ''
    let least = Infinity
    known.forEach(candidate => {
      const slips = distance(word, candidate, max)
      if (slips > max) return
      const miss = slips + (candidate[0] === word[0] ? 0 : 0.5)
      if (miss < least || (miss === least && vocabulary.get(candidate) > vocabulary.get(best))) {
        best = candidate
        least = miss
      }
    })
    return best
  }

  /** Turn one typed word into the strings to look for. */
  function term (typed) {
    let word = typed
    let corrected = false
    let exact = forms(word).filter(f => vocabulary.has(f))
    let prefix = !exact.length

    if (prefix && !known.some(k => k.startsWith(word))) {
      const near = closest(word)
      if (near) {
        word = near
        corrected = true
        exact = forms(near).filter(f => vocabulary.has(f))
        prefix = false
      }
    }

    const needles = prefix ? [` ${word}`] : exact.map(pad)
    const seen = prefix
      ? known.filter(k => k.startsWith(word)).reduce((sum, k) => sum + vocabulary.get(k), 0)
      : exact.reduce((sum, k) => sum + vocabulary.get(k), 0)
    // Rare words say more about which hymn someone has in mind than common ones.
    const weight = Math.max(Math.log((main.length + 1) / (seen + 1)), 0.15)
    return { typed, word, corrected, prefix, forms: exact, needles, weight, stop: isFoldedStopWord(word) }
  }

  const has = (text, t) => t.needles.some(needle => text.includes(needle))

  function occurrences (text, t) {
    let count = 0
    t.needles.forEach(needle => {
      let at = text.indexOf(needle)
      while (at !== -1) {
        count += 1
        at = text.indexOf(needle, at + needle.length - 1)
      }
    })
    return count
  }

  /** How much of the query the text has in one piece, word after word: 0 to 1. */
  function longestRun (text, terms, total) {
    let best = 0
    terms.forEach((_, from) => {
      let piece = ''
      let weight = 0
      for (let to = from; to < terms.length; to++) {
        piece += ` ${terms[to].word}`
        if (!text.includes(`${piece} `)) break
        weight += terms[to].weight
        best = Math.max(best, weight)
      }
    })
    return best / total
  }

  /** Find hymns with exactly these words together, as when they are typed in quotes. */
  function findPhrase (typed, hymnal) {
    const phrase = typed.join(' ')
    const counts = new Map()
    const matches = []
    docs.forEach(doc => {
      const inText = doc.folded.includes(pad(phrase))
      if (!inText && !doc.foldedTitle.includes(pad(phrase))) return
      if (hymnal >= 0 && doc.h !== hymnal) return
      counts.set(doc.h, (counts.get(doc.h) || 0) + 1)
      if (hymnal < 0 && doc.sameAs) return
      const at = inText ? doc.folded.split('|').findIndex(text => text.includes(pad(phrase))) : 0
      matches.push({ h: doc.h, i: doc.i, n: doc.n, title: doc.title, text: doc.stanzas[at] || '', lang: doc.lang, exact: true, score: 0 })
    })
    return {
      terms: typed.map(word => ({ typed: word, word, corrected: false, prefix: false, forms: [word], needles: [pad(word)], weight: 1, stop: false })),
      phrase,
      matches,
      maybe: [],
      byHymnal: [...counts].sort((a, b) => b[1] - a[1] || a[0] - b[0]),
      corrected: ''
    }
  }

  /**
   * Find hymns. `hymnal` limits the search to one hymnal; otherwise a hymn that
   * appears in several hymnals is listed once.
   */
  function find (query, { hymnal = -1 } = {}) {
    const typed = fold(query).split(' ').filter(Boolean)
    const empty = { terms: [], phrase: '', matches: [], maybe: [], byHymnal: [], corrected: '' }
    if (!typed.length) return empty
    if (/^\s*["“”].*["“”]\s*$/.test(query)) return findPhrase(typed, hymnal)

    const terms = typed.map(term)
    const total = terms.reduce((sum, t) => sum + t.weight, 0)
    const phrase = ` ${terms.map(t => t.word).join(' ')}`
    const pool = hymnal >= 0 ? docs.filter(doc => doc.h === hymnal) : docs

    const matches = []
    const maybe = []
    const counts = new Map()

    pool.forEach(doc => {
      const found = terms.map(t => has(doc.folded, t) || has(doc.foldedTitle, t))
      const everywhere = terms.reduce((sum, t, k) => sum + (found[k] ? t.weight : 0), 0) / total
      if (everywhere < 0.35) return
      const full = found.every(Boolean)
      if (!full && terms.length < 3) return
      if (full) counts.set(doc.h, (counts.get(doc.h) || 0) + 1)
      if (hymnal < 0 && doc.sameAs) return

      // Pick the stanza that fits best; it becomes the preview.
      const stanzas = doc.folded.split('|')
      let stanza = 0
      let cover = -1
      let exact = false
      stanzas.forEach((text, k) => {
        const inPhrase = terms.length > 1 && text.includes(phrase)
        const c = terms.reduce((sum, t) => sum + (has(text, t) ? t.weight : 0), 0) / total
        if (c + (inPhrase ? 1 : 0) > cover + (exact ? 1 : 0)) {
          cover = c
          stanza = k
          exact = inPhrase
        }
      })
      const title = doc.foldedTitle
      let score = (exact ? 100 : 0) + cover * 60 + everywhere * 20
      if (title.trim() === phrase.trim()) score += 90
      else if (title.includes(phrase)) score += 45
      if (terms.length === 1) score += Math.min(occurrences(doc.folded, terms[0]), 12)

      const hit = { h: doc.h, i: doc.i, n: doc.n, title: doc.title, text: doc.stanzas[stanza] || '', lang: doc.lang, exact, score }
      if (full) matches.push(hit)
      else maybe.push(hit)
    })

    const order = (a, b) => b.score - a.score || a.h - b.h || a.i - b.i
    matches.sort(order)

    // Partial matches only help when the exact words led almost nowhere. People
    // remember verses in pieces, so a hymn with a whole piece comes first.
    let close = []
    if (matches.length < 4) {
      maybe.forEach(x => {
        x.score += 60 * longestRun(byPlace.get(`${x.h}.${x.i}`).folded, terms, total)
      })
      maybe.sort(order)
      // Keep those about as close as the best one; the others would be noise.
      close = maybe.filter(x => x.score > maybe[0].score * 0.75).slice(0, 8)
    }

    return {
      terms,
      phrase: phrase.trim(),
      matches,
      maybe: close,
      byHymnal: [...counts].sort((a, b) => b[1] - a[1] || a[0] - b[0]),
      corrected: terms.some(t => t.corrected) ? terms.map(t => t.word).join(' ') : ''
    }
  }

  /** In how many distinct hymns a word (or its plural) appears. */
  const count = word => find(word).matches.length

  return { docs, find, count, size: main.length }
}

/** "Cruzeiro 29" → { words: "cruzeiro", number: "29" }, or null. */
export function numberQuery (query) {
  const m = /^(.*\D)\s*(\d{1,3})$/.exec(query.trim())
  if (!m) return null
  const rest = fold(m[1])
  return rest ? { words: rest, number: String(Number(m[2])) } : null
}

/** Keep the original positions, even if a hymnal starts numbering again. */
export function findHymns (hymns, query, translated = false) {
  const typed = fold(query).split(' ').filter(Boolean)
  const positions = []
  hymns.forEach((hymn, i) => {
    if (translated && !(hymn.en && hymn.en.length && hymn.pt.length)) return
    const title = pad(fold(hymn.t))
    const match = word => /^\d+$/.test(word)
      ? Number(word) === Number(hymn.n)
      : title.includes(` ${word}`)
    if (typed.every(match)) positions.push(i)
  })
  return positions
}

/** The people whose name matches every word typed, those with the most hymns first. */
export function findPeople (people, query) {
  const typed = fold(query).split(' ').filter(Boolean)
  if (!typed.length || typed.join('').length < 3) return []
  return people
    .filter(p => p.n && typed.every(word => pad(fold(p.t)).includes(` ${word}`)))
    .sort((a, b) => b.n - a.n)
}

/** Positions of the hymnals whose title or person matches every word typed. */
export function findHymnals (hymnals, query) {
  const typed = fold(query).split(' ').filter(Boolean)
  if (!typed.length) return []
  const out = []
  hymnals.forEach((h, i) => {
    const text = pad(fold(`${h.t} ${h.p}`))
    if (typed.every(word => text.includes(` ${word}`))) out.push(i)
  })
  return out
}

/**
 * Split `text` into [piece, isMatch] pairs. The whole phrase is marked where it
 * appears; otherwise each searched word is, leaving out "de", "que" and the like.
 */
export function highlight (text, result) {
  const { terms, phrase } = result
  if (!terms.length) return [[text, false]]
  const found = tokens(text)
  const is = (t, word) => (t.prefix ? word.startsWith(t.word) : t.forms.includes(word))
  const spans = []

  if (terms.length > 1 && phrase) {
    for (let k = 0; k + terms.length <= found.length; k++) {
      const whole = terms.every((t, j) =>
        j === terms.length - 1 ? found[k + j].word.startsWith(t.word) : found[k + j].word === t.word
      )
      if (whole) {
        spans.push([found[k].start, found[k + terms.length - 1].end])
        k += terms.length - 1
      }
    }
  }
  if (!spans.length) {
    const telling = terms.some(t => !t.stop) ? terms.filter(t => !t.stop) : terms
    found.forEach(({ word, start, end }) => {
      if (telling.some(t => is(t, word))) spans.push([start, end])
    })
  }

  const out = []
  let at = 0
  spans.forEach(([start, end]) => {
    if (start > at) out.push([text.slice(at, start), false])
    out.push([text.slice(start, end), true])
    at = end
  })
  if (at < text.length) out.push([text.slice(at), false])
  return out
}

/**
 * Tells whether a folded line, with a space at each end, has what was searched for: the
 * whole phrase when some hymn has it, otherwise any of the words that say something.
 */
export function lineMatcher ({ terms, phrase, matches }) {
  if (terms.length > 1 && matches.some(x => x.exact)) return line => line.includes(` ${phrase}`)
  const telling = terms.some(t => !t.stop) ? terms.filter(t => !t.stop) : terms
  return line => telling.some(t => t.needles.some(needle => line.includes(needle)))
}
