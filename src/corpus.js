// The whole corpus in the browser: the searches over the hymns, and every hymn with who
// received it. Loaded only when a page needs it.
import { loadSearch, loadEnglishSearch, loadPeople } from './data.js'
import { createSearch } from './search.js'

const engines = {}

/** Each language is loaded and indexed once; after that, searching is instant. */
function engine (lang, load, watch) {
  const request = load(watch)
  if (!engines[lang]) {
    engines[lang] = request.then(data => createSearch(data, { titles: lang === 'pt' }))
    engines[lang].catch(() => { delete engines[lang] })
  }
  return engines[lang]
}

/** The search over every hymn as it was received. */
export const hymnSearch = watch => engine('pt', loadSearch, watch)

/** The search over the translations into English. */
export const translationSearch = () => engine('en', loadEnglishSearch)

let ready = null

/**
 * All the hymns (`docs`), those that count, each one once (`main`), the search over them
 * (`find`), and who received them: `authorOf` a hymn is a position in `people`, or -1.
 * `mainOf` takes the hymns found by a search to those of `main`, wherever they were found.
 */
export function openCorpus (watch) {
  if (!ready) {
    ready = Promise.all([hymnSearch(watch), loadPeople()]).then(([{ docs, find }, { people, by }]) => {
      const authorOf = ({ h, i }) => (Array.isArray(by[h]) ? by[h][i] : by[h])
      const main = docs.filter(doc => !doc.sameAs && doc.stanzas.length)
      const at = new Map(docs.map(doc => [`${doc.h}.${doc.i}`, doc]))
      const mainOf = matches => [...new Set(matches.map(({ h, i }) => {
        const doc = at.get(`${h}.${i}`)
        return doc.sameAs ? at.get(doc.sameAs.join('.')) : doc
      }))].filter(doc => doc.stanzas.length)
      return { docs, main, mainOf, find, people, authorOf, ofPerson: at => main.filter(doc => authorOf(doc) === at) }
    })
    ready.catch(() => { ready = null })
  }
  return ready
}
