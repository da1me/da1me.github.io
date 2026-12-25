import test from 'node:test'
import assert from 'node:assert/strict'
import { cleanText, tidyTitle, words, fold, tokens, hymnalKey, hash } from '../src/text.js'
import { forms, isStopWord, themeOf, glossOf, THEMES } from '../src/lexicon.js'

test('cleanText repairs what the scrape left behind', () => {
  assert.equal(cleanText('Eu sou &#64257; lho'), 'Eu sou filho')
  assert.equal(cleanText('meu fi lho'), 'meu filho')
  assert.equal(cleanText('<i>Viva</i>  Deus\r\n  nas alturas '), 'Viva Deus\nnas alturas')
  assert.equal(cleanText('p´ra ´l’amor'), "p'ra 'l'amor")
})

test('tidyTitle writes titles the Portuguese way', () => {
  assert.equal(tidyTitle('Meu Divino Pai Do Céu'), 'Meu Divino Pai do Céu')
  assert.equal(tidyTitle('A Minha Mãe É A Santa Virgem'), 'A Minha Mãe É a Santa Virgem')
  assert.equal(tidyTitle('Eu Sou (Cristo É O Daime)'), 'Eu Sou (Cristo É o Daime)')
  assert.equal(tidyTitle('O Sol - A Lua'), 'O Sol - A Lua')
  assert.equal(tidyTitle('B.g.'), 'B.G.')
})

test('words keeps hyphens and apostrophes together and drops numbers', () => {
  assert.deepEqual(words('O Beija-Flor, 2 vezes!'), ['o', 'beija-flor', 'vezes'])
  assert.deepEqual(words("P'ra mim"), ['pra', 'mim'])
})

test('fold and tokens ignore accents, case and punctuation', () => {
  assert.equal(fold('  Mãe, Conceição! '), 'mae conceicao')
  const text = 'Viva a Mãe!'
  const mae = tokens(text)[2]
  assert.equal(mae.word, 'mae')
  assert.equal(text.slice(mae.start, mae.end), 'Mãe')
})

test('hymnalKey never changes: saved favourites depend on it', () => {
  assert.equal(hymnalKey({ title: 'O Cruzeiro', person: 'Mestre Irineu' }), 'o-cruzeiro-mestre-irineu')
  assert.equal(
    hymnalKey({ title: "Estrela D'Água", person: 'Baixinha' }),
    'estrela-d-agua-baixinha'
  )
  assert.equal(
    hymnalKey({ title: 'A Arca de Noé', person: 'Madrinha Tetê (Tereza Gregório)' }),
    'a-arca-de-noe-madrinha-tete-tereza-gregorio'
  )
})

test('hash spreads the days of a year over many hymns', () => {
  const picks = new Set()
  for (let day = 1; day <= 365; day++) picks.add(hash(`2026-${day}`) % 3240)
  assert.ok(picks.size > 335, `only ${picks.size} different hymns`)
})

test('plurals count with their word, but not for linking words', () => {
  assert.deepEqual(forms('flor'), ['flor', 'flors', 'flores'])
  assert.deepEqual(forms('deu'), ['deu'])
  assert.equal(themeOf('flores'), 'nature')
  assert.equal(themeOf('que'), '')
  assert.equal(glossOf('mae'), 'mother')
})

test('no word of a theme is a linking word, and each has a gloss', () => {
  Object.values(THEMES).forEach(list => Object.entries(list).forEach(([word, gloss]) => {
    assert.ok(!isStopWord(word), word)
    assert.ok(gloss, word)
  }))
})
