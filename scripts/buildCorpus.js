#!/usr/bin/env node
// Turns the hymns into the small files the site loads. hinos/livro.json has the texts,
// brought up to date by updateHymns.js. hinos/td.json, a copy from 2024, has the
// translations, and a few more hymnals.
//
//   hinos/site/index.json      hymnal list, themes and map: loaded first, by every page
//   hinos/site/<hymnal>.json   the text and analysis of one hymnal
//   hinos/site/search.json     every hymn in Portuguese, loaded on the first search
//   hinos/site/search-en.json  the translations, searched too when reading in English
//   hinos/full.json            everything in one file, offered for research
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { cleanText, tidyTitle, words, hymnalKey, hash } from '../src/text.js'
import { THEMES } from '../src/lexicon.js'
import { createSearch } from '../src/search.js'
import { TOPIC_IDS, findTopic } from '../src/topics.js'
import {
  scoreLanguages,
  splitLanguages,
  relateHymns,
  distinctiveWords,
  compareHymnals,
  themeShares,
  variety,
  layoutMap
} from './analysis.js'
import { freshen, regroup, DETAILS } from './freshen.js'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const target = path.join(root, 'hinos', 'site')
const read = name => JSON.parse(fs.readFileSync(path.join(root, 'hinos', name), 'utf8'))

const raw = read('td.json')
const sources = read('sources.json')
const livro = read('livro.json')

// Hymnals that gather hymns from other hymnals.
const COMPILATIONS = new Set([
  'a-santa-missa-mestre-irineu',
  'os-chamados-trabalho-de-cura-mestre-conselheiro-luiz-mendes',
  'alex-polari-selections-padrinho-alex-polari-de-alverga'
])

/* Clean the text and tell originals from translations. */

// Accents missing or misplaced in the titles of the source.
const ACCENTS = { Ceu: 'Céu', Cantico: 'Cântico', Hinario: 'Hinário', Froés: 'Fróes' }

// The title of the next hymn sometimes trails the last stanza: "117. Jardim…"
const isText = s => s.text && !/^\d{1,3}\. ?\S[^\n]*$/.test(s.text)

const allStanzas = []
const hymnals = raw.hinarios.map(h => ({ ...h, key: hymnalKey(h) })).map(h => ({
  // The key comes from the original title, even if the hymnal was renamed since:
  // saved favourites depend on it.
  key: h.key,
  title: tidyTitle((livro.hymnals[h.key] || { t: h.title }).t
    .replace(/\p{L}+/gu, word => ACCENTS[word] || word)),
  person: h.person,
  source: h.url || sources[h.key] || '',
  order: (livro.hymnals[h.key] || {}).order,
  hymns: h.hinos.map(hymn => {
    const stanzas = hymn.verses
      .flatMap(v => cleanText(v.text).split(/\n{2,}/).map(text => ({ text, lang: v.lang })))
      .filter(isText)
    allStanzas.push(...stanzas)
    return { n: hymn.index, title: tidyTitle(cleanText(hymn.title)), stanzas }
  })
}))

// The up-to-date texts take part in telling the languages apart.
Object.values(livro.hymnals).forEach(book => book.hymns.forEach(hymn => {
  hymn.stanzas = (hymn.w || []).map(([text, bars]) => ({ text: cleanText(text), bars, lang: 'pt' })).filter(isText)
  allStanzas.push(...hymn.stanzas)
}))
scoreLanguages(allStanzas)

const firstLine = hymn => (hymn.pt[0] || hymn.en[0] || '').split('\n')[0].replace(/[\s,.;:]+$/, '')

hymnals.forEach(h => {
  h.hymns.forEach(x => {
    const { pt, en } = splitLanguages(x.stanzas)
    x.pt = pt.map(s => s.text)
    x.en = en.map(s => s.text)
  })
  const book = livro.hymnals[h.key]
  if (book) h.hymns = book.hymns.map((now, i) => freshen(h.hymns[i], now))
  h.hymns.forEach(x => {
    x.untitled = !x.title
    if (x.untitled) x.title = firstLine(x)
  })
})

const shown = hymnals.filter(h => h.hymns.some(x => x.pt.length))
const hymns = shown.flatMap((h, hi) => h.hymns.map((x, i) =>
  Object.assign(x, { h: hi, i, hymnalKey: h.key, hymnalSize: h.hymns.length })
))

/* Analyse. */

relateHymns(hymns, COMPILATIONS)

// Where one copy of a hymn is translated, the other copies can be read in English too.
hymns.forEach(x => {
  if (x.en.length || !x.same) return
  const [found] = x.same.map(j => hymns[j])
    .filter(y => y.en.length && y.en.length === y.pt.length)
    .map(y => y.pt.length === x.pt.length ? y.en : regroup(y.pt, x.pt, y.en))
    .filter(Boolean)
  if (found) x.en = found
})

distinctiveWords(shown)
const pairs = compareHymnals(shown)
const main = hymns.filter(x => x.main)

const near = shown.map(() => [])
pairs.forEach(p => {
  if (p.score < 0.02) return
  if (near[p.a].length < 6) near[p.a].push([p.b, p])
  if (near[p.b].length < 6) near[p.b].push([p.a, p])
})

// Every star is tied to its closest ones; the rest of the ties can be revealed.
const ties = new Map()
near.forEach((list, a) => list.forEach(([b, p], rank) => {
  const id = `${Math.min(a, b)}.${Math.max(a, b)}`
  if (!ties.has(id) || ties.get(id).rank > rank) ties.set(id, { ...p, rank })
}))
const strongest = pairs[0].score
const mapLinks = [...ties.values()].filter(t => t.rank < 3)
  .map(t => ({ a: t.a, b: t.b, weight: 0.35 + 0.65 * Math.min(t.score / 0.4, 1) }))
const positions = layoutMap(shown.length, mapLinks)

/* Write. */

const round = (v, digits) => Number(v.toFixed(digits))
const place = j => [hymns[j].h, hymns[j].i, hymns[j].n, hymns[j].title]

const searchData = shown.map(h => h.hymns.map(x => {
  const sameAs = x.key && !x.main ? [hymns[x.mainIndex].h, hymns[x.mainIndex].i] : null
  const identical = sameAs && hymns[x.mainIndex].key === x.key
  // A refrain is stored once; repeating it would not change what is found.
  const text = identical ? '' : [...new Set(x.pt)].join('\n\n')
  if (x.gone) return ['', '', '']
  return sameAs ? [x.n, x.title, text, sameAs] : [x.n, x.title, text]
}))

const search = createSearch(searchData)

const themes = Object.fromEntries(Object.entries(THEMES).map(([theme, list]) => [
  theme,
  Object.keys(list)
    .map(word => [word, search.count(word)])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
]))

const wordCount = list => list.reduce((n, x) => n + x.pt.flatMap(words).length, 0)
const withText = list => list.filter(x => x.pt.length)

const index = {
  totals: {
    hymnals: shown.length,
    people: new Set(shown.map(h => h.person)).size,
    hymns: main.length,
    translated: main.filter(x => x.en.length).length,
    words: wordCount(main)
  },
  average: { themes: themeShares(main), variety: 0 },
  hymnals: shown.map(h => ({
    k: h.key,
    t: h.title,
    p: h.person,
    n: h.hymns.filter(x => !x.gone).length,
    // How many can be read in English; left out when none can.
    e: h.hymns.filter(x => x.en.length && x.pt.length).length || undefined,
    w: h.distinctive.slice(0, 3).map(([w]) => w)
  })),
  themes,
  topics: Object.fromEntries(TOPIC_IDS.map(id => [id, findTopic(search.docs, id).matches.length])),
  map: {
    xy: positions.map(([x, y]) => [round(x, 3), round(y, 3)]),
    // [hymnal, hymnal, strength 0–1, rank among its closest, shared words]
    ties: [...ties.values()]
      .sort((a, b) => a.rank - b.rank || b.score - a.score)
      .map(t => [t.a, t.b, round(t.score / strongest, 2), t.rank, t.shared.slice(0, 3)])
  }
}

const varieties = shown.map(h => variety(h.hymns)).filter(Boolean)
index.average.variety = Math.round(varieties.reduce((a, b) => a + b, 0) / varieties.length)

fs.rmSync(target, { recursive: true, force: true })
fs.mkdirSync(target, { recursive: true })
const sizes = {}
let sent = 0
const write = (name, data) => {
  const text = JSON.stringify(data)
  fs.writeFileSync(path.join(target, name), text)
  sizes[name] = Buffer.byteLength(text)
  sent += zlib.gzipSync(text).length
  return text
}

let everything = ''
shown.forEach((h, hi) => {
  const full = withText(h.hymns)
  const byLength = full.map(x => [x.i, x.pt.flatMap(words).length]).sort((a, b) => b[1] - a[1])
  const sung = full.flatMap(x => x.pt.flatMap(words))
  everything += write(`${h.key}.json`, {
    source: h.source,
    words: sung.length,
    distinct: new Set(sung).size,
    variety: variety(h.hymns),
    longest: byLength[0],
    shortest: byLength[byLength.length - 1],
    themes: themeShares(h.hymns),
    apart: h.distinctive.map(([w, n, z]) => [w, n, round(z, 1)]),
    near: near[hi].slice(0, 4).map(([j, p]) => [j, p.shared]),
    // The positions in the order to show them, when it is not 0, 1, 2…
    order: h.order,
    hymns: h.hymns.map(x => {
      const out = { n: x.n, t: x.title, pt: x.pt }
      if (x.untitled) out.untitled = true
      if (x.gone) out.gone = true
      if (x.en.length) out.en = x.en
      // Bars, author, dedication, rhythm, number at Nossa Irmandade: see freshen.js.
      DETAILS.forEach(name => { if (x[name]) out[name] = x[name] })
      if (x.same && x.same.length) out.same = x.same.map(place)
      if (x.related.length) out.related = x.related.map(r => [...place(r.to), r.shared])
      return out
    })
  })
})
everything += write('search.json', searchData)
everything += write('search-en.json', shown.map(h => h.hymns.map(x =>
  x.en.length && x.main ? [x.n, x.title, [...new Set(x.en)].join('\n\n')] : [x.gone ? '' : x.n, x.gone ? '' : x.title, '']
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
const verses = (list, bars, lang) => list.map((text, i) => ({ text, lang, bars: (bars && bars[i]) || undefined }))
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
      verses: [...verses(x.pt, x.bars, 'pt'), ...verses(x.en, x.enBars, 'en')]
    }))
  }))
})
fs.writeFileSync(path.join(root, 'hinos', 'full.json'), full)

const kb = n => `${Math.round(n / 1024)} KB`
const perHymnal = shown.map(h => sizes[`${h.key}.json`])
console.log(
  `${shown.length} hymnals, ${main.length} distinct hymns, ${index.totals.translated} translated\n` +
  `index ${kb(sizes['index.json'])} · search ${kb(sizes['search.json'])} · ` +
  `hymnals ${kb(Math.min(...perHymnal))} to ${kb(Math.max(...perHymnal))} · ` +
  `all in one ${kb(Buffer.byteLength(full))}`
)
