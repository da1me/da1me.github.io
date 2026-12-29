// The whole corpus in the browser, for the pages that study it: every hymn with who
// received it. Loaded only when one of those pages opens.
import { loadPeople } from './data.js'
import { hymnSearch } from './views/search.js'

let ready = null

/**
 * All the hymns (`docs`), those that count, each one once (`main`), the search over them
 * (`find`), and who received them: `authorOf` a hymn is a position in `people`, or -1.
 */
export function openCorpus (watch) {
  if (!ready) {
    ready = Promise.all([hymnSearch(watch), loadPeople()]).then(([{ docs, find }, { people, by }]) => {
      const authorOf = ({ h, i }) => (Array.isArray(by[h]) ? by[h][i] : by[h])
      const main = docs.filter(doc => !doc.sameAs && doc.stanzas.length)
      return { docs, main, find, people, authorOf, ofPerson: at => main.filter(doc => authorOf(doc) === at) }
    })
    ready.catch(() => { ready = null })
  }
  return ready
}
