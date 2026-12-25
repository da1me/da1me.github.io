// The analysis behind the site: telling originals from translations, spotting
// repeated hymns, and measuring what sets a hymnal apart or makes two alike.
import { words, fold } from '../src/text.js'
import { isStopWord, themeOf, THEMES } from '../src/lexicon.js'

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

/**
 * Score every stanza: positive reads as Portuguese, negative as English.
 *
 * The labels saved by the scraper were guessed one short stanza at a time and
 * file about 500 Portuguese stanzas under French, Catalan and others. They are
 * good enough to learn both vocabularies from, and those then settle each case.
 */
export function scoreLanguages (stanzas) {
  const feats = stanzas.map(s => features(s.text))
  let english = stanzas.map(s => s.lang === 'en')

  for (let round = 0; round < 3; round++) {
    const seen = { pt: new Map(), en: new Map() }
    const total = { pt: 0, en: 0 }
    feats.forEach((list, i) => {
      const side = english[i] ? 'en' : 'pt'
      list.forEach(f => bump(seen[side], f))
      total[side] += list.length
    })
    const size = new Set([...seen.pt.keys(), ...seen.en.keys()]).size
    const p = (side, f) => Math.log(((seen[side].get(f) || 0) + 0.5) / (total[side] + 0.5 * size))
    stanzas.forEach((s, i) => {
      s.score = sum(feats[i].map(f => p('pt', f) - p('en', f)))
    })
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

  const text = s => s.text
  const first = stanzas.slice(0, best.at).map(text)
  const second = stanzas.slice(best.at).map(text)
  return best.ptFirst ? { pt: first, en: second } : { pt: second, en: first }
}

/* ------------------------------------------------- hymns: repeated, related */

/** Word weights of each hymn, scaled to length 1 (tf-idf). */
function hymnVectors (hymns) {
  const df = new Map()
  hymns.forEach(x => {
    x.counts = new Map()
    x.pt.forEach(s => words(s).forEach(w => {
      if (!isStopWord(w)) bump(x.counts, w)
    }))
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
 * words). `compilations` are hymnals made of hymns from others: they never hold
 * the main entry.
 */
export function relateHymns (hymns, compilations) {
  hymnVectors(hymns)
  const postings = new Map()
  hymns.forEach((x, i) => x.vector.forEach((v, w) => {
    if (!postings.has(w)) postings.set(w, [])
    postings.get(w).push([i, v])
  }))

  const parent = hymns.map((_, i) => i)
  const root = i => (parent[i] === i ? i : (parent[i] = root(parent[i])))

  const byText = new Map()
  hymns.forEach((x, i) => {
    x.key = fold(x.pt.join(' '))
    if (!x.key) return
    if (byText.has(x.key)) parent[root(i)] = root(byText.get(x.key))
    else byText.set(x.key, i)
  })

  hymns.forEach((x, i) => {
    const scores = new Map()
    x.vector.forEach((v, w) => postings.get(w).forEach(([j, u]) => {
      if (j !== i) bump(scores, j, v * u)
    }))
    x.near = [...scores].sort((a, b) => b[1] - a[1]).slice(0, 24)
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
    const rank = i => (compilations.has(hymns[i].hymnalKey) ? 0 : 1e6) + hymns[i].hymnalSize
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
 * Words that set each hymnal apart: how many of its hymns use a word, against
 * how many would if it sang like the rest (log-odds with an informative prior).
 */
export function distinctiveWords (hymnals) {
  const all = new Map()
  const spread = new Map()
  hymnals.forEach(h => {
    h.inHymns = new Map()
    h.hymns.forEach(x => x.counts.forEach((_, w) => bump(h.inHymns, w)))
    h.inHymns.forEach((n, w) => {
      bump(all, w, n)
      bump(spread, w)
    })
  })
  const total = sum([...all.values()])
  const prior = 60

  hymnals.forEach(h => {
    const here = sum([...h.inHymns.values()])
    const there = total - here
    const least = Math.max(2, Math.min(3, h.hymns.length / 12))
    h.distinctive = [...h.inHymns]
      .filter(([w, n]) => n >= least && spread.get(w) > 1)
      .map(([w, n]) => {
        const p = (prior * all.get(w)) / total
        const rest = all.get(w) - n
        const delta =
          Math.log((n + p) / (here + prior - n - p)) - Math.log((rest + p) / (there + prior - rest - p))
        return [w, n, delta / Math.sqrt(1 / (n + p) + 1 / (rest + p))]
      })
      .filter(([, , z]) => z > 0.8)
      .sort((a, b) => b[2] - a[2])
      .slice(0, 80)
  })
}

/**
 * How alike two hymnals are: whether they lean towards, and away from, the same
 * words. Plain vocabulary overlap mostly finds the longest hymnals. This finds
 * other hymnals by the same person three times as reliably.
 */
export function compareHymnals (hymnals) {
  const total = new Map()
  const spread = new Map()
  let size = 0
  hymnals.forEach(h => {
    h.counts = new Map()
    // A hymn shared by two hymnals would make them look alike by itself.
    h.hymns.filter(x => x.main && !(x.same || []).length).forEach(x =>
      x.counts.forEach((c, w) => bump(h.counts, w, c))
    )
    h.size = sum([...h.counts.values()])
    size += h.size
    h.counts.forEach((c, w) => {
      bump(total, w, c)
      bump(spread, w)
    })
  })

  const vocabulary = [...total.keys()].filter(w => spread.get(w) > 2)
  hymnals.forEach(h => {
    const lean = vocabulary.map(w => {
      const expected = (h.size * total.get(w)) / size
      return ((h.counts.get(w) || 0) - expected) / Math.sqrt(expected + 1)
    })
    const length = Math.sqrt(sum(lean.map(v => v * v))) || 1
    h.lean = lean.map(v => v / length)
  })

  const pairs = []
  hymnals.forEach((a, i) => {
    hymnals.forEach((b, j) => {
      if (j <= i || a.size < 150 || b.size < 150) return
      let score = 0
      const shared = []
      a.lean.forEach((v, k) => {
        const part = v * b.lean[k]
        score += part
        if (v > 0 && b.lean[k] > 0) shared.push([vocabulary[k], part])
      })
      shared.sort((p, q) => q[1] - p[1])
      pairs.push({ a: i, b: j, score, shared: shared.slice(0, 4).map(([w]) => w) })
    })
  })
  return pairs.sort((p, q) => q.score - p.score)
}

/** Themed words per 100 content words, for a set of hymns. */
export function themeShares (hymns) {
  const found = Object.fromEntries(Object.keys(THEMES).map(t => [t, 0]))
  let total = 0
  hymns.forEach(x => x.counts.forEach((c, w) => {
    total += c
    const theme = themeOf(w)
    if (theme) found[theme] += c
  }))
  return Object.fromEntries(
    Object.entries(found).map(([t, c]) => [t, total ? Math.round((1000 * c) / total) / 10 : 0])
  )
}

/**
 * Different words in every 500 sung, averaged along the hymnal. Unlike "unique
 * words divided by total", it can be compared between long and short hymnals.
 */
export function variety (hymns, span = 500) {
  const sung = hymns.flatMap(x => x.pt.flatMap(words))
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
