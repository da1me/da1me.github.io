// The update of the hymns. The verses here are invented.
import test from 'node:test'
import assert from 'node:assert/strict'
import { placeHymns, readLivro, changes } from '../scripts/livro.js'
import { freshen, regroup } from '../scripts/freshen.js'
import { scoreLanguages, splitLanguages } from '../scripts/analysis.js'

const titles = ({ hymns }) => hymns.map(x => (x.gone ? `(${x.t})` : x.t))

test('hymns keep their positions when others come, go or move', () => {
  const before = [{ n: '1', t: 'Rio' }, { n: '2', t: 'Mata' }, { n: '3', t: 'Vento' }]
  const first = placeHymns(before, [{ id: '7', n: '1', t: 'Rio' }, { id: '8', n: '2', t: 'MATA' }, { id: '9', n: '3', t: 'Vento' }])
  assert.deepEqual(titles(first), ['Rio', 'MATA', 'Vento'])
  assert.equal(first.order, undefined)

  // From then on the number at Nossa Irmandade tells which hymn it is, even renamed.
  const next = placeHymns(first.hymns, [{ id: '9', n: '1', t: 'Ventania' }, { id: '5', n: '2', t: 'Chuva' }, { id: '7', n: '3', t: 'Rio' }])
  assert.deepEqual(titles(next), ['Rio', '(MATA)', 'Ventania', 'Chuva'])
  assert.deepEqual(next.order, [2, 3, 0])

  // One that comes back finds its place again.
  const last = placeHymns(next.hymns, [{ id: '8', n: '1', t: 'Mata' }])
  assert.deepEqual(titles(last), ['(Rio)', 'Mata', '(Ventania)', '(Chuva)'])
  assert.deepEqual(last.order, [1])
})

test('a corrected title or a number without a title still match the first time', () => {
  const before = [{ n: '1', t: 'Flor em Botoa' }, { n: '2', t: '' }]
  assert.deepEqual(titles(placeHymns(before, [{ id: '1', n: '1', t: 'Flor em Botão' }, { id: '', n: '2', t: '' }])), ['Flor em Botão', ''])
})

const line = (t, r, more) => ({ t, ...(r && { r }), ...more })
const file = {
  a: { 1: { t: 'Ana' }, 2: { t: 'Rui' } },
  h: { 1: { t: 'Folhas', hnid: '44', sids: [{ '#': '1', sid: 0 }] }, 2: { t: 'Outro', hnid: '45', sids: [{ '#': '1', sid: 1 }] } },
  s: [{
    t: 'Rio',
    nid: '7',
    aid: 2,
    of: 'Para Bia & Leo',
    n: 'valsa',
    audio: '1',
    w: [{ l: [line('a', '1'), line('b', '1', { s: true }), line('c', '2'), line('d', '2'), line('e', '2', { p: true })] }, { l: [line('f'), line('g', undefined, { p: true })] }]
  }, { t: 'Mar', nid: '8', aid: 1, w: [{ l: [line('h')] }] }]
}
const site = [
  { key: 'folhas-ana', person: 'Madrinha Ana', source: 'https://nossairmandade.com/hinario/44/Folhas', hymns: [{ n: '1', t: 'Rio' }] },
  { key: 'longe-ana', person: 'Ana', source: 'https://nossairmandade.com/hinario/99/Longe', hymns: [] }
]

test('the file is read with its bars, and what is missing is told', () => {
  const { hymnals, absent } = readLivro(file, site)
  assert.deepEqual(hymnals['folhas-ana'].hymns, [{
    id: '7',
    n: '1',
    t: 'Rio',
    by: 'Rui',
    to: 'Bia e Leo',
    form: 'valsa',
    audio: 1,
    w: [['a\nb\nc\nd', '11s22'], ['e', 'p2'], ['f', ''], ['g', '']]
  }])
  assert.deepEqual(absent, ['longe-ana'])
})

test('a hymnal of the 2024 copy that is not in the file stays as it was', () => {
  const kept = { 'longe-ana': { t: 'Longe', hymns: [{ id: '3', n: '1', t: 'Mar' }] } }
  assert.deepEqual(readLivro(file, site, kept).hymnals['longe-ana'], kept['longe-ana'])
})

test('the other hymnals of the file come in, with a key that stays when the name changes', () => {
  const first = readLivro(file, site).hymnals
  assert.deepEqual(first['outro-ana'], { t: 'Outro', p: 'Ana', id: '45', hymns: [{ id: '8', n: '1', t: 'Mar', w: [['h', '']] }] })

  const renamed = { ...file, h: { 1: file.h[1], 2: { ...file.h[2], t: 'Novo' } } }
  const next = readLivro(renamed, site, first).hymnals
  assert.deepEqual(Object.keys(next), Object.keys(first))
  assert.equal(next['outro-ana'].t, 'Novo')
})

test('one that came from the file and left it goes away, but its places are kept', () => {
  const first = readLivro(file, site).hymnals
  const without = { ...file, h: { 1: file.h[1] } }
  assert.deepEqual(readLivro(without, site, first).hymnals['outro-ana'].hymns, [{ id: '8', n: '1', t: 'Mar', gone: 1 }])
  assert.equal(readLivro(file, site, readLivro(without, site, first).hymnals).hymnals['outro-ana'].hymns[0].gone, undefined)
})

test('a hymnal is under whoever received most of it, and a collection under nobody', () => {
  const song = (aid, hids = [1]) => ({ t: 'x', aid, hids })
  const under = songs => {
    const one = { a: { 1: { t: 'Ana' }, 2: { t: 'Rui' } }, s: songs, h: { 1: { t: 'Um', hnid: '9', sids: songs.map((_, sid) => ({ '#': '1', sid })) } } }
    return Object.values(readLivro(one, []).hymnals)[0].p
  }
  assert.equal(under([song(1), song(1), song(2)]), 'Ana')
  assert.equal(under([song(1), song(2)]), '')
  // Taken from other hymnals: most is not enough.
  assert.equal(under([song(1, [1, 2]), song(1, [1, 2]), song(2, [1, 2])]), '')
})

test('changes names what the update did to each hymn', () => {
  const book = hymns => ({ k: { t: 'Folhas', hymns } })
  assert.deepEqual(changes(
    book([{ n: '1', t: 'Rio', w: [['a', '']] }, { n: '2', t: 'Mar', w: [['b', '']] }]),
    book([{ n: '1', t: 'Rio' }, { n: '2', t: 'Mar', gone: 1 }, { n: '2', t: 'Sol' }])
  ), ['k 1, Rio: lost its text', 'k 2, Mar: no longer there', 'k 2, Sol: new'])
})

/* The new text beside the translation of the 2024 copy. */

const PT = ['Eu caminho pela mata\nCom a luz do meu irmão', 'A folha verde me conta\nO segredo deste chão', 'Quem escuta o passarinho\nAprende a sua lição']
const EN = ['I walk through the forest\nWith the light of my brother', 'The green leaf is telling me\nThe secret of this ground', 'Who listens to the little bird\nWill learn from what it sings']
function hymn (old, now) {
  const stanzas = old.map(text => ({ text, lang: EN.includes(text) ? 'en' : 'pt' }))
  const fresh = now.map(text => ({ text, bars: '', lang: 'pt' }))
  // Enough of each language to learn from.
  scoreLanguages([...stanzas, ...fresh, ...PT.map(text => ({ text, lang: 'pt' })), ...EN.map(text => ({ text, lang: 'en' }))])
  const { pt, en } = splitLanguages(stanzas)
  return freshen({ stanzas, pt: pt.map(s => s.text), en: en.map(s => s.text) }, { id: '1', n: '1', t: 'Mata', stanzas: fresh })
}

test('the translation is kept, and joined where the new text joins stanzas', () => {
  const { pt, en, enFirst } = hymn([...PT, ...EN], [`${PT[0]}\n${PT[1]}`, PT[2]])
  assert.deepEqual(pt, [`${PT[0]}\n${PT[1]}`, PT[2]])
  assert.deepEqual(en, [`${EN[0]}\n${EN[1]}`, EN[2]])
  assert.equal(enFirst, undefined)
})

test('a hymn received in English keeps its Portuguese beside it', () => {
  const { pt, en, enFirst } = hymn([...EN, ...PT], EN)
  assert.deepEqual([pt, en, enFirst], [PT, EN, true])
})

test('a hymn sung in two languages is one text, in its order', () => {
  const { pt, en, mix } = hymn([], [PT[0], EN[0], PT[1]])
  assert.deepEqual([pt, en, mix], [[PT[0], EN[0], PT[1]], [], 'pep'])
})

test('verses the source has dropped are not taken for a translation', () => {
  const { pt, en } = hymn(PT, PT.slice(0, 2))
  assert.deepEqual([pt, en], [PT.slice(0, 2), []])
})

test('a hymn that left shows no text', () => {
  const { pt, en, gone } = freshen(undefined, { id: '1', n: '1', t: 'Mata', gone: 1, stanzas: [] })
  assert.deepEqual([pt, en, gone], [[], [], true])
})

test('regroup gives up when the stanzas do not line up', () => {
  assert.deepEqual(regroup(['a b', 'c'], ['a b c'], ['x', 'y']), ['x\ny'])
  assert.equal(regroup(['a b', 'c'], ['a', 'b c'], ['x', 'y']), null)
  assert.equal(regroup(['a', 'b'], ['a b'], ['x']), null)
})
