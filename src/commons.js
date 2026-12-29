// What people share: notes, requests and votes, in Firestore. Loaded only when a page shows
// them. firestore.rules has the limits; this file keeps to them.
import {
  getFirestore, collection, doc, getDoc, getDocs, query, where, orderBy, limit,
  runTransaction, writeBatch, updateDoc, serverTimestamp
} from 'firebase/firestore/lite'
import { counted } from './posts.js'

const MOST = 200

/** A document as the pages use it, with its date in milliseconds. */
function plain (snapshot, kind) {
  const { at, edited, answered, ...data } = snapshot.data()
  const time = stamp => (stamp ? stamp.toMillis() : undefined)
  return { id: snapshot.id, kind, ...data, at: time(at), edited: time(edited), answered: time(answered) }
}

export function openCommons (db) {
  const list = async (kind, ...rules) => (await getDocs(query(collection(db, kind), ...rules))).docs.map(x => plain(x, kind))

  /**
   * Publish something new, noting when, as the rules ask. Whose it is goes apart, where
   * nobody else can read it.
   */
  async function publish (kind, uid, data) {
    const ref = doc(collection(db, kind))
    const batch = writeBatch(db)
    batch.set(ref, { ...data, at: serverTimestamp(), up: 0, down: 0, score: 0 })
    batch.set(doc(db, 'authors', ref.id), { uid, of: kind })
    batch.set(doc(db, 'writers', uid), { last: serverTimestamp() })
    await batch.commit()
    return { ...data, id: ref.id, kind, at: Date.now(), up: 0, down: 0, score: 0 }
  }

  const countVote = (uid, { kind, id }, v) => runTransaction(db, async change => {
    const ballot = doc(db, 'votes', `${uid}_${id}`)
    const post = doc(db, kind, id)
    const [before, now] = [await change.get(ballot), await change.get(post)]
    const was = before.exists() ? before.data().v : 0
    const count = counted(now.data(), was, v)
    change.set(ballot, { uid, of: kind, on: id, v })
    change.update(post, count)
    return count
  })

  return {
    /** The notes shared on a hymn, a hymnal or a person. */
    notesOn: about => list('notes', where('about', '==', about), limit(MOST)),
    latestNotes: most => list('notes', orderBy('at', 'desc'), limit(most)),
    asks: () => list('asks', orderBy('at', 'desc'), limit(MOST)),

    share: (uid, { about, text, name, lang }) => publish('notes', uid, { about, text, name, lang }),
    ask: (uid, { about, text, name, lang }) => publish('asks', uid, { about, text, name, lang, state: 'open' }),
    edit: (id, { text, name }) => updateDoc(doc(db, 'notes', id), { text, name, edited: serverTimestamp() }),
    remove ({ kind, id }) {
      const batch = writeBatch(db)
      batch.delete(doc(db, kind, id))
      batch.delete(doc(db, 'authors', id))
      return batch.commit()
    },
    answer: (id, { state, reply, link }) => updateDoc(doc(db, 'asks', id), { state, reply, link, answered: serverTimestamp() }),

    /** The ids of what this person published. */
    async textsOf (uid) {
      const found = await getDocs(query(collection(db, 'authors'), where('uid', '==', uid)))
      return new Set(found.docs.map(x => x.id))
    },

    /** What this person voted: { id: 1 or -1 }. */
    async votesOf (uid) {
      const found = await getDocs(query(collection(db, 'votes'), where('uid', '==', uid)))
      return Object.fromEntries(found.docs.map(x => x.data()).filter(x => x.v).map(x => [x.on, x.v]))
    },

    /** Vote 1, -1, or 0 to take it back. Resolves with the new count. */
    async vote (uid, post, v) {
      // When someone else votes at the same instant, the count is no longer the one read, and
      // the rules refuse it. Read it again.
      for (let tries = 1; ; tries++) {
        try {
          return await countVote(uid, post, v)
        } catch (err) {
          if (tries === 5 || !/permission-denied|aborted|failed-precondition/.test(err.code)) throw err
          await new Promise(resolve => setTimeout(resolve, Math.random() * 150 * tries))
        }
      }
    },

    /** Whether this person may answer requests and remove what others published. */
    isAdmin: async uid => (await getDoc(doc(db, 'admins', uid))).exists()
  }
}

export const connect = app => openCommons(getFirestore(app))
