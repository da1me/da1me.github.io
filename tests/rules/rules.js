// Tries firestore.rules on a database that runs on this computer: `npm run test:rules`.
// It needs Java and the Firebase CLI, so it is not part of `npm test`.
import test, { before, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { initializeApp } from 'firebase/app'
import {
  getFirestore, connectFirestoreEmulator, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection, query, where, limit,
  writeBatch, serverTimestamp, setLogLevel
} from 'firebase/firestore/lite'
import { openCommons } from '../../src/commons.js'

const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST || '').split(':')
if (!host) throw new Error('run this with `npm run test:rules`')
const project = 'demo-entre-folhas'
setLogLevel('silent')

/** The database as someone sees it. */
function as (uid, verified = true) {
  const db = getFirestore(initializeApp({ projectId: project, apiKey: 'x' }, `${uid}-${verified}-${Math.random()}`))
  connectFirestoreEmulator(db, host, Number(port), uid ? { mockUserToken: { sub: uid, email_verified: verified } } : {})
  return db
}
const refused = promise => assert.rejects(promise, err => /permission-denied|PERMISSION_DENIED/i.test(`${err.code} ${err.message}`))
const url = path => `http://${host}:${port}/emulator/v1/projects/${project}/databases/(default)/documents${path}`
/** Write as the Firebase console does, above the rules. */
const byHand = (path, fields) => fetch(
  `http://${host}:${port}/v1/projects/${project}/databases/(default)/documents/${path}`,
  { method: 'PATCH', headers: { Authorization: 'Bearer owner' }, body: JSON.stringify({ fields }) }
).then(answer => assert.ok(answer.ok))
/** As if this person had last published long ago. */
const later = uid => byHand(`writers/${uid}`, { last: { timestampValue: '2020-01-01T00:00:00Z' } })

const ana = as('ana')
const bia = as('bia')
const caio = as('caio')
const nobody = as('')
const unconfirmed = as('dora', false)
const [A, B, C] = [ana, bia, caio].map(openCommons)
const note = { about: 'o-cruzeiro-mestre-irineu#29', text: 'Uma nota', name: 'Ana', lang: 'pt' }
const ask = { about: '', text: 'Um estudo das rimas', name: '', lang: 'pt' }

before(() => fetch(url(''), { method: 'DELETE' }))
beforeEach(() => fetch(url(''), { method: 'DELETE' }))

test('private notes and favourites stay private', async () => {
  await setDoc(doc(ana, 'users', 'ana'), { notes: { a: 'só minha' } })
  assert.equal((await getDoc(doc(ana, 'users', 'ana'))).data().notes.a, 'só minha')
  await refused(getDoc(doc(bia, 'users', 'ana')))
  await refused(getDoc(doc(nobody, 'users', 'ana')))
  await refused(setDoc(doc(bia, 'users', 'ana'), { notes: {} }))
})

test('a shared note and a request can be read by anyone, even without an account', async () => {
  await A.share('ana', note)
  await later('ana')
  await A.ask('ana', ask)
  const [found] = await openCommons(nobody).notesOn(note.about)
  assert.equal(found.text, note.text)
  assert.equal((await openCommons(nobody).latestNotes(10)).length, 1)
  assert.equal((await openCommons(nobody).asks())[0].state, 'open')
  await refused(getDocs(collection(nobody, 'notes')))
  await refused(getDocs(query(collection(nobody, 'notes'), limit(5000))))
})

test('publishing asks for a confirmed account, in one\'s own name', async () => {
  await refused(openCommons(nobody).share('ana', note))
  await refused(openCommons(unconfirmed).share('dora', note))
  await refused(openCommons(unconfirmed).ask('dora', ask))
  await refused(B.share('ana', note))
})

test('texts, names and places have limits', async () => {
  for (const wrong of [
    { text: '' }, { text: 'x'.repeat(5001) }, { name: 'x'.repeat(41) }, { about: '' }, { about: '../users/ana' },
    { about: 'A B' }, { lang: 'fr' }, { text: 3 }
  ]) await refused(A.share('ana', { ...note, ...wrong }))
  await refused(A.ask('ana', { ...ask, text: 'x'.repeat(1501) }))
  await A.share('ana', { ...note, about: 'p.mestre-irineu' })
})

test('nothing starts with votes, an answer, an old date or something extra', async () => {
  const put = (kind, extra) => {
    const batch = writeBatch(ana)
    const first = kind === 'asks' ? { ...ask, state: 'open' } : note
    const ref = doc(collection(ana, kind))
    batch.set(ref, { ...first, at: serverTimestamp(), up: 0, down: 0, score: 0, ...extra })
    batch.set(doc(ana, 'authors', ref.id), { uid: 'ana', of: kind })
    batch.set(doc(ana, 'writers', 'ana'), { last: serverTimestamp() })
    return batch.commit()
  }
  await refused(put('notes', { up: 9, score: 9 }))
  await refused(put('notes', { at: new Date(2020, 1, 1) }))
  await refused(put('notes', { html: '<script>' }))
  await refused(put('notes', { uid: 'ana' }))
  await refused(put('asks', { state: 'done' }))
  await refused(put('asks', { reply: 'sim' }))
  await put('asks', {})
})

test('publishing twice in a row has to wait, and the clock cannot be skipped', async () => {
  await A.share('ana', note)
  await refused(A.ask('ana', ask))
  await refused(setDoc(doc(collection(ana, 'notes')), { ...note, at: serverTimestamp(), up: 0, down: 0, score: 0 }))
  await refused(setDoc(doc(ana, 'writers', 'ana'), { last: new Date(2020, 1, 1) }))
  await refused(deleteDoc(doc(ana, 'writers', 'ana')))
  await later('ana')
  await A.ask('ana', ask)
})

test('only its author edits a note, and only its text and name', async () => {
  const { id } = await A.share('ana', note)
  await A.edit(id, { text: 'Outra', name: 'A.' })
  assert.equal((await A.notesOn(note.about))[0].text, 'Outra')
  await refused(B.edit(id, { text: 'De outra pessoa', name: '' }))
  await refused(A.edit(id, { text: '', name: '' }))
  await refused(updateDoc(doc(ana, 'notes', id), { up: 50, score: 50 }))
  await refused(updateDoc(doc(ana, 'notes', id), { about: 'nova-era', edited: serverTimestamp() }))
})

test('a vote counts once per person, and can change or be taken back', async () => {
  const post = await A.share('ana', note)
  const counts = async () => { const [x] = await A.notesOn(note.about); return [x.up, x.down, x.score] }
  await B.vote('bia', post, 1)
  await B.vote('bia', post, 1)
  assert.deepEqual(await counts(), [1, 0, 1])
  await C.vote('caio', post, -1)
  assert.deepEqual(await counts(), [1, 1, 0])
  await B.vote('bia', post, -1)
  assert.deepEqual(await counts(), [0, 2, -2])
  await C.vote('caio', post, 0)
  assert.deepEqual(await counts(), [0, 1, -1])
  assert.deepEqual(await B.votesOf('bia'), { [post.id]: -1 })
  assert.deepEqual(await C.votesOf('caio'), {})
})

test('votes work on requests too', async () => {
  const post = await A.ask('ana', ask)
  assert.deepEqual(await B.vote('bia', post, 1), { up: 1, down: 0, score: 1 })
})

test('votes at the same time are all counted', async () => {
  const post = await A.share('ana', note)
  await Promise.all(['v1', 'v2', 'v3', 'v4', 'v5'].map(uid => openCommons(as(uid)).vote(uid, post, 1)))
  assert.equal((await A.notesOn(note.about))[0].up, 5)
})

test('nobody votes for themselves, unconfirmed, or without an account', async () => {
  const post = await A.share('ana', note)
  await refused(A.vote('ana', post, 1))
  await refused(openCommons(unconfirmed).vote('dora', post, 1))
  await refused(openCommons(nobody).vote('ana', post, 1))
})

test('a count cannot change without its vote, nor a vote without its count', async () => {
  const post = await A.share('ana', note)
  const ref = doc(bia, 'notes', post.id)
  const ballot = doc(bia, 'votes', `bia_${post.id}`)
  const vote = { uid: 'bia', of: 'notes', on: post.id, v: 1 }
  await refused(updateDoc(ref, { up: 1, score: 1 }))
  await refused(setDoc(ballot, vote))
  const both = (data, count, at = ballot) => {
    const batch = writeBatch(bia)
    batch.set(at, data)
    batch.update(ref, count)
    return batch.commit()
  }
  await refused(both(vote, { up: 10, score: 10 }))
  await refused(both({ ...vote, v: 5 }, { up: 5, score: 5 }))
  await refused(both(vote, { up: 1, score: 1, text: 'mudado' }))
  await refused(both(vote, { up: 1, score: 1 }, doc(bia, 'votes', `bia2_${post.id}`)))
  await refused(both({ ...vote, uid: 'caio' }, { up: 1, score: 1 }, doc(bia, 'votes', `caio_${post.id}`)))
  await both(vote, { up: 1, score: 1 })
  await refused(updateDoc(ref, { up: 2, score: 2 }))
  await refused(setDoc(ballot, { ...vote, v: 0 }))
  await refused(both({ ...vote, of: 'asks' }, { up: 2, score: 2 }))
  await refused(deleteDoc(ballot))
})

test('how someone voted is nobody else\'s business', async () => {
  const post = await A.share('ana', note)
  await B.vote('bia', post, -1)
  await refused(getDoc(doc(ana, 'votes', `bia_${post.id}`)))
  await refused(getDocs(query(collection(ana, 'votes'), where('uid', '==', 'bia'))))
  await refused(getDocs(collection(ana, 'votes')))
})

test('its author or an admin removes it, and only an admin answers', async () => {
  const post = await A.ask('ana', ask)
  const answer = { state: 'done', reply: 'Está pronto', link: '#/estudo' }
  await refused(B.remove(post))
  await refused(B.answer(post.id, answer))
  await refused(A.answer(post.id, answer))
  assert.equal(await C.isAdmin('caio'), false)
  await refused(setDoc(doc(caio, 'admins', 'caio'), {}))
  await byHand('admins/caio', {})
  assert.equal(await C.isAdmin('caio'), true)
  await C.answer(post.id, answer)
  await refused(C.answer(post.id, { ...answer, link: 'javascript:alert(1)' }))
  await refused(updateDoc(doc(caio, 'asks', post.id), { text: 'mudado' }))
  assert.equal((await A.asks())[0].reply, 'Está pronto')
  await C.remove(post)
  assert.deepEqual(await A.asks(), [])
  await later('ana')
  await A.remove(await A.ask('ana', ask))
  assert.deepEqual(await A.asks(), [])
})

test('an unsigned text does not say whose it is, and nobody can claim it', async () => {
  const post = await A.share('ana', { ...note, name: '' })
  const shown = await getDoc(doc(nobody, 'notes', post.id))
  assert.ok(!JSON.stringify(shown.data()).includes('ana'))
  assert.deepEqual([...await A.textsOf('ana')], [post.id])
  await refused(getDoc(doc(bia, 'authors', post.id)))
  await refused(getDocs(query(collection(bia, 'authors'), where('uid', '==', 'ana'))))
  await refused(getDocs(collection(bia, 'authors')))
  await refused(setDoc(doc(bia, 'authors', post.id), { uid: 'bia', of: 'notes' }))
  await refused(setDoc(doc(bia, 'authors', post.id), { uid: 'bia', of: 'asks' }))
  await refused(setDoc(doc(bia, 'authors', 'nothing'), { uid: 'bia', of: 'notes' }))
  await refused(deleteDoc(doc(bia, 'authors', post.id)))
  // Without its author's name, a text could be claimed or voted by who wrote it.
  await refused(deleteDoc(doc(ana, 'authors', post.id)))
  // Nor can a text begin without an author, or with someone else's name.
  const put = author => {
    const batch = writeBatch(bia)
    const ref = doc(collection(bia, 'notes'))
    batch.set(ref, { ...note, at: serverTimestamp(), up: 0, down: 0, score: 0 })
    if (author) batch.set(doc(bia, 'authors', ref.id), { uid: author, of: 'notes' })
    batch.set(doc(bia, 'writers', 'bia'), { last: serverTimestamp() })
    return batch.commit()
  }
  await refused(put(''))
  await refused(put('ana'))
  await put('bia')
})

test('nothing else exists', async () => {
  await refused(setDoc(doc(ana, 'other', 'x'), {}))
  await refused(getDoc(doc(ana, 'writers', 'ana')))
})
