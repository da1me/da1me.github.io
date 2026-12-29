// The way from the pages to what people share (commons.js), which comes only when a page
// shows it. `account` tells who is here.
import { store } from './dom.js'
import { getLang } from './i18n.js'

const NAME = 'aeterni-name'

let commons = null
function open () {
  if (!commons) {
    commons = Promise.all([import('./firebase.js'), import('./commons.js')]).then(([{ app }, { connect }]) => connect(app))
    commons.catch(() => { commons = null })
  }
  return commons
}

export function createCommunity (account) {
  let mine = null

  /** What is asked once for each person: their texts, their votes, and whether they look after the site. */
  function personal () {
    const uid = account.uid()
    if (!mine || mine.uid !== uid) {
      const ask = (question, otherwise) => uid
        ? open().then(x => x[question](uid)).catch(err => {
          console.warn('Could not ask about this account:', err)
          return otherwise
        })
        : Promise.resolve(otherwise)
      mine = { uid, texts: ask('textsOf', new Set()), votes: ask('votesOf', {}), admin: ask('isAdmin', false) }
    }
    return mine
  }

  const signed = ({ about, text, name }) => {
    store.set(NAME, name || null)
    return { about, text, name, lang: getLang() === 'en' ? 'en' : 'pt' }
  }

  async function publish (how, post) {
    const added = await (await open())[how](account.uid(), signed(post))
    ;(await personal().texts).add(added.id)
    return added
  }

  return {
    ready: account.ready,
    /** How this person signed last time. */
    name: () => store.get(NAME) || '',
    votes: () => personal().votes,
    isMine: async ({ id }) => (await personal().texts).has(id),
    isAdmin: () => personal().admin,

    notesOn: async about => (await open()).notesOn(about),
    latestNotes: async most => (await open()).latestNotes(most),
    asks: async () => (await open()).asks(),

    share: post => publish('share', post),
    ask: post => publish('ask', post),
    edit: async (id, post) => (await open()).edit(id, signed(post)),
    remove: async post => (await open()).remove(post),
    answer: async (id, answer) => (await open()).answer(id, answer),
    async vote (post, v) {
      const count = await (await open()).vote(account.uid(), post, v)
      const votes = await personal().votes
      if (v) votes[post.id] = v
      else delete votes[post.id]
      return count
    }
  }
}
