// Who received each hymn. The same person is written in several ways: "Luiz Mendes" and
// "Mestre-Conselheiro Luiz Mendes", "Jonathan Goldman" and "Padrinho Jonathan Goldman".
import { fold } from '../src/text.js'
import { personKey } from '../src/stats.js'

const TITLES = new Set('padrinho madrinha mestre conselheiro senhor senhora dona vovo'.split(' '))

// Names that no rule would join.
const ALIASES = { 'Gecila Teixeira': 'Madrinha Gecila', 'Clarice and Padrinho Jonathan Goldman': 'Padrinho Jonathan Goldman' }

/** The name without its titles, nor what follows in brackets. Mestre Irineu keeps his. */
function bare (name) {
  const list = fold(name.replace(/\(.*\)/, '')).split(' ')
  const rest = list.filter(w => !TITLES.has(w))
  return rest.length ? rest.join(' ') : list.join(' ')
}

/**
 * Gives every hymn its `author`, a position in the list returned, or -1 where the source
 * does not say. `isOwn` marks the hymns in a hymnal of the person who received them.
 */
export function findPeople (shown, hymns) {
  const people = []
  const byBare = new Map()
  const find = name => {
    const real = ALIASES[name] || name
    const id = bare(real)
    if (!byBare.has(id)) {
      byBare.set(id, people.length)
      people.push({ name: real, hymns: [], hymnals: [], given: [], to: [] })
    }
    return byBare.get(id)
  }
  // The names of the hymnals come first: they have the titles people are known by.
  shown.forEach((h, hi) => {
    h.owner = h.person ? find(h.person) : -1
    if (h.owner >= 0) people[h.owner].hymnals.push(hi)
  })
  hymns.forEach(x => {
    const owner = shown[x.h].owner
    x.author = x.by ? find(x.by) : owner
    x.isOwn = x.author >= 0 && x.author === owner
  })

  /** Who a dedication names: the same name, or a part of it that only one person has. */
  const named = to => {
    const id = bare(to)
    if (byBare.has(id)) return byBare.get(id)
    const parts = id.split(' ')
    if (parts.length < 2) return -1
    const meant = [...byBare].filter(([name]) => {
      const list = name.split(' ')
      return parts.every(w => list.includes(w))
    })
    return meant.length === 1 ? meant[0][1] : -1
  }
  hymns.forEach(x => { x.toPerson = x.to ? named(x.to) : -1 })
  people.forEach(p => { p.key = personKey(p.name) })
  return people
}
