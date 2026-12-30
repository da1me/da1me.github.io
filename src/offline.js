// Reading without internet. sw.js answers from the copies kept here.
import { store } from './dom.js'
import { fileAddress } from './data.js'

const STORE = 'aeterni-1' // the same name as in sw.js
const WANTED = 'aeterni-offline'

// Off at localhost, where a copy would hide the latest changes. 127.0.0.1 has it.
export const canKeep = 'serviceWorker' in navigator && 'caches' in window &&
  window.location.hostname !== 'localhost'

/** What the home page shows: step is '', 'some', 'saving', 'all' or 'failed'. */
let state = { step: '', percent: 0 }
let watcher = () => {}

const set = next => {
  state = { percent: 0, ...next }
  watcher(state)
}

/** Tell `f` the state now and whenever it changes. Only the latest one hears. */
export function watch (f) {
  watcher = f
  f(state)
}

const filesOf = index =>
  ['search.json', 'search-en.json', 'sky.json', 'skies.json', 'people.json', 'study.json', 'words.json', ...index.hymnals.map(x => `${x.k}.json`)].map(fileAddress)

/** Fetch into the store whatever is not there yet, a few files at a time. */
async function keep (addresses, report = () => {}) {
  const cache = await window.caches.open(STORE)
  const queue = [...addresses]
  let done = 0
  const lane = async () => {
    while (queue.length) {
      const address = queue.shift()
      try {
        if (!(await cache.match(address, { ignoreVary: true }))) await cache.add(address)
      } catch (err) {
        queue.length = 0
        throw err
      }
      done += 1
      report(Math.floor((100 * done) / addresses.length))
    }
  }
  await Promise.all([lane(), lane(), lane(), lane()])
}

let begun = null

/** Start the service worker, and keep the files loaded before it was there. */
function begin () {
  if (!begun) {
    begun = (async () => {
      const { scope } = await navigator.serviceWorker.register('sw.js')
      const used = window.performance.getEntriesByType('resource').map(x => x.name)
      await keep([scope, ...new Set(used.filter(x => x.startsWith(scope)))])
    })()
    begun.catch(() => { begun = null })
  }
  return begun
}

/** Keep every hymn and the search on this device. */
export async function keepAll (index) {
  if (state.step === 'saving') return
  store.set(WANTED, '1')
  set({ step: 'saving' })
  try {
    await begin()
    // Ask the browser not to clear the copy when space runs low.
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {})
    await keep(filesOf(index), percent => { if (state.step === 'saving') set({ step: 'saving', percent }) })
    set({ step: 'all' })
  } catch (err) {
    console.warn('Could not keep the hymns:', err)
    set({ step: 'failed' })
  }
}

/** Remove the hymns again. What is read from now on is still kept. */
export async function dropAll () {
  store.set(WANTED, null)
  const cache = await window.caches.open(STORE)
  const versioned = (await cache.keys()).filter(x => x.url.includes('?v='))
  await Promise.all(versioned.map(x => cache.delete(x, { ignoreVary: true })))
  set({ step: 'some' })
}

/** On every visit: keep the site working offline, and a full copy up to date. */
export async function startOffline (index) {
  if (!canKeep) return
  await begin()
  const cache = await window.caches.open(STORE)
  const kept = new Set((await cache.keys()).map(x => x.url))
  const complete = filesOf(index).every(x => kept.has(new URL(x, document.baseURI).href))
  if (state.step === 'saving') return
  const frugal = navigator.connection && navigator.connection.saveData
  if (complete) set({ step: 'all' })
  else if (store.get(WANTED) && !frugal) await keepAll(index)
  else set({ step: 'some' })
}
