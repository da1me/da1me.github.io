import test from 'node:test'
import assert from 'node:assert/strict'
import { createSaved, mergeSaved } from '../src/saved.js'

function memory (blocked = false) {
  const data = new Map()
  return {
    data,
    get: key => (data.has(key) ? data.get(key) : null),
    set (key, value) {
      if (blocked) return false
      if (value === null) data.delete(key)
      else data.set(key, value)
      return true
    }
  }
}

function account (data = {}, broken = {}) {
  const log = []
  const answer = name => async (...args) => {
    log.push([name, ...args])
    if (broken[name]) throw new Error('offline')
    return name === 'load' ? data : undefined
  }
  return { log, load: answer('load'), setFavorite: answer('setFavorite'), setNote: answer('setNote'), add: answer('add') }
}

test('works without an account and remembers', async () => {
  const storage = memory()
  const saved = createSaved(storage)
  assert.equal(await saved.toggleFavorite('a'), true)
  await saved.saveNote('a#1', '  olá  ')
  const again = createSaved(storage)
  assert.equal(again.isFavorite('a'), true)
  assert.equal(again.note('a#1'), 'olá')
  assert.equal(again.count(), 2)
  assert.equal(await again.toggleFavorite('a'), false)
  await again.saveNote('a#1', '')
  assert.equal(storage.data.size, 0)
})

test('damaged storage starts empty instead of breaking the page', () => {
  const storage = memory()
  storage.set('aeterni-saved', '{"favorites": 3')
  assert.equal(createSaved(storage).count(), 0)
  storage.set('aeterni-saved', '{"favorites": 3, "notes": null}')
  assert.equal(createSaved(storage).count(), 0)
})

test('when the browser refuses to store, the star goes back', async () => {
  const saved = createSaved(memory(true))
  await assert.rejects(saved.toggleFavorite('a'))
  assert.equal(saved.isFavorite('a'), false)
})

test('merging drops nothing', () => {
  const { merged, added } = mergeSaved(
    { favorites: ['a'], notes: { a: 'uma', b: 'duas' } },
    { favorites: ['a', 'c'], notes: { a: 'uma', b: 'três', d: 'quatro' } }
  )
  assert.deepEqual(merged, { favorites: ['a', 'c'], notes: { a: 'uma', b: 'duas\n\ntrês', d: 'quatro' } })
  assert.deepEqual(added, { favorites: ['c'], notes: { b: 'duas\n\ntrês', d: 'quatro' } })
})

test('signing in moves everything to the account', async () => {
  const storage = memory()
  const saved = createSaved(storage)
  await saved.toggleFavorite('c')
  const remote = account({ favorites: ['a'] })
  assert.equal(await saved.connect(remote), true)
  assert.deepEqual(saved.favorites(), ['a', 'c'])
  assert.equal(storage.data.size, 0)
  await saved.toggleFavorite('a')
  assert.deepEqual(remote.log[remote.log.length - 1], ['setFavorite', 'a', false])
  saved.disconnect()
  assert.equal(saved.count(), 0)
})

test('if the account cannot be reached, what is in the browser stays', async () => {
  for (const broken of [{ load: true }, { add: true }]) {
    const storage = memory()
    const saved = createSaved(storage)
    await saved.toggleFavorite('c')
    await assert.rejects(saved.connect(account({ favorites: ['a'] }, broken)))
    assert.equal(saved.inAccount(), false)
    assert.deepEqual(saved.favorites(), ['c'])
    assert.equal(storage.data.size, 1)
  }
})

test('something saved while the account opens is not lost', async () => {
  const saved = createSaved(memory())
  const remote = account()
  const opening = saved.connect(remote)
  await saved.toggleFavorite('c')
  await opening
  assert.deepEqual(saved.favorites(), ['c'])
  assert.deepEqual(remote.log.find(([name]) => name === 'add')[1].favorites, ['c'])
})
