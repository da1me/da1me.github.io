// The account side of saved.js: one Firestore document per person,
// users/{uid} = { favorites: [key], notes: { key: text } }. Loaded only after
// signing in. The "lite" client is enough for reading and writing one document,
// and fails at once without a connection instead of waiting for it.
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  deleteField,
  arrayUnion,
  arrayRemove
} from 'firebase/firestore/lite'

export function openAccount (app, uid) {
  const ref = doc(getFirestore(app), 'users', uid)
  // merge:true touches only the keys given, and deep-merges the notes.
  const write = data => setDoc(ref, data, { merge: true })

  return {
    async load () {
      const snapshot = await getDoc(ref)
      return snapshot.exists() ? snapshot.data() : {}
    },
    setFavorite: (key, on) => write({ favorites: on ? arrayUnion(key) : arrayRemove(key) }),
    setNote: (key, note) => write({ notes: { [key]: note || deleteField() } }),
    add ({ favorites, notes }) {
      const data = {}
      if (favorites.length) data.favorites = arrayUnion(...favorites)
      if (Object.keys(notes).length) data.notes = notes
      return write(data)
    }
  }
}
