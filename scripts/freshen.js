// Puts the up-to-date text of a hymn in place of the 2024 copy's, and keeps the
// translation, which only that copy has.
import { tidyTitle, cleanText, words, fold } from '../src/text.js'
import { splitLanguages, isEnglish } from './analysis.js'

/**
 * What a hymn may have besides its number, title and texts. `mix` has a letter for each
 * stanza of a hymn sung in two languages, `lang` is there when it is not Portuguese.
 */
export const DETAILS = ['bars', 'enBars', 'by', 'to', 'form', 'id', 'audio', 'enFirst', 'mix', 'lang']

const texts = stanzas => stanzas.map(s => s.text)
const score = stanzas => stanzas.reduce((total, s) => total + s.score, 0)

/** How much of `a` is also in `b`, from 0 to 1. */
function likeness (a, b) {
  const there = new Set(b.flatMap(words))
  const here = a.flatMap(words)
  return here.length ? here.filter(word => there.has(word)).length / here.length : 0
}

/**
 * The new text joins stanzas that one bar or one gap had split. Says how many of the
 * stanzas in `before` make up each one in `now`, or null when they do not line up.
 */
function joins (before, now) {
  let at = 0
  const out = []
  for (const stanza of now) {
    const size = words(stanza).length
    let seen = 0
    const from = at
    while (seen < size && at < before.length) seen += words(before[at++]).length
    if (seen !== size) return null
    out.push(at - from)
  }
  return out
}

/** Join the stanzas of a translation as the original's were, so both go side by side. */
export function regroup (before, now, translation) {
  const sizes = joins(before, now)
  if (!sizes || before.length !== translation.length) return null
  let at = 0
  const out = sizes.map(size => {
    at += size
    return translation.slice(at - size, at).join('\n')
  })
  return at === translation.length ? out : null
}

/**
 * The 2024 copy has the original and then the translation. The new text is only the
 * original, so it tells where one ends and the other begins.
 */
function translationOf (now, old) {
  const sizes = joins(texts(old), texts(now))
  if (!sizes) return null
  const at = sizes.reduce((a, b) => a + b, 0)
  const before = old.slice(0, at)
  const rest = old.slice(at)
  if (!rest.length || words(texts(before).join('\n')).join(' ') !== words(texts(now).join('\n')).join(' ')) return null
  // Refrains such as "lá, lá, lá" say nothing about the language.
  const shared = list => new Set(texts(list).map(fold))
  const inBoth = shared(rest)
  const inFirst = shared(before)
  const original = score(before.filter(s => !inBoth.has(fold(s.text))))
  const other = score(rest.filter(s => !inFirst.has(fold(s.text))))
  // More of the same language is not a translation, but verses the source has dropped.
  const isTranslation = (original < 0) !== (other < 0)
  return {
    lang: original < 0 ? 'en' : 'pt',
    rest: isTranslation ? regroup(texts(before), texts(now), texts(rest)) || texts(rest) : []
  }
}

/**
 * `old` is a hymn of the 2024 copy: { stanzas, pt, en }. There is none for a new hymn.
 * `now` is the same hymn in hinos/livro.json. The stanzas of both have been scored.
 */
export function freshen (old = { stanzas: [], pt: [], en: [] }, now) {
  const { id, n, by, to, form, audio, stanzas } = now
  const hymn = { id, n, title: tidyTitle(cleanText(now.t)), pt: [], en: [] }
  if (now.gone) return { ...hymn, gone: true }
  Object.assign(hymn, { by, to, form, audio })
  if (!stanzas.length) return hymn

  const put = (lang, list) => {
    hymn[lang] = texts(list)
    const bars = list.map(s => s.bars || '')
    if (bars.some(Boolean)) hymn[lang === 'en' ? 'enBars' : 'bars'] = bars
  }
  const found = translationOf(stanzas, old.stanzas)
  if (found) {
    put(found.lang, stanzas)
    hymn[found.lang === 'en' ? 'pt' : 'en'] = found.rest
  } else {
    const lang = likeness(texts(stanzas), old.en) > likeness(texts(stanzas), old.pt) ? 'en' : 'pt'
    if (!old.stanzas.length || joins(texts(old.stanzas), texts(stanzas))) {
      const parts = splitLanguages(stanzas)
      if (parts.pt.length && parts.en.length) {
        // Sung in both languages: one text, in the order of the source, not a translation.
        put('pt', stanzas)
        const mix = stanzas.map(s => (s.score < 0 && isEnglish(s.text) ? 'e' : 'p')).join('')
        if (mix.includes('e')) hymn.mix = mix
      } else {
        put('pt', parts.pt)
        put('en', parts.en)
      }
    } else {
      put(lang, stanzas)
      hymn[lang === 'en' ? 'pt' : 'en'] = old[lang === 'en' ? 'pt' : 'en']
      // Fewer stanzas, with no bar to explain it: the breaks were lost on the way.
      const lost = !stanzas.some(s => s.bars) && stanzas.length < old[lang].length &&
        likeness(old[lang], hymn[lang]) > 0.95
      if (lost) hymn[lang] = old[lang]
    }
  }
  // For the .lvr files, which have the hymn as it was received.
  if (hymn.en.length && (found ? found.lang === 'en' : hymn.en[0] === stanzas[0].text)) hymn.enFirst = true
  return hymn
}
