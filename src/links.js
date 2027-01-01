import { fold } from './text.js'

// Addresses inside the site. Positions start at 1 and match the printed number in
// most hymnals; a few restart their numbering, so the position is what is unique.
export const homeLink = (section = '') => `#/${section}`
/** The constellation, by one criterion. */
export const skyLink = by => `#/constelacao?por=${by}`
export const hymnalLink = key => `#/hinario/${key}`
export const hymnLink = (key, i) => `#/hinario/${key}/${i + 1}`
export const searchLink = (q, key) =>
  `#/busca${q ? `/${encodeURIComponent(q)}` : ''}${key ? `?em=${key}` : ''}`
export const personLink = key => `#/pessoa/${key}`
export const wordLink = word => `#/palavra/${encodeURIComponent(word)}`
export const studyLink = '#/estudo'
export const peopleLink = '#/pessoas'
export const toolsLink = '#/programas'
export const supportLink = '#/apoie'
/** Each side is a hymnal by its key, or a person by "p." and theirs. */
export const compareLink = (a = '', b = '') => `#/comparar${a && `/${a}`}${b && `/${b}`}`
export const topicLink = (id, key) => `#/assunto/${id}${key ? `?em=${key}` : ''}`

/**
 * The positions of a hymnal's hymns in the order to show them. A hymn keeps its position
 * for good, so one added in the middle has a position at the end.
 */
export const inOrder = ({ order, hymns }) => order || hymns.map((_, i) => i)

/** What people ask for and share. `about` is what a request is about, as an id below. */
export const joinLink = '#/participe'
export const askLink = about => `${joinLink}?em=${encodeURIComponent(about)}`

/**
 * What a favourite, a note or a request is about: a hymnal by its key, a hymn by
 * "key#position", a person by "p." and their key, a word by "w." and the word, folded.
 */
export const hymnId = (key, i) => `${key}#${i + 1}`
export const personId = key => `p.${key}`
export const wordId = word => `w.${fold(word).replace(/ /g, '-')}`
export function readId (id) {
  const [key, at] = id.split('#')
  return { key, i: at === undefined ? -1 : Number(at) - 1 }
}
