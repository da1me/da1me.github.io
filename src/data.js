// Loads the files made by scripts/buildCorpus.js, each at most once.
const BASE = 'hinos/site/'
let version = ''
let sizes = {}

export const fileAddress = name => `${BASE}${name}${version && `?v=${version}`}`

async function fetchJson (name, report) {
  const res = await fetch(fileAddress(name))
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`)
  const size = sizes[name]
  if (!size || !res.body) return res.json()

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let text = ''
  let received = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    received += value.length
    text += decoder.decode(value, { stream: true })
    report(Math.min(Math.round((100 * received) / size), 99))
  }
  return JSON.parse(text + decoder.decode())
}

const loaded = new Map()

/** `watch` hears the percentage of the large files, even if they started earlier. */
function once (name, watch) {
  let entry = loaded.get(name)
  if (!entry) {
    const watchers = []
    entry = { watchers, request: fetchJson(name, percent => watchers.forEach(f => f(percent))) }
    // Forget failures, so trying again really tries again.
    entry.request.then(() => { entry.watchers = null }, () => loaded.delete(name))
    loaded.set(name, entry)
  }
  if (watch && entry.watchers) entry.watchers.push(watch)
  return entry.request
}

export async function loadIndex () {
  const index = await once('index.json')
  version = index.version
  sizes = index.sizes
  return index
}

export const loadHymnal = key => once(`${key}.json`)
export const loadSearch = watch => once('search.json', watch)
export const loadEnglishSearch = watch => once('search-en.json', watch)
export const loadSky = () => once('sky.json')
export const loadSkies = () => once('skies.json')
export const loadPeople = () => once('people.json')
export const loadStudy = () => once('study.json')
export const loadWords = () => once('words.json')
