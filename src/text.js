// Text helpers shared by the build script, the site and the tests, so a word is
// counted, searched and highlighted the same way everywhere.

const LETTERS = /[\p{L}\p{N}]+/gu
const WORD = /\p{L}+(?:['-]\p{L}+)*/gu

/** Repair what the scrape left behind: HTML tags, broken ligatures, stray marks. */
export function cleanText (raw) {
  return raw
    .normalize('NFC')
    .replace(/<\/?\w+[^>]*>/g, '')
    // The source prints the "fi" and "fl" ligatures as an entity plus a space,
    // or as a split word: "&#64257; lho" and "fi lho" are both "filho".
    .replace(/&#64257;\s?/g, 'fi')
    .replace(/&#64258;\s?/g, 'fl')
    .replace(/(\p{L}*f[il]) (?=\p{Ll})/gu, '$1')
    .replace(/&#65279;|[\ufeff\u200b\u00ad]/g, '')
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(code))
    .replace(/\\a/g, 'á')
    .replace(/[\u2018\u2019\u00b4`]/g, "'")
    .replace(/\r\n?/g, '\n')
    .replace(/[^\S\n]+/g, ' ')
    .split('\n')
    .map(line => line.trim())
    .join('\n')
    .trim()
}

const SMALL = new Set((
  'a à ao aos as às o os e ou de do da dos das em no na nos nas um uma por pelo pela ' +
  'pelos pelas para pra com sem que se me te lhe num numa neste nesta nestes nestas nesse ' +
  'nessa deste desta destes destas desse dessa daquele daquela naquele naquela até entre sobre sob'
).split(' '))

/** The source capitalises every word: "Pai Do Céu" → "Pai do Céu", "B.g." → "B.G." */
export function tidyTitle (title) {
  return title.split(' ').map((word, i, all) => {
    if (/^(\p{L}\.){2,}$/u.test(word)) return word.toUpperCase()
    const inside = i > 0 && /[\p{L}\p{N},]$/u.test(all[i - 1])
    return inside && SMALL.has(word.toLowerCase()) ? word.toLowerCase() : word
  }).join(' ')
}

/** The sung words of a text, lower-cased, without punctuation or numbers. */
export function words (text) {
  const found = text.toLowerCase().match(WORD) || []
  // "p'ra" and "pra" are the same word.
  return found.map(w => w.replace(/^p'(r[aoáà]s?)$/, 'p$1'))
}

/** Lower-case, accent-free, punctuation-free form used for matching. */
export function fold (text) {
  return (
    text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .match(LETTERS) || []
  ).join(' ')
}

/** Every word in `text` with its position, for highlighting. */
export function tokens (text) {
  const out = []
  const re = new RegExp(LETTERS.source, 'gu')
  // Accents may be composed or not; matching runs on the text as displayed.
  let m
  while ((m = re.exec(text)) !== null) {
    out.push({ word: fold(m[0]), start: m.index, end: m.index + m[0].length })
  }
  return out
}

/** The word as these texts write it most: "coracao" is "coração". */
export function spelling (texts, word) {
  const wanted = fold(word)
  const found = new Map()
  texts.forEach(text => tokens(text).forEach(({ word: folded, start, end }) => {
    if (folded !== wanted) return
    const form = text.slice(start, end).toLowerCase()
    found.set(form, (found.get(form) || 0) + 1)
  }))
  const [best] = [...found].sort((a, b) => b[1] - a[1])
  return best ? best[0] : word
}

/** Stable key for a hymnal. Also used in saved favourites, so it must not change. */
export function hymnalKey ({ title, person }) {
  return `${title}__${person}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase()
}

/** Small repeatable hash, for the hymn of the day. */
export function hash (text) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  // Mix once more: dates differ only in the last characters.
  h ^= h >>> 15
  h = Math.imul(h, 2246822507)
  h ^= h >>> 13
  return h >>> 0
}
