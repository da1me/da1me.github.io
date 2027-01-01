import test from 'node:test'
import assert from 'node:assert/strict'
import { parseRoute, wholeKey } from '../src/routes.js'
import {
  askLink, compareLink, homeLink, hymnalLink, hymnLink, joinLink, peopleLink, personLink, searchLink, skyLink, studyLink, supportLink, toolsLink, topicLink, wordLink,
  hymnId, personId, readId, wordId
} from '../src/links.js'

test('every link leads back to what it names', () => {
  assert.deepEqual(parseRoute(homeLink()), { name: 'home' })
  assert.deepEqual(parseRoute(homeLink('palavras')), { name: 'home', section: 'palavras' })
  assert.deepEqual(parseRoute(hymnalLink('o-cruzeiro')), { name: 'hymnal', key: 'o-cruzeiro' })
  assert.deepEqual(parseRoute(hymnLink('o-cruzeiro', 28)), { name: 'hymn', key: 'o-cruzeiro', at: '29' })
  for (const q of ['mãe', 'a/b', '100%', 'quem? eu', 'a#b&em=c']) {
    assert.deepEqual(parseRoute(searchLink(q)), { name: 'search', q, key: '' })
    assert.deepEqual(parseRoute(searchLink(q, 'o-cruzeiro')), { name: 'search', q, key: 'o-cruzeiro' })
  }
  assert.deepEqual(parseRoute(searchLink('')), { name: 'search', q: '', key: '' })
  assert.deepEqual(parseRoute(skyLink('verses')), { name: 'home', section: 'constelacao', by: 'verses' })
  assert.deepEqual(parseRoute(homeLink('assuntos')), { name: 'home', section: 'assuntos' })
  assert.deepEqual(parseRoute(topicLink('so-deus')), { name: 'topic', id: 'so-deus', key: '' })
  assert.deepEqual(parseRoute(topicLink('dor', 'o-cruzeiro')), { name: 'topic', id: 'dor', key: 'o-cruzeiro' })
})

test('the pages of the study', () => {
  assert.deepEqual(parseRoute(wordLink('coração')), { name: 'word', word: 'coração' })
  assert.deepEqual(parseRoute(personLink('mestre-irineu')), { name: 'person', id: 'mestre-irineu' })
  assert.equal(parseRoute(peopleLink).name, 'people')
  assert.equal(parseRoute(studyLink).name, 'study')
  assert.equal(parseRoute(`${studyLink}/rimas`).section, 'rimas')
  assert.deepEqual(parseRoute(compareLink('a', 'p.b')), { name: 'compare', a: 'a', b: 'p.b' })
  assert.deepEqual(parseRoute(compareLink()), { name: 'compare', a: '', b: '' })
  assert.equal(parseRoute('#/palavra').name, 'missing')
  assert.equal(parseRoute('#/pessoa').name, 'missing')
})

test('a request keeps what it is about', () => {
  assert.deepEqual(parseRoute(joinLink), { name: 'commons', section: undefined, about: '' })
  assert.equal(parseRoute(`${joinLink}/convite`).section, 'convite')
  for (const about of [hymnId('o-cruzeiro', 0), 'o-cruzeiro', personId('mestre-irineu'), wordId('coração')]) {
    assert.equal(parseRoute(askLink(about)).about, about)
  }
  assert.equal(wordId('Coração'), 'w.coracao')
  assert.equal(parseRoute(`${joinLink}/convite/1`).name, 'missing')
})

test('other addresses', () => {
  assert.equal(parseRoute('').name, 'home')
  assert.equal(parseRoute('#favoritos').name, 'home')
  assert.equal(parseRoute('#/favoritos').name, 'saved')
  assert.equal(parseRoute('#/sobre').name, 'about')
  assert.equal(parseRoute(toolsLink).name, 'tools')
  assert.equal(parseRoute(supportLink).name, 'support')
  assert.equal(parseRoute('#/nada').name, 'missing')
  assert.equal(parseRoute('#/hinario').name, 'missing')
  assert.equal(parseRoute('#/assunto').name, 'missing')
  assert.equal(parseRoute('#/assunto/dor/1').name, 'missing')
  assert.equal(parseRoute('#/hinario/a/1/2').name, 'missing')
  assert.equal(parseRoute('#/busca/%E0%A4%A').name, 'missing')
})

test('the title alone is enough to find a hymnal', () => {
  const hymnals = [
    { k: 'o-cruzeiro-mestre-irineu', t: 'O Cruzeiro' },
    { k: 'o-cruzeirinho-padrinho-alfredo', t: 'O Cruzeirinho' },
    { k: 'nova-era-padrinho-alfredo', t: 'Nova Era' },
    { k: 'nova-alianca-padrinho-paulo-roberto', t: 'Nova Aliança' },
    { k: 'hinario-da-ana-ana', t: 'Folhas da Manhã' }
  ]
  assert.equal(wholeKey(hymnals, 'o-cruzeiro'), 'o-cruzeiro-mestre-irineu')
  assert.equal(wholeKey(hymnals, 'nova-era-padrinho-alfredo'), 'nova-era-padrinho-alfredo')
  assert.equal(wholeKey(hymnals, 'nova'), 'nova')
  assert.equal(wholeKey(hymnals, 'o-cruzeir'), 'o-cruzeir')
  // Renamed since its key was made.
  assert.equal(wholeKey(hymnals, 'folhas-da-manha'), 'hinario-da-ana-ana')
})

test('saved items keep the hymnal and the position', () => {
  assert.equal(hymnId('o-cruzeiro', 28), 'o-cruzeiro#29')
  assert.deepEqual(readId('o-cruzeiro#29'), { key: 'o-cruzeiro', i: 28 })
  assert.deepEqual(readId('o-cruzeiro'), { key: 'o-cruzeiro', i: -1 })
})
