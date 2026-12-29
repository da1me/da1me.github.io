import test from 'node:test'
import assert from 'node:assert/strict'
import { createSearch } from '../src/search.js'
import { TOPICS, TOPIC_IDS, findTopic, markTopic, topicsFor } from '../src/topics.js'
import { fold } from '../src/text.js'

const { docs } = createSearch([
  [
    ['1', 'Amigo', 'A coisa melhor do mundo\nÉ possuir um amigo\n\nEu dou viva a Deus'],
    ['2', 'Disciplina', 'Quem ama a Deus\nNão deve falar\ndo seu irmão'],
    ['3', 'Naná', 'Amiga da verdade Naná Nonô\nJesus Cristo é a luz']
  ],
  [
    ['1', 'Amigo', '', [0, 0]],
    ['2', 'Nanã', 'Salve minha Mãe Nanã']
  ]
])
const titles = (id, where) => findTopic(docs, id, where).matches.map(x => x.title)

test('a topic finds its hymns and shows the stanza that speaks of it', () => {
  const { matches, byHymnal } = findTopic(docs, 'amizade')
  assert.deepEqual(matches.map(x => x.title).sort(), ['Amigo', 'Naná'])
  assert.equal(matches.find(x => x.title === 'Amigo').text, 'A coisa melhor do mundo\nÉ possuir um amigo')
  // The repeated hymn is listed once and counted in both hymnals.
  assert.deepEqual(byHymnal, [[0, 2], [1, 1]])
  assert.deepEqual(titles('amizade', { hymnal: 1 }), ['Amigo'])
})

test('an expression may run over the end of a line, and look-alikes do not count', () => {
  assert.deepEqual(titles('conflito'), ['Disciplina'])
  assert.deepEqual(titles('orixas'), ['Nanã'])
})

test('"only God" leaves out hymns that name someone else', () => {
  assert.deepEqual(titles('deus').sort(), ['Amigo', 'Disciplina'])
  assert.deepEqual(titles('so-deus').sort(), ['Amigo', 'Disciplina'])
  const both = createSearch([[['1', 'Os dois', 'Deus no céu\n\nMaria na terra']]]).docs
  assert.equal(findTopic(both, 'deus').matches.length, 1)
  assert.equal(findTopic(both, 'so-deus').matches.length, 0)
})

test('marks keep the text whole', () => {
  const text = 'Não deve falar\ndo seu irmão, que é irmão'
  const pieces = markTopic(text, 'conflito')
  assert.equal(pieces.map(([piece]) => piece).join(''), text)
  assert.deepEqual(pieces.filter(([, on]) => on), [['falar\ndo seu irmão', true]])
  assert.deepEqual(markTopic('Nada aqui', 'conflito'), [['Nada aqui', false]])
})

test('what people type leads to the topic, in both languages', () => {
  assert.deepEqual(topicsFor('Educação'), ['aprender'])
  assert.deepEqual(topicsFor('trauma'), ['dor'])
  assert.deepEqual(topicsFor('conflict'), ['conflito'])
  assert.deepEqual(topicsFor('Deus'), ['deus', 'so-deus'])
  assert.deepEqual(topicsFor('a'), [])
  assert.deepEqual(topicsFor(''), [])
})

test('the lists are written the way they are compared', () => {
  Object.values(TOPICS).flatMap(group => Object.values(group)).forEach(({ yes = '', not = '', asked }) => {
    ;[yes, not].join('\n').split('\n').map(x => x.trim()).filter(Boolean)
      .forEach(x => assert.equal(fold(x.replace(/\*/g, '')), x.replace(/\*/g, '')))
    asked.split(', ').forEach(x => assert.equal(fold(x), x))
  })
  assert.equal(new Set(TOPIC_IDS).size, Object.values(TOPICS).flatMap(Object.keys).length)
})
