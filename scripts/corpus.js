// Reads the hymns and says what each one is: its texts, its language and who received it.
// hinos/livro.json has the texts, brought up to date by updateHymns.js. hinos/td.json, a
// copy from 2024, has the translations, and a few more hymnals.
import fs from 'node:fs'
import { cleanText, tidyTitle, hymnalKey } from '../src/text.js'
import { scoreLanguages, splitLanguages, isSpanish } from './analysis.js'
import { freshen } from './freshen.js'

// Accents missing or misplaced in the titles of the source.
const ACCENTS = { Ceu: 'Céu', Cantico: 'Cântico', Hinario: 'Hinário', Froés: 'Fróes' }

/** Hymnals of the 2024 copy that the site does not show. Take a key out to show it again. */
export const NOT_SHOWN = new Set([
  'luz-na-escuridao-padrinho-paulo-roberto',
  'nova-alianca-padrinho-paulo-roberto',
  'caminho-do-ceu-padrinho-paulo-roberto'
])

// The title of the next hymn sometimes trails the last stanza: "117. Jardim…"
const isText = s => s.text && !/^\d{1,3}\. ?\S[^\n]*$/.test(s.text)

const firstLine = hymn => (hymn.pt[0] || hymn.en[0] || '').split('\n')[0].replace(/[\s,.;:]+$/, '')

/** The language a hymn was received in, or the one that takes up most of it. */
function tongueOf ({ pt, en, enFirst, mix }) {
  if (mix) {
    const size = letter => pt.filter((_, k) => mix[k] === letter).join(' ').length
    return size('e') > size('p') ? 'en' : 'pt'
  }
  if (en.length && (enFirst || !pt.length)) return 'en'
  return isSpanish(pt) ? 'es' : 'pt'
}

/**
 * The hymnals that have at least one text, each with its hymns:
 * { key, title, person, source, order, hymns: [{ n, title, pt, en, lang, … }] }.
 * `tongue` is the language a hymn was received in, `whole` its text as received, and
 * `sung` the part of it in that language, which is what the analysis counts.
 */
export function readCorpus (root) {
  const read = name => JSON.parse(fs.readFileSync(new URL(`hinos/${name}`, root), 'utf8'))
  const raw = read('td.json')
  const sources = read('sources.json')
  const livro = read('livro.json')

  const allStanzas = []
  const known = raw.hinarios.map(h => ({ ...h, key: hymnalKey(h) }))
  const ours = new Set(known.map(h => h.key))
  const added = Object.entries(livro.hymnals).filter(([key]) => !ours.has(key))
    .map(([key, book]) => ({ key, title: book.t, person: book.p, url: `https://nossairmandade.com/hinario/${book.id}`, hinos: [] }))
  const hymnals = [...known, ...added].filter(h => !NOT_SHOWN.has(h.key)).map(h => ({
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

  hymnals.forEach(h => {
    h.hymns.forEach(x => {
      const { pt, en } = splitLanguages(x.stanzas)
      x.pt = pt.map(s => s.text)
      x.en = en.map(s => s.text)
    })
    const book = livro.hymnals[h.key]
    if (book) h.hymns = book.hymns.map((now, i) => freshen(h.hymns[i], now))
    h.hymns.forEach(x => {
      // Sometimes there is only the title, in English, where the text should be.
      if (!x.pt.length && x.en.join(' ').split(/\s+/).length < 5) x.en = []
      x.untitled = !x.title
      if (x.untitled) x.title = firstLine(x)
      x.tongue = tongueOf(x)
      if (x.tongue !== 'pt') x.lang = x.tongue
      // Of a hymn sung in two languages, the words are counted in the main one.
      const part = x.tongue === 'en' ? 'e' : 'p'
      x.whole = x.en.length && x.enFirst ? x.en : x.pt.length ? x.pt : x.en
      x.sung = x.mix ? x.pt.filter((_, k) => x.mix[k] === part) : x.whole
    })
  })

  const shown = hymnals.filter(h => h.hymns.some(x => x.sung.length))
  const hymns = shown.flatMap((h, hi) => h.hymns.map((x, i) =>
    Object.assign(x, { h: hi, i, hymnalKey: h.key, hymnalSize: h.hymns.length })
  ))
  return { shown, hymns }
}
