// Favourites and notes. They work without an account, kept in this browser. After
// signing in they move to the account, and nothing private stays behind on sign-out.
const KEY = 'aeterni-saved'

const tidy = data => ({
  favorites: Array.isArray(data && data.favorites) ? data.favorites.filter(k => typeof k === 'string') : [],
  notes: data && data.notes && typeof data.notes === 'object' ? { ...data.notes } : {}
})

/**
 * Combine what is in the account with what was saved here before signing in.
 * Nothing is dropped: where both have a note, the two texts are kept.
 * `added` is what the account does not have yet.
 */
export function mergeSaved (account, local) {
  const merged = tidy(account)
  const added = { favorites: [], notes: {} }
  tidy(local).favorites.forEach(key => {
    if (merged.favorites.includes(key)) return
    merged.favorites.push(key)
    added.favorites.push(key)
  })
  Object.entries(tidy(local).notes).forEach(([key, note]) => {
    const existing = merged.notes[key]
    if (!note || (existing && existing.includes(note))) return
    merged.notes[key] = existing ? `${existing}\n\n${note}` : note
    added.notes[key] = merged.notes[key]
  })
  return { merged, added }
}

/**
 * `storage` has get(key) and set(key, value); `remote`, given to `connect`, has
 * load(), setFavorite(key, on), setNote(key, text) and add({ favorites, notes }).
 */
export function createSaved (storage) {
  let remote = null

  const readLocal = () => {
    try {
      return tidy(JSON.parse(storage.get(KEY) || '{}'))
    } catch (err) {
      return tidy({})
    }
  }
  const writeLocal = data => {
    const nothing = !data.favorites.length && !Object.keys(data.notes).length
    if (!storage.set(KEY, nothing ? null : JSON.stringify(data))) throw new Error('storage is blocked')
  }

  let state = readLocal()

  return {
    isFavorite: key => state.favorites.includes(key),
    favorites: () => [...state.favorites],
    note: key => state.notes[key] || '',
    notes: () => ({ ...state.notes }),
    count: () => new Set([...state.favorites, ...Object.keys(state.notes)]).size,
    inAccount: () => Boolean(remote),

    /** Add or remove a favourite. Resolves with the new state, or undoes it and rejects. */
    async toggleFavorite (key) {
      const on = !state.favorites.includes(key)
      const before = state.favorites
      state.favorites = on ? [...before, key] : before.filter(k => k !== key)
      try {
        if (remote) await remote.setFavorite(key, on)
        else writeLocal(state)
      } catch (err) {
        state.favorites = before
        throw err
      }
      return on
    },

    /** Keep a note; an empty one is removed. */
    async saveNote (key, text) {
      const note = text.trim()
      const before = state.notes
      const next = { ...before }
      if (note) next[key] = note
      else delete next[key]
      state.notes = next
      try {
        if (remote) await remote.setNote(key, note)
        else writeLocal(state)
      } catch (err) {
        if (state.notes === next) state.notes = before
        throw err
      }
    },

    /** Switch to an account. Resolves with whether something was carried over. */
    async connect (account) {
      const { merged, added } = mergeSaved(await account.load(), readLocal())
      const carried = added.favorites.length > 0 || Object.keys(added.notes).length > 0
      // From here on changes go to the account, so none falls in between.
      remote = account
      state = merged
      try {
        if (carried) await account.add(added)
      } catch (err) {
        remote = null
        state = readLocal()
        throw err
      }
      // Only now is it safe to forget the copy in this browser.
      storage.set(KEY, null)
      return carried
    },

    disconnect () {
      remote = null
      state = readLocal()
    }
  }
}
