import test from 'node:test'
import assert from 'node:assert/strict'
import { placeWords } from '../src/cloud.js'

const measure = (word, size) => ({ width: word.length * size * 0.55, up: size * 0.7, down: size * 0.2, base: size * 0.8 })
const items = Array.from({ length: 80 }, (_, i) => ({ word: 'palavra'.slice(0, 3 + (i % 5)) + i, weight: 80 - i }))

test('cloud words never touch and stay inside, on phones and wide screens', () => {
  for (const [width, max] of [[280, 38], [690, 62], [1240, 96]]) {
    const { words, height } = placeWords(items, width, measure, { min: 14, max })
    assert.ok(words.length > 70, `${words.length} words at ${width}px`)
    words.forEach((a, i) => {
      assert.ok(a.left >= -0.01 && a.left + a.width <= width + 0.01, `${a.word} sticks out at ${width}px`)
      assert.ok(a.top >= -0.01 && a.top + a.height <= height + 1)
      words.slice(i + 1).forEach(b => {
        const apart = a.left + a.width <= b.left || b.left + b.width <= a.left ||
          a.top + a.height <= b.top || b.top + b.height <= a.top
        assert.ok(apart, `${a.word} over ${b.word} at ${width}px`)
      })
    })
  }
})

test('one word, or a very long one, still works', () => {
  assert.equal(placeWords([{ word: 'luz', weight: 3 }], 300, measure).words.length, 1)
  const long = placeWords([{ word: 'a'.repeat(60), weight: 3 }], 300, measure).words[0]
  assert.ok(long.width <= 300)
})
