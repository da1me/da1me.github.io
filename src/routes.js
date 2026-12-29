// Reads the address after "#". Addresses are in Portuguese, like the hymns.
const SECTIONS = ['hinarios', 'assuntos', 'palavras', 'constelacao']

/**
 * The hymnal meant by an address: "o-cruzeiro" is enough for
 * "o-cruzeiro-mestre-irineu", as long as no other hymnal starts that way.
 */
export function wholeKey (keys, key) {
  if (keys.includes(key)) return key
  const starting = keys.filter(k => k.startsWith(`${key}-`))
  return starting.length === 1 ? starting[0] : key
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
  const within = new URLSearchParams(query).get('em') || ''
  if (first === 'busca') return { name: 'search', q: parts.slice(1).join('/'), key: within }
  if (!first) return { name: 'home' }
  if (rest.length) return { name: 'missing' }
  if (first === 'hinario' && key) return at ? { name: 'hymn', key, at } : { name: 'hymnal', key }
  if (first === 'assunto' && key && !at) return { name: 'topic', id: key, key: within }
  if (key) return { name: 'missing' }
  if (SECTIONS.includes(first)) return { name: 'home', section: first }
  if (first === 'favoritos') return { name: 'saved' }
  if (first === 'sobre') return { name: 'about' }
  return { name: 'missing' }
}
