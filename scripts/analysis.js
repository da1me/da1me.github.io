// The analysis behind the site: telling originals from translations, spotting
// repeated hymns, and measuring what sets a hymnal apart or makes two alike.
import { words, fold } from '../src/text.js'
import { VARIANTS, isStopWord, isEnglishStopWord, themeOf, themeOfEnglish, THEMES } from '../src/lexicon.js'
import { logOdds } from '../src/stats.js'

const bump = (map, key, by = 1) => map.set(key, (map.get(key) || 0) + by)
const sum = list => list.reduce((a, b) => a + b, 0)

/* ---------------------------------------------------------------- language */

function features (text) {
  const list = words(text)
  const joined = ` ${list.join(' ')} `
  const out = [...list]
  for (let i = 0; i + 3 <= joined.length; i++) out.push(`#${joined.slice(i, i + 3)}`)
  return out
}

/** The weights of the features in `list`, added up. */
function sumOf (list, weight) {
  let total = 0
  for (const f of list) total += weight[f]
  return total
}

/**
 * Score every stanza: positive reads as Portuguese, negative as English.
 *
 * The labels saved by the scraper were guessed one short stanza at a time and
 * file about 500 Portuguese stanzas under French, Catalan and others. They are
 * good enough to learn both vocabularies from, and those then settle each case.
 */
export function scoreLanguages (stanzas) {
  const ids = new Map()
  const feats = stanzas.map(s => Int32Array.from(features(s.text), f => {
    if (!ids.has(f)) ids.set(f, ids.size)
    return ids.get(f)
  }))
  let english = stanzas.map(s => s.lang === 'en')

  for (let round = 0; round < 3; round++) {
    const pt = new Float64Array(ids.size)
    const en = new Float64Array(ids.size)
    feats.forEach((list, i) => {
      const side = english[i] ? en : pt
      list.forEach(f => { side[f] += 1 })
    })
    const all = [pt, en].map(side => side.reduce((a, b) => a + b, 0) + 0.5 * ids.size)
    const weight = pt.map((n, f) => Math.log((n + 0.5) / all[0]) - Math.log((en[f] + 0.5) / all[1]))
    stanzas.forEach((s, i) => { s.score = sumOf(feats[i], weight) })
    english = stanzas.map(s => s.score < 0)
  }
  return stanzas
}

/**
 * Split a hymn into its Portuguese and English stanzas. Translations always come
 * as one block, usually with as many stanzas as the original, so the split is
 * decided for the hymn as a whole and a stray "Salve, salve" cannot break it.
 */
export function splitLanguages (stanzas) {
  const n = stanzas.length
  const total = sum(stanzas.map(s => s.score))
  let best = { value: total, at: n, ptFirst: true }
  if (-total > best.value) best = { value: -total, at: n, ptFirst: false }

  let left = 0
  for (let at = 1; at < n; at++) {
    left += stanzas[at - 1].score
    const right = total - left
    const bonus = (at * 2 === n ? 6 : 0) - 8
    if (left - right + bonus > best.value) best = { value: left - right + bonus, at, ptFirst: true }
    if (right - left + bonus > best.value) best = { value: right - left + bonus, at, ptFirst: false }
  }

  const first = stanzas.slice(0, best.at)
  const second = stanzas.slice(best.at)
  return best.ptFirst ? { pt: first, en: second } : { pt: second, en: first }
}

/** Whether a short text is surely English. "Salve, salve" and "I canta" are not. */
export const isEnglish = text =>
  new Set(words(text).filter(w => isEnglishStopWord(w) && !isStopWord(w))).size > 1

/* The commonest words of each language that the other one does not have. */
const SPANISH = new Set('y el los las del con muy yo es una mi mis en la le lo su sus hay este esta soy por'.split(' '))
const PORTUGUESE = new Set('e o os do dos da das com eu é uma um meu minha meus em na no a ao não sou para seu sua'.split(' '))

/** A few hymns were received in Spanish. */
export function isSpanish (texts) {
  const list = texts.flatMap(words)
  const found = here => list.filter(w => here.has(w)).length
  return found(SPANISH) > found(PORTUGUESE) * 1.5
}

/* ------------------------------------------------- hymns: repeated, related */

/** The words of a hymn that say what it is about. */
function contentWords ({ sung, tongue }, spelling = new Map()) {
  const list = sung.flatMap(words)
  return tongue === 'en'
    ? list.map(w => w.replace(/'s$/, '')).filter(w => !isEnglishStopWord(w))
    : list.map(w => spelling.get(w) || w).filter(w => !isStopWord(w))
}

/**
 * Some hymnals were typed without accents: "mae", "forca". Gives each such word its usual
 * spelling, when that one is far more common.
 */
function usualSpellings (hymns) {
  const counts = new Map()
  hymns.forEach(x => { if (x.tongue === 'pt') x.sung.flatMap(words).forEach(w => bump(counts, w)) })
  const best = new Map()
  counts.forEach((n, w) => {
    const key = fold(w)
    if (!best.has(key) || counts.get(best.get(key)) < n) best.set(key, w)
  })
  const spelling = new Map(Object.entries(VARIANTS))
  counts.forEach((n, w) => {
    const usual = best.get(fold(w))
    if (w !== usual && fold(w) === w && n * 20 < counts.get(usual)) spelling.set(w, usual)
  })
  return spelling
}

/** Word weights of each hymn, scaled to length 1 (tf-idf). */
function hymnVectors (hymns) {
  const df = new Map()
  const spelling = usualSpellings(hymns)
  hymns.forEach(x => {
    x.counts = new Map()
    contentWords(x, spelling).forEach(w => bump(x.counts, w))
    x.counts.forEach((_, w) => bump(df, w))
  })
  hymns.forEach(x => {
    const vector = new Map()
    x.counts.forEach((c, w) => {
      if (df.get(w) > 1) vector.set(w, (1 + Math.log(c)) * Math.log(hymns.length / df.get(w)))
    })
    const length = Math.sqrt(sum([...vector.values()].map(v => v * v))) || 1
    vector.forEach((v, w) => vector.set(w, v / length))
    x.vector = vector
  })
}

/**
 * Give each hymn `same` (places where the same hymn appears again), `main`
 * (whether it is the entry to count) and `related` (hymns that share its rarer
 * words). The main entry is in the largest hymnal of whoever received the hymn, and in a
 * collection of hymns from other hymnals (`isCollection`) only when there is no other.
 */
export function relateHymns (hymns, isCollection) {
  hymnVectors(hymns)
  const postings = new Map()
  hymns.forEach((x, i) => x.vector.forEach((v, w) => {
    if (!postings.has(w)) postings.set(w, { at: [], v: [] })
    postings.get(w).at.push(i)
    postings.get(w).v.push(v)
  }))
  postings.forEach((list, w) => postings.set(w, { at: Int32Array.from(list.at), v: Float64Array.from(list.v) }))
  const scores = new Float64Array(hymns.length)

  const parent = hymns.map((_, i) => i)
  const root = i => (parent[i] === i ? i : (parent[i] = root(parent[i])))

  const byText = new Map()
  hymns.forEach((x, i) => {
    x.key = fold(x.whole.join(' '))
    if (!x.key) return
    if (byText.has(x.key)) parent[root(i)] = root(byText.get(x.key))
    else byText.set(x.key, i)
  })

  hymns.forEach((x, i) => {
    scores.fill(0)
    x.vector.forEach((v, w) => {
      const { at, v: others } = postings.get(w)
      for (let k = 0; k < at.length; k++) scores[at[k]] += v * others[k]
    })
    scores[i] = 0
    // Nothing below this is ever used, and leaving it out makes the sorting short.
    const close = []
    for (let j = 0; j < scores.length; j++) if (scores[j] > 0.15) close.push([j, scores[j]])
    x.near = close.sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 24)
    // The same hymn written down twice differs by a few spellings. Very short
    // texts can match by chance, so they must be identical.
    x.near.forEach(([j, s]) => {
      const lengths = [x.key.length, hymns[j].key.length]
      if (s > 0.9 && Math.min(...lengths) > 120 && Math.min(...lengths) / Math.max(...lengths) > 0.75) {
        parent[root(i)] = root(j)
      }
    })
  })

  const groups = new Map()
  hymns.forEach((x, i) => {
    if (!x.key) return
    const r = root(i)
    if (!groups.has(r)) groups.set(r, [])
    groups.get(r).push(i)
  })
  groups.forEach(group => {
    const rank = i => (hymns[i].isOwn ? 2e6 : 0) + (isCollection(hymns[i].h) ? 0 : 1e6) + hymns[i].hymnalSize
    const first = [...group].sort((a, b) => rank(b) - rank(a) || a - b)[0]
    group.forEach(i => {
      hymns[i].main = i === first
      hymns[i].mainIndex = first
      hymns[i].same = group.filter(j => j !== i && hymns[j].h !== hymns[i].h)
    })
  })

  hymns.forEach((x, i) => {
    x.related = []
    if (!x.key) return
    const used = new Set([root(i)])
    for (const [j, s] of x.near) {
      if (s < 0.2 || x.related.length === 3) break
      const group = root(j)
      if (used.has(group)) continue
      used.add(group)
      const target = hymns[j].main ? j : hymns[j].mainIndex
      const shared = [...x.vector]
        .filter(([w]) => hymns[j].vector.has(w))
        .map(([w, v]) => [w, v * hymns[j].vector.get(w)])
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([w]) => w)
      x.related.push({ to: target, shared })
    }
  })
  return hymns
}

/* -------------------------------------------------- hymnals: what sets apart */

/**
 * Words that set each group of hymns apart: how many of its hymns use a word, against how
 * many would if it sang like the rest. Hymns in English are compared with others in English,
 * or every English word would seem to set them apart.
 */
export function distinctiveWords (groups) {
  groups.forEach(g => { g.distinctive = [] })
  ;['pt', 'en'].forEach(tongue => {
    const all = new Map()
    const spread = new Map()
    const inHymns = groups.map(g => {
      const here = new Map()
      g.hymns.forEach(x => { if (x.tongue === tongue) x.counts.forEach((_, w) => bump(here, w)) })
      here.forEach((n, w) => {
        bump(all, w, n)
        bump(spread, w)
      })
      return here
    })
    const total = sum([...all.values()])
    groups.forEach((g, i) => {
      const here = sum([...inHymns[i].values()])
      const least = Math.max(2, Math.min(3, g.hymns.length / 12))
      inHymns[i].forEach((n, w) => {
        if (n < least || spread.get(w) < 2) return
        const z = logOdds(n, here, all.get(w) - n, total - here, all.get(w) / total)
        if (z > 0.8) g.distinctive.push([w, n, z])
      })
    })
  })
  groups.forEach(g => { g.distinctive = g.distinctive.sort((a, b) => b[2] - a[2]).slice(0, 80) })
}

/**
 * How alike two groups of hymns are: whether they lean towards, and away from, the same
 * words. Plain vocabulary overlap mostly finds the longest hymnals. This finds other
 * hymnals by the same person three times as reliably.
 *
 * `groups` are lists of hymns. The words of a hymn in English are turned into Portuguese
 * by `translate`, and measured against the other hymns in English, so that what is
 * compared is the meaning and not the language.
 *
 * Groups with fewer than `least` words are left out. Even one hymn, about 40 words, finds
 * the hymnal it was taken from 16% of the time, against 1% by chance; three hymns, 30%.
 */
export function compareGroups (groups, translate, least = 150) {
  const tongues = ['pt', 'en']
  const total = { pt: new Map(), en: new Map() }
  const size = { pt: 0, en: 0 }
  const spread = new Map()
  const sides = groups.map(list => {
    const side = { counts: new Map(), pt: 0, en: 0 }
    list.forEach(({ tongue, counts }) => {
      if (!tongues.includes(tongue)) return
      counts.forEach((c, w) => (tongue === 'en' ? translate(w) : [[w, 1]]).forEach(([word, p]) => {
        bump(side.counts, word, c * p)
        bump(total[tongue], word, c * p)
        side[tongue] += c * p
      }))
    })
    tongues.forEach(t => { size[t] += side[t] })
    side.counts.forEach((_, w) => bump(spread, w))
    return side
  })

  const vocabulary = [...spread.keys()].filter(w => spread.get(w) > 2)
  sides.forEach(side => {
    const lean = vocabulary.map(w => {
      const expected = sum(tongues.map(t => (size[t] ? (side[t] * (total[t].get(w) || 0)) / size[t] : 0)))
      return ((side.counts.get(w) || 0) - expected) / Math.sqrt(expected + 1)
    })
    const length = Math.sqrt(sum(lean.map(v => v * v))) || 1
    side.lean = lean.map(v => v / length)
    side.enough = side.pt + side.en >= least
  })

  const pairs = []
  sides.forEach((a, i) => {
    if (!a.enough) return
    for (let j = i + 1; j < sides.length; j++) {
      const b = sides[j]
      if (!b.enough) continue
      let score = 0
      const shared = []
      a.lean.forEach((v, k) => {
        const part = v * b.lean[k]
        score += part
        if (v > 0 && b.lean[k] > 0) shared.push([vocabulary[k], part])
      })
      shared.sort((p, q) => q[1] - p[1])
      pairs.push({ a: i, b: j, score, shared: shared.slice(0, 4).map(([w]) => w) })
    }
  })
  return pairs.sort((p, q) => q.score - p.score)
}

const themeCount = (x, find) => {
  const found = Object.fromEntries(Object.keys(THEMES).map(t => [t, 0]))
  let total = 0
  x.counts.forEach((c, w) => {
    total += c
    const theme = find(w)
    if (theme) found[theme] += c
  })
  return { found, total }
}

/**
 * How much to raise a count of themed words made in English. The same hymn has a few less
 * in its translation than in Portuguese, always in about the same proportion.
 */
export function themeScale (hymns) {
  const translated = hymns.filter(x => x.main && x.pt.length && x.en.length)
  const side = (texts, tongue, find) => {
    const counts = new Map()
    translated.forEach(x => contentWords({ sung: texts(x), tongue }).forEach(w => bump(counts, w)))
    return themeCount({ counts }, find)
  }
  const pt = side(x => x.pt, 'pt', themeOf)
  const en = side(x => x.en, 'en', themeOfEnglish)
  return Object.fromEntries(Object.keys(THEMES).map(t =>
    [t, (pt.found[t] / pt.total) / (en.found[t] / en.total)]))
}

/** Themed words per 100 content words, for a set of hymns. */
export function themeShares (hymns, scale) {
  const found = Object.fromEntries(Object.keys(THEMES).map(t => [t, 0]))
  let total = 0
  hymns.forEach(x => {
    if (x.tongue === 'es') return
    const english = x.tongue === 'en'
    const here = themeCount(x, english ? themeOfEnglish : themeOf)
    total += here.total
    Object.keys(found).forEach(t => { found[t] += here.found[t] * (english ? scale[t] : 1) })
  })
  return Object.fromEntries(
    Object.entries(found).map(([t, c]) => [t, total ? Math.round((1000 * c) / total) / 10 : 0])
  )
}

/**
 * Different words in every 500 sung, averaged along the hymnal. Unlike "unique
 * words divided by total", it can be compared between long and short hymnals.
 */
export function variety (hymns, span = 500) {
  const sung = hymns.flatMap(x => x.sung.flatMap(words))
  if (sung.length < span) return 0
  const samples = []
  for (let i = 0; i + span <= sung.length; i += 100) {
    samples.push(new Set(sung.slice(i, i + span)).size)
  }
  return Math.round(sum(samples) / samples.length)
}

/* ------------------------------------------------------------ constellation */

/** Repeatable random numbers, so every build draws the same sky. */
function random (seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Place the hymnals on a map: linked ones pull together, all others push apart.
 * Returns positions between 0 and 1.
 */
export function layoutMap (count, links, ratio = 1.7) {
  const rnd = random(7)
  const points = Array.from({ length: count }, () => ({ x: (rnd() - 0.5) * ratio, y: rnd() - 0.5 }))
  const ideal = Math.sqrt(ratio / count)

  const steps = 900
  for (let step = 0; step < steps; step++) {
    const heat = 0.06 * (1 - step / steps) ** 1.5
    const move = points.map(() => [0, 0])
    points.forEach((p, i) => {
      points.forEach((q, j) => {
        if (i === j) return
        const dx = p.x - q.x
        const dy = p.y - q.y
        const d = Math.hypot(dx, dy) || 1e-4
        const push = (ideal * ideal) / d
        move[i][0] += (dx / d) * push
        move[i][1] += (dy / d) * push
      })
      move[i][0] -= p.x * 0.35
      move[i][1] -= p.y * 0.35 * ratio
    })
    links.forEach(({ a, b, weight }) => {
      const dx = points[a].x - points[b].x
      const dy = points[a].y - points[b].y
      const d = Math.hypot(dx, dy) || 1e-4
      const pull = ((d * d) / ideal) * weight
      move[a][0] -= (dx / d) * pull
      move[a][1] -= (dy / d) * pull
      move[b][0] += (dx / d) * pull
      move[b][1] += (dy / d) * pull
    })
    points.forEach((p, i) => {
      const [mx, my] = move[i]
      const d = Math.hypot(mx, my) || 1
      p.x += (mx / d) * Math.min(d, heat)
      p.y += (my / d) * Math.min(d, heat)
    })
  }

  const range = key => {
    const list = points.map(p => p[key])
    const low = Math.min(...list)
    return [low, Math.max(...list) - low || 1]
  }
  const [x0, w] = range('x')
  const [y0, h] = range('y')
  return points.map(p => [(p.x - x0) / w, (p.y - y0) / h])
}
