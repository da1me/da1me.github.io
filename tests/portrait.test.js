import test from 'node:test'
import assert from 'node:assert/strict'
import { createSearch, lineMatcher } from '../src/search.js'
import { LEAST, placesOf, portrait, presence } from '../src/portrait.js'
import { atLeast } from '../src/stats.js'
import { spelling } from '../src/text.js'
import { compareBy, CRITERIA, recognise, rhymeNetwork, sameUse } from '../scripts/criteria.js'

const LINES = ['Eu canto na mata', 'Eu canto no mar', 'Eu peço firmeza', 'Eu sigo a jornada', 'Eu vou caminhar']
const hymn = (i, extra = []) => ({ h: 0, i, n: i + 1, title: `Hino ${i}`, stanzas: [[...LINES, ...extra].join('\n')] })

/** Hymns as the search keeps them: with the "sun", there is always a "star". */
function corpus () {
  const hymns = Array.from({ length: 80 }, (_, i) => hymn(i, i < 20 ? ['Vejo o sol', 'Vejo a estrela'] : ['Vejo a noite', 'Vejo o dia']))
  return hymns.map(x => {
    const folded = x.stanzas[0].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split('\n').join(' | ')
    return { ...x, folded, text: x.stanzas.join('\n') }
  })
}

test('the chance of so many hits', () => {
  assert.equal(atLeast(0, 10, 0.5), 1)
  assert.equal(atLeast(3, 10, 0), 0)
  assert.ok(Math.abs(atLeast(10, 10, 0.5) - 1 / 1024) < 1e-9)
  assert.ok(Math.abs(atLeast(1, 10, 0.1) - (1 - 0.9 ** 10)) < 1e-5)
  assert.ok(Math.abs(atLeast(50, 100, 0.5) - 0.5398) < 1e-3)
})

test('a study says what sets the hymns apart, and not what was asked', () => {
  const docs = corpus()
  const { hymns, words } = portrait(docs.slice(0, 20), docs, { skip: ['sol'] })
  assert.equal(hymns, 20)
  assert.deepEqual(words, [['estrela', 20, Infinity]])
  assert.equal(portrait(docs.slice(0, LEAST - 1), docs), null)
})

test('hymns like all the others have nothing of their own', () => {
  const docs = corpus()
  const { words, topics } = portrait(docs.filter((_, i) => i % 4 === 0), docs)
  assert.deepEqual([words, topics], [[], []])
})

test('the place of a line in the hymn', () => {
  const docs = Array.from({ length: 30 }, (_, i) => hymn(i))
  const first = placesOf(docs, line => line.includes(' mata '))
  assert.deepEqual(first, { hymns: 30, shares: [1, 0, 0, 0, 0], isEven: false })
  const all = placesOf(docs, () => true)
  all.shares.forEach(share => assert.ok(Math.abs(share - 0.2) < 1e-9))
  assert.equal(all.isEven, true)
  assert.equal(placesOf(docs, () => false).hymns, 0)
})

test('a tiny hymnal does not outshine a large one', () => {
  const shares = presence([{ n: 3 }, { n: 100 }, { n: 100 }], [[0, 1], [1, 60]])
  assert.ok(shares[1] > shares[0])
  assert.equal(shares[2], 0)
})

test('a line is found by what was asked for', () => {
  const search = createSearch([[['1', 'Sol', 'O sol brilhou\nA lua também\nAs flores do jardim\nMinha flor na terra fria']]])
  const lines = q => [' o sol brilhou ', ' a lua tambem ', ' as flores do jardim ', ' minha flor na terra fria ']
    .filter(lineMatcher(search.find(q)))
  assert.deepEqual(lines('sol'), [' o sol brilhou '])
  assert.deepEqual(lines('o sol, a lua'), [' o sol brilhou ', ' a lua tambem '])
  assert.deepEqual(lines('flor'), [' as flores do jardim ', ' minha flor na terra fria '])
  assert.deepEqual(lines('na terra fria'), [' minha flor na terra fria '])
})

test('words are written as they are sung', () => {
  assert.equal(spelling(['Meu coração', 'O coraçao e o Coração'], 'coracao'), 'coração')
  assert.equal(spelling([], 'mae'), 'mae')
})

/* The criteria of the constellation. */

let seed = 1
const pick = list => list[(seed = (seed * 16807) % 2147483647) % list.length]
const SAYS = [
  ['mata', 'folha', 'raiz', 'flor', 'cipó', 'rama'],
  ['mar', 'onda', 'areia', 'praia', 'peixe', 'barco'],
  ['estrela', 'astro', 'cometa', 'brilho', 'espaço', 'lua'],
  ['casa', 'porta', 'mesa', 'janela', 'telhado', 'chão']
]
/** Four hymnals that share their words, but each with a taste for some. */
const groups = () => SAYS.map(taste => Array.from({ length: 24 }, () => {
  const own = pick([taste, taste, taste, ...SAYS])
  const sung = [Array.from({ length: 6 }, () => `eu ${pick(['vi', 'sou', 'amo'])} ${pick(own)} com ${pick(own)}`).join('\n')]
  const counts = new Map()
  sung[0].split(/\s/).filter(w => w.length > 2).forEach(w => counts.set(w, (counts.get(w) || 0) + 1))
  return { tongue: 'pt', sung, counts, topics: [] }
}))

test('half of a hymnal finds the other by its words, and not by what all have', () => {
  const lists = groups()
  const known = name => recognise(lists, compareBy(name, () => []))
  assert.equal(known('words').halves, 8)
  assert.ok(known('words').share > 90)
  assert.ok(known('sings').share > 90)
  // They have no topics here: luck finds one in seven.
  assert.ok(known('topics').share < 50)
  assert.ok(CRITERIA.includes('verses'))
})

test('verses in common say how many, and which', () => {
  const x = (...lines) => ({ tongue: 'pt', sung: [lines.join('\n')], counts: new Map(), topics: [] })
  const pairs = compareBy('verses')([
    [x('eu venho lá do astral', 'a minha mãe me chamou')],
    [x('eu venho lá do astral', 'o sol que nasce no mar')],
    [x('uma coisa bem diferente')]
  ])
  assert.equal(pairs.length, 1)
  assert.deepEqual([pairs[0].a, pairs[0].b], [0, 1])
  assert.equal(pairs[0].shared()[0], 1)
})

test('words with the same others beside them are used alike', () => {
  const at = { sol: 0, lua: 1, casa: 2 }
  const verses = Array.from({ length: 40 }, () => [['o', 'sol', 'brilha'], ['a', 'lua', 'brilha'], ['minha', 'casa', 'caiu']]).flat()
  const [first] = sameUse(verses, w => at[w], 3)
  assert.deepEqual([first.a, first.b], [0, 1])
})

test('the words that rhyme join in a network of a given size', () => {
  const { nodes, pairs } = rhymeNetwork([['amor', 'flor', 9], ['luz', 'cruz', 4], ['amor', 'dor', 1]], 3)
  assert.deepEqual(nodes, ['amor', 'flor', 'dor'])
  assert.deepEqual(pairs.map(p => [p.a, p.b, p.n]), [[0, 1, 9], [0, 2, 1]])
})
