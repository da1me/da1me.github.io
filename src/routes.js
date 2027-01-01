import { fold } from './text.js'

// Reads the address after "#". Addresses are in Portuguese, like the hymns.
const SECTIONS = ['constelacao', 'assuntos', 'palavras', 'hinarios']

/**
 * The hymnal meant by an address: "o-cruzeiro" is enough for
 * "o-cruzeiro-mestre-irineu", as long as no other hymnal starts that way. A hymnal that
 * was renamed keeps its key, and its new title leads to it too.
 */
export function wholeKey (hymnals, key) {
  if (hymnals.some(x => x.k === key)) return key
  const titled = hymnals.filter(x => fold(x.t).replace(/ /g, '-') === key)
  const meant = titled.length ? titled : hymnals.filter(x => x.k.startsWith(`${key}-`))
  return meant.length === 1 ? meant[0].k : key
}

export function parseRoute (hash) {
  if (!hash.startsWith('#/')) return { name: 'home' }
  const [path, query = ''] = hash.slice(2).split('?')
  let parts
  try {
    parts = path.split('/').map(decodeURIComponent)
  } catch (err) {
    return { name: 'missing' }
  }
  const [first, key, at, ...rest] = parts
  const asked = new URLSearchParams(query)
  const within = asked.get('em') || ''
  if (first === 'busca') return { name: 'search', q: parts.slice(1).join('/'), key: within }
  if (!first) return { name: 'home' }
  if (rest.length) return { name: 'missing' }
  if (first === 'hinario' && key) return at ? { name: 'hymn', key, at } : { name: 'hymnal', key }
  if (first === 'assunto' && key && !at) return { name: 'topic', id: key, key: within }
  if (first === 'palavra' && key && !at) return { name: 'word', word: key }
  if (first === 'pessoa' && key && !at) return { name: 'person', id: key }
  if (first === 'estudo' && key && !at) return { name: 'study', section: key }
  if (first === 'participe' && !at) return { name: 'commons', section: key, about: within }
  if (first === 'comparar') return { name: 'compare', a: key || '', b: at || '' }
  if (key) return { name: 'missing' }
  if (SECTIONS.includes(first)) return { name: 'home', section: first, ...(asked.get('por') && { by: asked.get('por') }) }
  if (first === 'estudo') return { name: 'study' }
  if (first === 'pessoas') return { name: 'people' }
  if (first === 'favoritos') return { name: 'saved' }
  if (first === 'sobre') return { name: 'about' }
  if (first === 'programas') return { name: 'tools' }
  if (first === 'apoie') return { name: 'support' }
  return { name: 'missing' }
}
