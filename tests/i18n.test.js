import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { STRINGS, setLang, t, num } from '../src/i18n.js'

const { pt, en } = STRINGS

test('both languages have the same texts', () => {
  assert.deepEqual(Object.keys(en).sort(), Object.keys(pt).sort())
  Object.keys(pt).forEach(key => assert.equal(typeof en[key], typeof pt[key], key))
})

test('the site uses every text, and every text it uses exists', () => {
  const files = dir => fs.readdirSync(dir, { withFileTypes: true })
    .flatMap(f => (f.isDirectory() ? files(path.join(dir, f.name)) : [path.join(dir, f.name)]))
  const code = [...files('src').filter(f => !f.endsWith('i18n.js')), 'index.html']
    .map(f => fs.readFileSync(f, 'utf8')).join('\n')
  const named = new Set([...code.matchAll(/['"`]([a-z]+(?:\.[\w-]+)*)['"`]/gi)].map(m => m[1]))
  // Keys put together in the code: `theme.${name}`, `account.error.${code}`…
  const families = [...code.matchAll(/`([a-z]+(?:\.\w+)*\.)\$\{/gi)].map(m => m[1])
  Object.keys(pt).forEach(key => {
    assert.ok(named.has(key) || families.some(f => key.startsWith(f)), `unused: ${key}`)
  })
  ;[...code.matchAll(/\bt\('([^']+)'/g), ...code.matchAll(/data-t(?:-label)?="([^"]+)"/g)]
    .forEach(([, key]) => assert.ok(key in pt, `missing: ${key}`))
})

test('the programs and archives are the same in both languages', () => {
  const sizes = list => list.map(x => x.entries.length)
  assert.deepEqual(sizes(en['tools.list']), sizes(pt['tools.list']))
  for (const { 'tools.list': list } of [pt, en]) {
    const entries = list.flatMap(x => x.entries)
    entries.forEach(([name, href, note]) => {
      assert.equal(new URL(href).protocol, 'https:', name)
      assert.match(note, /\.$/, name)
    })
    assert.equal(new Set(entries.map(x => x[1])).size, entries.length)
  }
  const sites = list => list.flatMap(x => x.entries.map(([, href]) => new URL(href).host))
  assert.deepEqual(sites(en['tools.list']), sites(pt['tools.list']))
})

test('numbers and plurals follow the language', () => {
  setLang('pt')
  assert.equal(num(2944), '2.944')
  assert.equal(t('count.hymns', 1), '1 hino')
  setLang('en')
  assert.equal(num(2944), '2,944')
  assert.equal(t('count.hymns', 2), '2 hymns')
  assert.throws(() => t('no.such.text'))
  setLang('pt')
})
