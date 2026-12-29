import test from 'node:test'
import assert from 'node:assert/strict'
import { groupLines, mostBars, lvrStanzas } from '../src/bars.js'
import { toLvr } from '../src/lvr.js'

/** Bars as brackets, to read the groups at a glance. */
const draw = parts => parts.map(x => (typeof x === 'number' ? x : `${x.joined ? '<' : '['}${draw(x.parts)}]`)).join(' ')
const shape = (list, at = 0) => draw(groupLines(list, at))

test('lines are grouped by their bars', () => {
  assert.equal(shape(['1100']), '[0 1] 2 3')
  assert.equal(shape(['11s11']), '[0 1] [2 3]')
  assert.equal(shape(['1122']), '[0 1 [2 3]]')
  // The inner bar stops at an "s", and the outer one goes on.
  assert.equal(shape(['22s22']), '[[0 1] [2 3]]')
  assert.equal(shape(['1s22']), '[0] [[1 2]]')
  assert.equal(shape(['0110']), '0 [1 2] 3')
})

test('a bar can go on into the next stanza', () => {
  assert.equal(shape(['11', 'p11'], 1), '<0 1]')
  assert.equal(shape(['22s', 'p22'], 1), '<[0 1]]')
  assert.equal(shape(['11', 'p22'], 1), '<[0 1]]')
})

test('each bar knows how far from the text it stands', () => {
  const [outer] = groupLines(['1123'], 0)
  assert.equal(outer.deep, 3)
  assert.equal(outer.parts[2].deep, 2)
  assert.equal(mostBars(['', '1123', '0']), 3)
  assert.equal(mostBars(['', '']), 0)
})

test('a .lvr file has the marks on each line and one stanza for each bar', () => {
  assert.deepEqual(lvrStanzas(['a\nb', 'c', 'd'], ['11s', 'p2', '']), [
    { l: [{ t: 'a', r: '1' }, { t: 'b', r: '1', s: true }, { t: 'c', r: '2', p: true }] },
    { l: [{ t: 'd' }] }
  ])
})

test('a hymnal becomes a .lvr file with the original texts, in order', () => {
  const file = toLvr({ t: 'Folhas', p: 'Ana' }, {
    source: 'https://nossairmandade.com/hinario/44/Folhas',
    order: [2, 0, 3, 4, 5],
    hymns: [
      { n: '2', t: 'Luz da Mata', pt: ['a'], en: ['x'], id: '7', by: 'Rui', to: 'Bia', form: 'valsa' },
      { n: '9', t: 'Saiu', pt: [], gone: true },
      { n: '1', t: 'My Leaf', pt: ['b'], en: ['y'], enFirst: true },
      { n: '3', t: 'Sem Letra', pt: [] },
      { n: '3', t: 'Nas Duas', pt: ['c'], en: ['z'], enFirst: true, both: true },
      { n: '4', t: '', pt: [] }
    ]
  })
  assert.deepEqual(file, {
    hinario: { title: 'Folhas', recebidopor: 'Ana', noss_id: '44' },
    songs: [
      { hnumero: '1', title: 'My Leaf', recebidopor: 'Ana', words: [{ l: [{ t: 'y' }] }] },
      { hnumero: '2', title: 'Luz Da Mata', recebidopor: 'Rui', ofereceupara: 'Bia', notation: 'valsa', words: [{ l: [{ t: 'a' }] }], noss_id: '7' },
      { hnumero: '3', title: 'Sem Letra', recebidopor: 'Ana', words: [], wm: 1 },
      { hnumero: '3', title: 'Nas Duas', recebidopor: 'Ana', words: [{ l: [{ t: 'z' }] }, { l: [{ t: 'c' }] }] },
      { hnumero: '4', title: '', recebidopor: 'Ana', words: [], missing: 1 }
    ]
  })
})
