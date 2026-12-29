// Addresses inside the site. Positions start at 1 and match the printed number in
// most hymnals; a few restart their numbering, so the position is what is unique.
export const homeLink = (section = '') => `#/${section}`
export const hymnalLink = key => `#/hinario/${key}`
export const hymnLink = (key, i) => `#/hinario/${key}/${i + 1}`
export const searchLink = (q, key) =>
  `#/busca${q ? `/${encodeURIComponent(q)}` : ''}${key ? `?em=${key}` : ''}`
export const personLink = key => `#/pessoa/${key}`
export const wordLink = word => `#/palavra/${encodeURIComponent(word)}`
export const studyLink = '#/estudo'
export const peopleLink = '#/pessoas'
/** Each side is a hymnal by its key, or a person by "p." and theirs. */
export const compareLink = (a = '', b = '') => `#/comparar${a && `/${a}`}${b && `/${b}`}`
export const topicLink = (id, key) => `#/assunto/${id}${key ? `?em=${key}` : ''}`

/**
 * The positions of a hymnal's hymns in the order to show them. A hymn keeps its position
 * for good, so one added in the middle has a position at the end.
 */
export const inOrder = ({ order, hymns }) => order || hymns.map((_, i) => i)

/** Saved items: a hymnal by its key, a hymn by "key#position". */
export const hymnId = (key, i) => `${key}#${i + 1}`
export function readId (id) {
  const [key, at] = id.split('#')
  return { key, i: at === undefined ? -1 : Number(at) - 1 }
}
