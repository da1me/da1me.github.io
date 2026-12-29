import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { best, counted, isHidden, isSettled, LONGEST } from '../src/posts.js'

test('a vote changes the count by what it was before', () => {
  const post = { up: 3, down: 1 }
  assert.deepEqual(counted(post, 0, 1), { up: 4, down: 1, score: 3 })
  assert.deepEqual(counted(post, 1, 0), { up: 2, down: 1, score: 1 })
  assert.deepEqual(counted(post, 1, -1), { up: 2, down: 2, score: 0 })
  assert.deepEqual(counted(post, -1, 1), { up: 4, down: 0, score: 4 })
  assert.deepEqual(counted(post, 1, 1), { up: 3, down: 1, score: 2 })
})

test('the best come first, then the newest', () => {
  const posts = [{ id: 'old', score: 1, at: 1 }, { id: 'low', score: -4, at: 9 }, { id: 'new', score: 1, at: 2 }, { id: 'top', score: 5, at: 0 }]
  assert.deepEqual([...posts].sort(best).map(x => x.id), ['top', 'new', 'old', 'low'])
  assert.deepEqual(posts.filter(isHidden).map(x => x.id), ['low'])
  assert.deepEqual(['open', 'doing', 'done', 'no'].filter(state => isSettled({ state })), ['done', 'no'])
})

test('the page allows as much text as the database does', () => {
  const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8')
  for (const [what, most] of [['name, 0', LONGEST.name], ['text, 1', LONGEST.notes], ['text, 1', LONGEST.asks]]) {
    assert.ok(rules.includes(`${what}, ${most})`), `${what}, ${most}`)
  }
})
