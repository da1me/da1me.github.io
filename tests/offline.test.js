// Runs sw.js with a pretend browser around it.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

const SITE = 'https://site.test/'
const code = fs.readFileSync('sw.js', 'utf8').replace(/PATIENCE = \d+/, 'PATIENCE = 40')
const bare = href => href.split('?')[0]

function pretendBrowser () {
  const kept = new Map()
  const store = {
    match: async (key, { ignoreSearch } = {}) =>
      kept.get(ignoreSearch ? [...kept.keys()].find(x => bare(x) === bare(key)) : key),
    put: async (key, response) => {
      kept.delete(key)
      kept.set(key, response)
    },
    keys: async () => [...kept.keys()].map(url => ({ url })),
    delete: async key => kept.delete(key)
  }
  const handlers = {}
  const net = { asked: [], answer: () => new Response('') }
  vm.runInNewContext(code, {
    URL,
    Promise,
    setTimeout,
    clearTimeout,
    caches: { open: async () => store },
    fetch: async request => {
      net.asked.push(request.url)
      return net.answer(request)
    },
    self: { registration: { scope: SITE }, addEventListener: (name, f) => { handlers[name] = f } }
  })
  /** What the page gets for `path`, or null when sw.js stays out of it. */
  async function get (path, method = 'GET', isHurried = false) {
    let answer = null
    const work = []
    handlers.fetch({
      request: { url: SITE + path, method },
      respondWith: x => { answer = x },
      waitUntil: x => work.push(x)
    })
    if (!answer) return null
    const text = await (await answer).clone().text()
    if (!isHurried) for (const x of work) await x
    return text
  }
  return { get, net, kept }
}

const offline = () => Promise.reject(new Error('offline'))
const says = text => () => new Response(text)

test('what was read opens without internet, and the network is asked first', async () => {
  const { get, net } = pretendBrowser()
  net.answer = says('old')
  assert.equal(await get(''), 'old')
  net.answer = says('new')
  assert.equal(await get('?v=1'), 'new')
  assert.equal(await get(''), 'new')
  net.answer = offline
  assert.equal(await get(''), 'new')
  assert.equal(await get('index.html'), 'new')
  assert.equal(await get('?q=lua'), 'new')
  await assert.rejects(get('assets/never-seen.svg'), /offline/)
})

test('a slow or failing server does not keep the reader waiting', async () => {
  const { get, net } = pretendBrowser()
  net.answer = says('copy')
  await get('assets/style.css')
  await get('assets/moon.svg')
  net.answer = () => new Promise(resolve => setTimeout(resolve, 200, new Response('late')))
  const started = Date.now()
  const first = get('assets/style.css')
  await new Promise(resolve => setTimeout(resolve, 60))
  assert.equal(await get('assets/moon.svg', 'GET', true), 'copy')
  assert.ok(Date.now() - started < 90, 'the second file waited as well')
  assert.equal(await first, 'copy')
  // The late answer was kept for the next time.
  net.answer = () => new Response('404', { status: 404 })
  assert.equal(await get('assets/style.css'), 'late')
  assert.equal(await get('assets/other.svg'), '404')
})

test('data of a known version is not fetched twice, and replaces the one before', async () => {
  const { get, net, kept } = pretendBrowser()
  net.answer = says('one')
  await get('hinos/site/lua.json?v=1')
  await get('hinos/site/lua.json?v=1')
  assert.equal(net.asked.length, 1)
  net.answer = offline
  assert.equal(await get('hinos/site/lua.json?v=2'), 'one')
  net.answer = says('two')
  assert.equal(await get('hinos/site/lua.json?v=2'), 'two')
  assert.deepEqual([...kept.keys()], [`${SITE}hinos/site/lua.json?v=2`])
})

test('scripts of earlier versions do not pile up', async () => {
  const { get, kept } = pretendBrowser()
  for (let k = 10; k < 40; k++) await get(`scripts/dist/chunk-ABCDEF${k}.js`)
  assert.equal(kept.size, 12)
  assert.ok(kept.has(`${SITE}scripts/dist/chunk-ABCDEF39.js`))
})

test('other files, other projects and other methods are left alone', async () => {
  const { get, net } = pretendBrowser()
  assert.equal(await get('hinos/td.json'), null)
  assert.equal(await get('other-project/index.html'), null)
  assert.equal(await get('', 'POST'), null)
  assert.equal(net.asked.length, 0)
})

test('the page and sw.js use the same store', () => {
  const name = file => /const STORE = '([^']+)'/.exec(fs.readFileSync(file, 'utf8'))[1]
  assert.equal(name('sw.js'), name('src/offline.js'))
})
