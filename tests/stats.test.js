import test from 'node:test'
import assert from 'node:assert/strict'
import {
  closestPairs, companions, concordance, contrast, logOdds, personKey, rhymeOf, rhymesIn, rhymesWith, verseIndex, versesOf, voicesIn
} from '../src/stats.js'

const rhyme = (a, b) => rhymeOf(a) === rhymeOf(b)

test('words that rhyme when sung rhyme here, and others do not', () => {
  [['jesus', 'luz'], ['coração', 'irmãos'], ['maria', 'alegria'], ['amor', 'flor'], ['terreiro', 'verdadeiro'],
    ['céu', 'véu'], ['conceição', 'perdão'], ['firmeza', 'natureza'], ['flores', 'amores'], ['mim', 'jardim']
  ].forEach(([a, b]) => assert.ok(rhyme(a, b), `${a} – ${b}`));
  [['amor', 'luz'], ['maria', 'história'], ['mar', 'amor'], ['terra', 'guerreira'], ['mãe', 'pai'], ['jesus', 'deus']
  ].forEach(([a, b]) => assert.ok(!rhyme(a, b), `${a} – ${b}`))
})

test('rhymes are looked for at the ends of nearby lines, between different words', () => {
  assert.deepEqual(rhymesIn('Meu Jesus\nMinha flor\nMe dê luz\nMeu amor'), [['jesus', 'luz'], ['amor', 'flor']])
  assert.deepEqual(rhymesIn('Viva a luz\nViva a luz'), [])
})

test('who speaks and who is spoken to', () => {
  assert.deepEqual(voicesIn(['Eu peço a vós']), ['eu', 'vos'])
  assert.deepEqual(voicesIn(['Está nos céus']), [], '"nos" is "in the"')
  assert.deepEqual(voicesIn(['Nós vamos seguir com você']), ['nos', 'voce'])
  assert.deepEqual(voicesIn(['Tu és minha flor']), ['eu', 'tu'])
})

const doc = (...stanzas) => ({ stanzas })

test('a word is shown between what comes before and after it', () => {
  const found = concordance([doc('Peço firmeza a meu Pai\nE FIRMEZA!', 'PEÇO FIRMEZA A MEU PAI')], 'firmeza')
  assert.deepEqual(found.map(x => [x.before, x.word, x.after]), [['Peço ', 'firmeza', ' a meu Pai'], ['E ', 'FIRMEZA', '!']])
})

test('companions are the words found together more than chance explains', () => {
  const docs = [
    ...Array.from({ length: 6 }, () => doc('Firmeza no pensamento')),
    ...Array.from({ length: 30 }, () => doc('Viva o mestre no jardim'))
  ]
  assert.deepEqual(companions(docs, 'firmeza').map(([w, n]) => [w, n]), [['pensamento', 6]])
  assert.deepEqual(companions(docs, 'nada'), [])
})

test('the rhymes of a word are counted by hymn', () => {
  const docs = [doc('Meu Jesus\nMinha luz', 'Bom Jesus\nSanta luz'), doc('Com Jesus\nNa cruz')]
  assert.deepEqual(rhymesWith(docs, 'jesus'), [['cruz', 1], ['luz', 1]])
})

test('a verse is shared when it is long enough, however it is typed', () => {
  assert.deepEqual([...versesOf(['Viva o Mestre\nEu Pisei na Terra Fria,'])], ['eu pisei na terra fria'])
  const index = verseIndex([doc('Eu pisei na terra fria'), doc('EU PISEI NA TERRA FRIA!')], x => x.stanzas)
  assert.equal(index.get('eu pisei na terra fria').length, 2)
})

test('what tells two groups apart goes to the side that has more of it', () => {
  const left = Array.from({ length: 12 }, () => doc('A lua clareia o jardim'))
  const right = Array.from({ length: 12 }, () => doc('A espada defende o jardim'))
  const { a, b } = contrast(left, right)
  assert.deepEqual(a.map(([w]) => w).sort(), ['clareia', 'lua'])
  assert.deepEqual(b.map(([w]) => w).sort(), ['defende', 'espada'])
  assert.ok(logOdds(5, 100, 5, 100, 0.05) === 0)
  assert.ok(logOdds(9, 100, 1, 100, 0.05) > 1)
})

test('the closest hymns share rare words, and a hymn is never close to itself', () => {
  const same = doc('Estrela dalva que brilha serena\nPrateada marinha encantada princesa')
  const near = doc('Estrela dalva que brilha serena\nGuerreiro valente caminho floresta')
  const all = [same, near, ...Array.from({ length: 8 }, (_, i) => doc(`Mestre ensina doutrina firmeza trabalho cura${i}`))]
  const [first, ...rest] = closestPairs([same], [same, near], all)
  assert.equal(first.b, near)
  assert.ok(first.shared.includes('serena'))
  assert.equal(rest.length, 0)
})

test('the address of a person', () => assert.equal(personKey('Padrinho Sebastião'), 'padrinho-sebastiao'))
