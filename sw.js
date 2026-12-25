/* eslint-env serviceworker */
// Lets the site open without internet. Whatever was read stays on the device, and
// src/offline.js can keep all the hymns there. The network is asked first, so
// nobody is left with an old version of the site.
//
// To retire this file, do not delete it: replace it with one that empties
// `caches` and calls `self.registration.unregister()`.

const STORE = 'aeterni-1' // the same name as in src/offline.js
const PATIENCE = 3000 // milliseconds a slow network may take when there is a copy
const MOST_CODE = 12 // scripts of earlier versions are dropped beyond this

const root = new URL(self.registration.scope)

/** Only this site's own files, not other projects at the same address. */
const isOurs = path => /^(index\.html)?$|^(assets|scripts\/dist|hinos\/site)\//.test(path)

/** Scripts named after their content, and data asked for by version, never change. */
const isFixedCode = href => /-[A-Z0-9]{8}\.js$/.test(href)
const isFixed = url =>
  isFixedCode(url.pathname) || (url.pathname.includes('/hinos/site/') && url.searchParams.has('v'))

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'GET' || !url.href.startsWith(root.href)) return
  const path = url.pathname.slice(root.pathname.length)
  if (!isOurs(path)) return
  // It is the same page whatever follows its address.
  const key = path === '' || path === 'index.html' ? root.href : url.href
  event.respondWith(answer(event, key, isFixed(url)))
})

// After the network made someone wait, copies are used at once until it answers again.
let stalled = false

async function answer (event, key, fixed) {
  const store = await caches.open(STORE)
  const exact = await store.match(key, { ignoreVary: true })
  if (exact && fixed) return exact

  const fresh = fetch(event.request).then(response => {
    // Being out of room only means this file will not open offline.
    if (response.ok) event.waitUntil(keep(store, key, response.clone()).catch(() => {}))
    return response
  })
  const kept = exact || await store.match(key, { ignoreVary: true, ignoreSearch: true })
  if (!kept) return fresh

  let timer
  const best = fresh.then(response => (response.ok ? response : kept), () => kept).then(response => {
    clearTimeout(timer)
    stalled = false
    return response
  })
  event.waitUntil(best)
  if (stalled) return kept
  return Promise.race([best, new Promise(resolve => {
    timer = setTimeout(() => {
      stalled = true
      resolve(kept)
    }, PATIENCE)
  })])
}

/** Store a file in place of its earlier versions. */
async function keep (store, key, response) {
  await store.put(key, response)
  const bare = href => href.split('?')[0]
  const all = (await store.keys()).map(request => request.url)
  const old = all.filter(href => href !== key && bare(href) === bare(key))
  const code = all.filter(isFixedCode).slice(0, -MOST_CODE)
  await Promise.all([...old, ...code].map(href => store.delete(href, { ignoreVary: true })))
}
