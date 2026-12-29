import test from 'node:test'
import assert from 'node:assert/strict'
import { findPeople, createSearch, findHymnals, findHymns, highlight, numberQuery } from '../src/search.js'

const search = createSearch([
  [
    ['1', 'Pisei na Terra Fria', 'Pisei na terra fria,\nNela eu senti calor.\n\nEla é quem me dá o pão'],
    ['2', 'A Flor', 'A flor do jardim\n\nEu vi as flores da minha mãe'],
    ['3', 'Deu Certo', 'Meu Deus me deu firmeza']
  ],
  [
    ['1', 'Pisei', '', [0, 0]],
    ['2', 'Juramidam', 'Juramidam é o chefe da missão'],
    ['3', 'O Sol', 'O sol, a lua e a terra']
  ]
])
const titles = result => result.matches.map(x => x.title)

test('finds without accents, and plurals with their word', () => {
  assert.deepEqual(titles(search.find('MAE')), ['A Flor'])
  assert.deepEqual(titles(search.find('flor')), ['A Flor'])
  assert.equal(search.count('flor'), 1)
})

test('linking words match only themselves', () => {
  assert.deepEqual(titles(search.find('deu')), ['Deu Certo'])
})

test('translation results display the original title but only match translated words', () => {
  const translations = createSearch([[
    ['1', 'A Lua', ''],
    ['2', 'A Lua', 'The moon']
  ]], { titles: false })
  assert.deepEqual(translations.find('lua').matches, [])
  assert.deepEqual(titles(translations.find('moon')), ['A Lua'])
})

test('a misremembered line still finds its hymn first', () => {
  const result = search.find('eu pisei na terra fria e senti calor')
  assert.equal(result.matches[0].title, 'Pisei na Terra Fria')
})

test('an exact line comes before hymns with the same words apart', () => {
  assert.equal(titles(search.find('terra fria'))[0], 'Pisei na Terra Fria')
  assert.equal(search.find('terra fria').matches[0].exact, true)
})

test('a small typing mistake is corrected, and said so', () => {
  const result = search.find('juramidan')
  assert.equal(result.corrected, 'juramidam')
  assert.deepEqual(titles(result), ['Juramidam'])
})

test('two swapped letters are one mistake', () => {
  assert.equal(search.find('claor').corrected, 'calor')
  assert.equal(search.find('jadrim').corrected, 'jardim')
  assert.equal(search.find('clxor').corrected, '')
})

test('among words equally near, the same first letter comes before the commonest', () => {
  const { find } = createSearch([[
    ['1', 'Assim Seja', 'Assim seja'],
    ['2', 'Seja', 'Que assim seja'],
    ['3', 'Beija-flor', 'Beija-flor voou']
  ]])
  const result = find('beja flor')
  assert.equal(result.corrected, 'beija flor')
  assert.deepEqual(titles(result), ['Beija-flor'])
})

test('a hymn in two hymnals is listed once and counted in both', () => {
  const result = search.find('calor')
  assert.equal(result.matches.length, 1)
  assert.deepEqual(result.byHymnal, [[0, 1], [1, 1]])
  assert.deepEqual(titles(search.find('calor', { hymnal: 1 })), ['Pisei'])
})

test('when no hymn has every word, the closest are suggested', () => {
  const result = search.find('pisei na terra quente e senti frio')
  assert.deepEqual(result.matches, [])
  assert.equal(result.maybe[0].title, 'Pisei na Terra Fria')
})

test('among those, a remembered piece counts more than the same words apart', () => {
  const { find } = createSearch([[
    ['1', 'Espalhadas', 'A lua no jardim\nE a flor do sol'],
    ['2', 'Juntas', 'Sol, lua, flor\nMinha rainha'],
    ['3', 'Outra', 'A terra']
  ]])
  const result = find('sol lua flor terra')
  assert.deepEqual(result.matches, [])
  assert.equal(result.maybe[0].title, 'Juntas')
})

test('nothing typed, nothing found', () => {
  assert.deepEqual(search.find(' ?! ').matches, [])
})

test('hymnal and number', () => {
  assert.deepEqual(numberQuery('Cruzeiro 029'), { words: 'cruzeiro', number: '29' })
  assert.equal(numberQuery('29'), null)
  assert.equal(numberQuery('lua branca'), null)
  const hymnals = [{ t: 'O Cruzeiro', p: 'Mestre Irineu' }, { t: 'O Cruzeirinho', p: 'Padrinho Alfredo' }]
  assert.deepEqual(findHymnals(hymnals, 'irineu cruz'), [0])
  assert.deepEqual(findHymnals(hymnals, 'cruzei'), [0, 1])
})

test('the hymn list filters by printed number, title and translation without renumbering', () => {
  const hymns = [
    { n: '1', t: 'Mãe da Lua', pt: ['a'] },
    { n: '10', t: 'Mãe da Terra', pt: ['b'], en: ['B'] },
    { n: '1', t: 'Luar', pt: ['c'], en: ['C'] },
    { n: '2', t: 'Lua', pt: [], en: ['D'] }
  ]
  assert.deepEqual(findHymns(hymns, '01'), [0, 2])
  assert.deepEqual(findHymns(hymns, 'mae 1'), [0])
  assert.deepEqual(findHymns(hymns, 'lua'), [0, 2, 3])
  assert.deepEqual(findHymns(hymns, '', true), [1, 2])
  assert.deepEqual(findHymns(hymns, 'lua', true), [2])
  assert.deepEqual(findHymns(hymns, 'mae 1', true), [])
})

test('highlight marks the line, or else its telling words', () => {
  const marked = (text, query) => highlight(text, search.find(query)).filter(([, on]) => on).map(([piece]) => piece)
  assert.deepEqual(marked('Pisei na terra fria,', 'terra fria'), ['terra fria'])
  assert.deepEqual(marked('Eu vi as flores da minha mãe', 'mae flor'), ['flores', 'mãe'])
  assert.deepEqual(marked('Nela eu senti calor', 'eu senti o calor'), ['senti', 'calor'])
  const text = 'O sol, a lua e a terra'
  assert.equal(highlight(text, search.find('lua')).map(([piece]) => piece).join(''), text)
})

test('between quotes, only the words together and in that order', () => {
  const [loose, exact] = ['pisei terra', '"pisei na terra"'].map(q => search.find(q).matches.length)
  assert.ok(exact > 0 && exact <= loose)
  assert.equal(search.find('"terra na pisei"').matches.length, 0)
})

test('people are found by any part of their name', () => {
  const people = [{ t: 'Padrinho Sebastião', n: 3 }, { t: 'Mestre Irineu', n: 2 }]
  assert.deepEqual(findPeople(people, 'sebastiao').map(p => p.t), ['Padrinho Sebastião'])
  assert.deepEqual(findPeople(people, 'ninguém'), [])
})
