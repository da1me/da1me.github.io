#!/usr/bin/env node
// Turns the hymns into the small files the site loads:
//
//   hinos/site/index.json      hymnal list, themes and totals: loaded first, by every page
//   hinos/site/<hymnal>.json   the text and analysis of one hymnal
//   hinos/site/sky.json        the three constellations: hymnals, people and words
//   hinos/site/skies.json      the same ones by the other criteria
//   hinos/site/people.json     who received which hymns, and what sets each person apart
//   hinos/site/study.json      what the corpus shows as a whole, and the hymnals measured
//   hinos/site/words.json      how each word was translated
//   hinos/site/search.json     every hymn as it was received, loaded on the first search
//   hinos/site/search-en.json  the translations, searched too when reading in English
//   hinos/full.json            everything in one file, offered for research
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { fold, words, hash } from '../src/text.js'
import { THEMES, themeOf } from '../src/lexicon.js'
import { createSearch } from '../src/search.js'
import { MEASURES } from '../src/stats.js'
import { TOPIC_IDS, findTopic, topicsOf } from '../src/topics.js'
import { relateHymns, distinctiveWords, themeScale, themeShares, variety, layoutMap } from './analysis.js'
import { readCorpus } from './corpus.js'
import { findPeople } from './people.js'
import { learnTranslations, sharedVerses, commonRhymes, coverage, voices, markShared, measures, wordNetwork } from './study.js'
import { regroup, DETAILS } from './freshen.js'
import { CRITERIA, compareBy, recognise, endingWords, usualWords, sameUse, rhymeNetwork } from './criteria.js'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const target = path.join(root, 'hinos', 'site')

const { shown, hymns } = readCorpus(new URL('../', import.meta.url))
const people = findPeople(shown, hymns)

/* Analyse. */

// Hymnals made of hymns from others: nobody's in particular, or found whole elsewhere.
const text = x => x.whole.join('\n')
const largest = new Map()
hymns.forEach(x => largest.set(text(x), Math.max(largest.get(text(x)) || 0, x.hymnalSize)))
shown.forEach(h => {
  const copied = h.hymns.filter(x => x.whole.length && largest.get(text(x)) > h.hymns.length).length
  h.isCollection = !h.person || copied > h.hymns.length / 2
})

relateHymns(hymns, h => shown[h].isCollection)

// Where one copy of a hymn is translated, the other copies can be read in English too.
hymns.forEach(x => {
  if (x.en.length || !x.same) return
  const [found] = x.same.map(j => hymns[j])
    .filter(y => y.en.length && y.en.length === y.pt.length)
    .map(y => y.pt.length === x.pt.length ? y.en : regroup(y.pt, x.pt, y.en))
    .filter(Boolean)
  if (found) x.en = found
})

const main = hymns.filter(x => x.main)
main.forEach(x => { if (x.author >= 0) people[x.author].hymns.push(x) })
hymns.forEach(x => {
  if (!x.main || x.toPerson < 0 || x.author === x.toPerson) return
  people[x.toPerson].to.push(x)
  if (x.author >= 0) people[x.author].given.push(x)
})
markShared(main)
distinctiveWords(shown)
distinctiveWords(people)

const { toEnglish, toPortuguese } = learnTranslations(main)
const scale = themeScale(hymns)

const searchData = shown.map(h => h.hymns.map(x => {
  const sameAs = x.key && !x.main ? [hymns[x.mainIndex].h, hymns[x.mainIndex].i] : null
  const identical = sameAs && hymns[x.mainIndex].key === x.key
  // A refrain is stored once; repeating it would not change what is found.
  const sung = identical ? '' : [...new Set(x.whole)].join('\n\n')
  if (x.gone) return ['', '', '']
  if (x.lang) return [x.n, x.title, sung, sameAs, x.lang]
  return sameAs ? [x.n, x.title, sung, sameAs] : [x.n, x.title, sung]
}))
const search = createSearch(searchData)
search.docs.forEach(doc => {
  const x = shown[doc.h].hymns[doc.i]
  if (x.main) x.topics = topicsOf(doc)
})

/* Bring together. */

const round = (v, digits) => Number(v.toFixed(digits))

/** The closest neighbours of each one: a list of [other, pair] for every position. */
function nearest (count, list, least) {
  const near = Array.from({ length: count }, () => [])
  list.forEach(p => {
    if (p.score < least) return
    if (near[p.a].length < 6) near[p.a].push([p.b, p])
    if (near[p.b].length < 6) near[p.b].push([p.a, p])
  })
  return near
}

/** The kinds of tie that are not of the criterion: hymns in common, or too few words to be sure. */
const COMMON = 1
const HINT = 2

/**
 * Ties for the hymnals that cannot be compared by their own words. Those made of hymns
 * from others go with the hymnals that have the same hymns; very small ones, with those
 * they seem closest to.
 */
function looseTies (near, hints) {
  const alone = near.flatMap((list, h) => (list.length ? [] : [h]))
  return alone.flatMap(h => {
    const count = new Map()
    shown[h].hymns.forEach(x => new Set((x.same || []).map(j => hymns[j].h)).forEach(other => {
      if (other !== h) count.set(other, (count.get(other) || 0) + 1)
    }))
    const common = [...count].sort((a, b) =>
      shown[a[0]].isCollection - shown[b[0]].isCollection || b[1] - a[1])
    if (shown[h].hymns.filter(x => x.same && x.same.length).length * 2 >= shown[h].hymns.length) {
      return common.slice(0, 3).map(([b, n], rank) => ({ a: h, b, rank, score: 0, kind: COMMON, n }))
    }
    // Two small ones side by side would be chance against chance.
    return hints.filter(p => p.score > 0 && ((p.a === h && near[p.b].length) || (p.b === h && near[p.a].length))).slice(0, 2)
      .map((p, rank) => ({ ...p, rank, score: 0, kind: HINT }))
  })
}

/**
 * A constellation: where each star is, and its ties to the closest ones, as
 * [star, star, strength 0–1, rank among its closest, what they share, kind, criteria that agree].
 */
function mapOf (near, { share, loose = [], agree = () => 0, from }) {
  const ties = new Map()
  near.forEach((list, a) => list.forEach(([b, p], rank) => {
    const id = `${Math.min(a, b)}.${Math.max(a, b)}`
    if (!ties.has(id) || ties.get(id).rank > rank) ties.set(id, { ...p, rank })
  }))
  const list = [...ties.values(), ...loose]
  const scores = list.map(t => t.score).sort((a, b) => b - a)
  // A few very strong ties should not make all the others look like nothing.
  const strong = scores[Math.floor(scores.length / 50)] || 1
  const strength = t => Math.min(t.score / strong, 1)
  const links = list.filter(t => t.rank < 3).map(t => ({ a: t.a, b: t.b, weight: 0.35 + 0.65 * strength(t) }))
  return {
    xy: layoutMap(near.length, links, from).map(([x, y]) => [round(x, 3), round(y, 3)]),
    ties: list.sort((a, b) => a.rank - b.rank || b.score - a.score)
      .map(t => [t.a, t.b, round(strength(t), 2), t.rank, t.kind === COMMON ? t.n : share(t), t.kind || 0, agree(t.a, t.b)])
  }
}

const usual = usualWords(main)
const ending = endingWords(main)
/** What two groups share, as the site shows it. */
const SHOWN = {
  sings: t => t.shared().slice(0, 3).map(w => usual.get(w) || w),
  words: t => t.shared().slice(0, 3),
  small: t => t.shared().slice(0, 4).map(w => usual.get(w) || w),
  endings: t => t.shared().slice(0, 3).map(sound => ending.get(sound)),
  // "Only God" says little more than "God".
  topics: t => t.shared().filter((id, i, all) => id !== 'so-deus' || !all.includes('deus')).slice(0, 3),
  verses: t => {
    const [n, verse] = t.shared()
    return [n, spelledVerse.get(verse) || verse]
  }
}
const spelledVerse = new Map()
main.forEach(x => x.sung.forEach(s => s.split('\n').forEach(line => {
  if (!spelledVerse.has(fold(line))) spelledVerse.set(fold(line), line.replace(/[\s,.;:!?]+$/, ''))
})))

const sizeOf = list => list.reduce((n, x) => n + [...x.counts.values()].reduce((a, b) => a + b, 0), 0)
/** Below this many words, a likeness may be chance. Even one hymn, about 40, says a little. */
const ENOUGH = 150

/** The neighbours of each group by every criterion, with how many of them agree on a pair. */
function together (groups) {
  const enough = groups.map(list => sizeOf(list) >= ENOUGH)
  const by = Object.fromEntries(CRITERIA.map(name => {
    const compare = compareBy(name, toPortuguese)
    const all = compare(groups)
    const sure = all.filter(p => enough[p.a] && enough[p.b])
    return [name, { compare, all, near: nearest(groups.length, sure, name === 'verses' ? 0 : 0.02) }]
  }))
  const close = CRITERIA.map(name => by[name].near.map(list => new Set(list.map(([j]) => j))))
  const agree = (a, b) => close.filter(near => near[a].has(b) || near[b].has(a)).length
  return { by, agree }
}

// A hymn shared by two hymnals would make them look alike by itself.
const own = shown.map(h => h.hymns.filter(x => x.main && !x.same.length))
const hymnalsBy = together(own)
const { near } = hymnalsBy.by.sings
const peopleBy = together(people.map(p => p.hymns))
const peopleNear = peopleBy.by.sings.near

/** How well each criterion tells hymnals apart, for the site to say. */
const tested = Object.fromEntries(CRITERIA.map(name =>
  [name, recognise(own.filter((_, h) => !shown[h].isCollection), hymnalsBy.by[name].compare)]))

/* Write. */

const place = j => [hymns[j].h, hymns[j].i, hymns[j].n, hymns[j].title]

const themes = Object.fromEntries(Object.entries(THEMES).map(([theme, list]) => [
  theme,
  Object.keys(list)
    .map(word => [word, search.count(word)])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
]))

const wordCount = list => list.reduce((n, x) => n + x.whole.flatMap(words).length, 0)
const inPortuguese = main.filter(x => x.tongue === 'pt')
const spoken = coverage(main)
const heard = voices(main)
const verses = sharedVerses(main, search, ({ h, i }) => shown[h].hymns[i].author)
const rhymes = commonRhymes(main)
const mostly = (list, tongue) => list.filter(x => x.tongue === tongue && x.sung.length).length > list.length / 2

const index = {
  totals: {
    hymnals: shown.length,
    people: people.filter(p => p.hymns.length).length,
    hymns: main.length,
    english: main.filter(x => x.tongue === 'en').length,
    translated: main.filter(x => x.pt.length && x.en.length).length,
    words: wordCount(main)
  },
  // The first things the studies tell, for the home page.
  findings: {
    shared: Math.round((100 * inPortuguese.filter(x => x.isShared).length) / inPortuguese.length),
    verse: verses[0],
    rhyme: rhymes[0].slice(0, 3),
    hundred: Math.round(spoken.curve.find(([at]) => at === 100)[1]),
    eu: heard.eu,
    nos: heard.nos
  },
  average: { themes: themeShares(main, scale), variety: 0 },
  hymnals: shown.map(h => ({
    k: h.key,
    t: h.title,
    p: h.person,
    n: h.hymns.filter(x => !x.gone).length,
    // How many are translated, and whether most were received in English.
    e: h.hymns.filter(x => x.en.length && x.pt.length).length || undefined,
    l: mostly(h.hymns, 'en') ? 'en' : undefined,
    w: h.distinctive.slice(0, 3).map(([w]) => w)
  })),
  themes,
  topics: Object.fromEntries(TOPIC_IDS.map(id => [id, findTopic(search.docs, id).matches.length]))
}

const varieties = shown.filter(h => !mostly(h.hymns, 'en')).map(h => variety(h.hymns)).filter(Boolean)
index.average.variety = Math.round(varieties.reduce((a, b) => a + b, 0) / varieties.length)

fs.rmSync(target, { recursive: true, force: true })
fs.mkdirSync(target, { recursive: true })
const sizes = {}
let sent = 0
const write = (name, data) => {
  const json = JSON.stringify(data)
  fs.writeFileSync(path.join(target, name), json)
  sizes[name] = Buffer.byteLength(json)
  sent += zlib.gzipSync(json).length
  return json
}

const apart = (list, most) => list.slice(0, most).map(([w, n, z]) => [w, n, round(z, 1)])
/** The hymnals that a collection takes its hymns from, with how many. */
function gathers (h) {
  if (!h.isCollection) return undefined
  const from = new Map()
  h.hymns.forEach(x => {
    if (!x.key || x.main) return
    const { h: other } = hymns[x.mainIndex]
    from.set(other, (from.get(other) || 0) + 1)
  })
  const list = [...from].sort((a, b) => b[1] - a[1]).slice(0, 5)
  return list.length ? list : undefined
}

let everything = ''
shown.forEach((h, hi) => {
  const full = h.hymns.filter(x => x.whole.length)
  const byLength = full.map(x => [x.i, x.whole.flatMap(words).length]).sort((a, b) => b[1] - a[1])
  const sung = full.flatMap(x => x.whole.flatMap(words))
  everything += write(`${h.key}.json`, {
    source: h.source,
    who: h.owner >= 0 ? people[h.owner].key : undefined,
    words: sung.length,
    distinct: new Set(sung).size,
    variety: variety(h.hymns),
    longest: byLength[0],
    shortest: byLength[byLength.length - 1],
    themes: themeShares(h.hymns, scale),
    apart: apart(h.distinctive, 80),
    near: near[hi].slice(0, 4).map(([j, p]) => [j, SHOWN.sings(p), hymnalsBy.agree(hi, j)]),
    from: gathers(h),
    // The positions in the order to show them, when it is not 0, 1, 2…
    order: h.order,
    hymns: h.hymns.map(x => {
      const out = { n: x.n, t: x.title, pt: x.pt }
      if (x.untitled) out.untitled = true
      if (x.gone) out.gone = true
      if (x.en.length) out.en = x.en
      // Bars, author, dedication, rhythm, number at Nossa Irmandade: see freshen.js.
      DETAILS.forEach(name => { if (x[name]) out[name] = x[name] })
      if (x.by) out.who = people[x.author].key
      if (x.toPerson >= 0) out.toWho = people[x.toPerson].key
      if (x.same && x.same.length) out.same = x.same.map(place)
      if (x.related.length) out.related = x.related.map(r => [...place(r.to), r.shared])
      return out
    })
  })
})

const inOrder = m => m && MEASURES.map(name => m[name])
const hymnPlace = x => [x.h, x.i, x.n, x.title]
const some = list => (list.length ? list : undefined)
const named = people.map((p, i) => ({ ...p, i })).filter(p => p.hymns.length)
// Everyone keeps the position in `people`, which `by` refers to.
everything += write('people.json', {
  people: people.map((p, i) => ({
    k: p.key,
    t: p.name,
    n: p.hymns.length,
    h: p.hymnals.length ? p.hymnals : undefined,
    w: p.distinctive.length ? apart(p.distinctive, p.hymns.length < 10 ? 6 : 24) : undefined,
    near: peopleNear[i].length ? peopleNear[i].slice(0, 5).map(([j, q]) => [j, SHOWN.sings(q)]) : undefined,
    m: inOrder(measures(p.hymns, scale)) || undefined,
    // Hymns in hymnals that are not theirs, and those they gave and were given, with whom.
    o: some(p.hymns.filter(x => !x.isOwn).map(hymnPlace)),
    given: some(p.given.map(x => [...hymnPlace(x), x.toPerson])),
    to: some(p.to.map(x => [...hymnPlace(x), x.author]))
  })),
  // Who received each hymn of each hymnal: one number when it is always the same person.
  by: shown.map(h => {
    const list = h.hymns.map(x => x.author)
    return list.every(a => a === list[0]) ? list[0] : list
  })
})

/* The constellations. The first criterion of each is in sky.json, the others in skies.json. */

const stars = named.filter(p => p.hymns.length >= 8 && peopleNear[p.i].length)
const starAt = new Map(stars.map((p, at) => [p.i, at]))
const among = list => list.filter(p => starAt.has(p.a) && starAt.has(p.b))
  .map(p => ({ ...p, a: starAt.get(p.a), b: starAt.get(p.b) }))

/** Who offered hymns to whom, among the people on the map. */
function offerings () {
  const pairs = new Map()
  stars.forEach((p, at) => p.given.forEach(x => {
    const other = starAt.get(x.toPerson)
    if (other === undefined) return
    const id = `${Math.min(at, other)}.${Math.max(at, other)}`
    if (!pairs.has(id)) pairs.set(id, { a: Math.min(at, other), b: Math.max(at, other), gave: [0, 0] })
    pairs.get(id).gave[at < other ? 0 : 1] += 1
  }))
  return [...pairs.values()].map(p => ({ ...p, score: p.gave[0] + p.gave[1] })).sort((p, q) => q.score - p.score)
}

const hymnalMap = (name, from) => {
  const { all, near } = hymnalsBy.by[name]
  return mapOf(near, { share: SHOWN[name], loose: looseTies(near, all), agree: hymnalsBy.agree, from })
}
const personAgree = (a, b) => peopleBy.agree(stars[a].i, stars[b].i)
const personMap = (name, from) => mapOf(
  nearest(stars.length, among(peopleBy.by[name].all), name === 'verses' ? 0 : 0.02),
  { share: SHOWN[name], agree: personAgree, from })

const network = wordNetwork(main, search.count)
const verseWords = inPortuguese.flatMap(x => [...new Set(x.sung.flatMap(s => s.split('\n')))].map(words))
const rhyming = rhymeNetwork(rhymes)
const others = CRITERIA.filter(name => name !== 'sings')

const sky = {
  hymnals: hymnalMap('sings'),
  people: { nodes: stars.map(p => [p.key, p.name, p.hymns.length]), ...personMap('sings') },
  words: { nodes: network.nodes, ...mapOf(nearest(network.nodes.length, network.pairs, 2), { share: t => t.n }) },
  tested
}
everything += write('sky.json', sky)
everything += write('skies.json', {
  hymnals: Object.fromEntries(others.map(name => [name, hymnalMap(name, sky.hymnals.xy)])),
  people: {
    ...Object.fromEntries(others.map(name => [name, personMap(name, sky.people.xy)])),
    offered: mapOf(nearest(stars.length, offerings(), 0), { share: t => t.gave, agree: personAgree, from: sky.people.xy })
  },
  words: {
    use: mapOf(nearest(network.nodes.length, sameUse(verseWords, network.placeOf, network.nodes.length), 0.02), { share: () => 0, from: sky.words.xy }),
    rhyme: {
      nodes: rhyming.nodes.map(w => [w, search.count(w), themeOf(w)]),
      ...mapOf(nearest(rhyming.nodes.length, rhyming.pairs, 0), { share: t => t.n })
    }
  }
})

everything += write('study.json', {
  verses,
  rhymes,
  coverage: spoken,
  voices: heard,
  measures: shown.map(h => inOrder(measures(h.hymns, scale)))
})
everything += write('words.json', Object.fromEntries([...toEnglish].sort().map(([w, list]) =>
  [w, list.map(([to, p]) => [to, Math.round(100 * p)])])))
everything += write('search.json', searchData)
// A hymn received in English is in search.json already.
everything += write('search-en.json', shown.map(h => h.hymns.map(x =>
  x.en.length && x.main && x.tongue !== 'en' ? [x.n, x.title, [...new Set(x.en)].join('\n\n')] : [x.gone ? '' : x.n, x.gone ? '' : x.title, '']
)))

// Shown as progress while the search loads, and before keeping everything offline.
index.sizes = {
  'search.json': sizes['search.json'],
  'search-en.json': sizes['search-en.json'],
  all: sent
}
// Lets the browser tell one build's files from the next.
index.version = hash(JSON.stringify(index) + everything).toString(36)
write('index.json', index)

// The same shape as td.json, so what was made for that file still works.
const mixed = { p: 'pt', e: 'en' }
const versesOf = (list, bars, lang) => list.map((words, i) => ({ text: words, lang: typeof lang === 'string' ? lang : lang(i), bars: (bars && bars[i]) || undefined }))
const full = JSON.stringify({
  title: 'Entre Folhas',
  hinarios: shown.map(h => ({
    person: h.person,
    title: h.title,
    url: h.source,
    hinos: (h.order || h.hymns.map((_, i) => i)).map(i => h.hymns[i]).map(x => ({
      index: x.n,
      title: x.untitled ? '' : x.title,
      id: x.id,
      person: x.by,
      dedication: x.to,
      notation: x.form,
      verses: [
        ...versesOf(x.pt, x.bars, x.mix ? i => mixed[x.mix[i]] : x.lang === 'es' ? 'es' : 'pt'),
        ...versesOf(x.en, x.enBars, 'en')
      ]
    }))
  }))
})
fs.writeFileSync(path.join(root, 'hinos', 'full.json'), full)

const kb = n => `${Math.round(n / 1024)} KB`
const perHymnal = shown.map(h => sizes[`${h.key}.json`])
console.log(
  `${shown.length} hymnals, ${main.length} distinct hymns by ${index.totals.people} people, ${index.totals.translated} translated\n` +
  `index ${kb(sizes['index.json'])} · sky ${kb(sizes['sky.json'])} · skies ${kb(sizes['skies.json'])} · people ${kb(sizes['people.json'])} · ` +
  `study ${kb(sizes['study.json'])} · words ${kb(sizes['words.json'])} · search ${kb(sizes['search.json'])} · ` +
  `hymnals ${kb(Math.min(...perHymnal))} to ${kb(Math.max(...perHymnal))} · ` +
  `all in one ${kb(Buffer.byteLength(full))}`
)
