// The account button and its dialogs. An account carries favourites and notes to other
// devices, and lets people publish and vote. Its code is loaded only when one is in play.
import { h, fill, icon, store, toast } from './dom.js'
import { t, getLang } from './i18n.js'
import { homeLink } from './links.js'

const SIGNED_IN = 'aeterni-account'
const LEFT_FOR_GOOGLE = 'aeterni-redirect'

const session = {
  has: key => { try { return Boolean(window.sessionStorage.getItem(key)) } catch (err) { return false } },
  set: key => { try { window.sessionStorage.setItem(key, '1') } catch (err) { /* sign-in still works */ } },
  drop: key => { try { window.sessionStorage.removeItem(key) } catch (err) { /* nothing to drop */ } }
}

/** People who signed in before this flag existed left Firebase's database behind. */
async function usedBefore () {
  if (store.get(SIGNED_IN) || session.has(LEFT_FOR_GOOGLE)) return true
  try {
    return (await window.indexedDB.databases()).some(db => db.name === 'firebaseLocalStorageDb')
  } catch (err) {
    return false
  }
}

const SAME_ERROR = {
  'invalid-login-credentials': 'wrong',
  'invalid-credential': 'wrong',
  'wrong-password': 'wrong',
  'user-not-found': 'wrong',
  'unauthorized-domain': 'unavailable',
  'operation-not-allowed': 'unavailable'
}
const KNOWN = [
  'wrong', 'unavailable', 'invalid-email', 'missing-email', 'missing-password', 'weak-password',
  'email-already-in-use', 'user-disabled', 'too-many-requests', 'network-request-failed', 'popup-closed-by-user'
]

function messageFor (err) {
  const code = String((err && err.code) || '').replace(/^auth\//, '')
  const name = SAME_ERROR[code] || code
  return t(`account.error.${KNOWN.includes(name) ? name : 'default'}`)
}

/** `saved` moves to the account on sign-in; `changed` redraws what depends on it. */
export function createAccount ({ saved, changed }) {
  const button = document.getElementById('accountBtn')
  let user = null
  let firebase = null
  let dialog = null
  let answered
  /** Firebase takes a moment to tell who is here. */
  const known = new Promise(resolve => { answered = resolve })

  function start () {
    if (!firebase) {
      firebase = import('./auth.js').then(auth => {
        auth.speak(getLang() === 'en' ? 'en' : 'pt-BR')
        auth.watch(next => userChanged(auth, next))
        return auth
      })
      firebase.catch(() => { firebase = null })
    }
    return firebase
  }

  async function userChanged (auth, next) {
    user = next
    answered()
    session.drop(LEFT_FOR_GOOGLE)
    store.set(SIGNED_IN, user ? '1' : null)
    paint()
    if (!user) {
      saved.disconnect()
      changed()
      return
    }
    if (dialog) dialog.close()
    try {
      const { openAccount } = await import('./userdata.js')
      const carried = await saved.connect(openAccount(auth.app, next.uid))
      if (user !== next) saved.disconnect()
      else if (carried) toast(t('account.synced'))
    } catch (err) {
      console.warn('Could not open the saved data:', err)
      toast(t('account.syncFailed'))
    }
    changed()
  }

  const nameOf = person => person.displayName || person.email || ''

  function paint () {
    const name = user ? nameOf(user) : ''
    fill(button, user
      ? (name.trim()[0] || '•').toUpperCase()
      : [icon('person'), h('span', null, t('account.signIn'))])
    button.classList.toggle('is-user', Boolean(user))
    button.setAttribute('aria-label', user ? t('account.menu', name) : t('account.signIn'))
  }

  function open (content, label) {
    if (dialog) dialog.close()
    dialog = h('dialog', {
      class: 'dialog',
      'aria-label': label,
      onclose: e => {
        e.target.remove()
        if (dialog === e.target) dialog = null
      },
      // A click on the dark backdrop lands on the dialog itself.
      onclick: e => { if (e.target === dialog) dialog.close() }
    }, h('div', { class: 'dialog-in' },
      h('button', { class: 'dialog-close', type: 'button', 'aria-label': t('account.close'), onclick: () => dialog.close() }, '×'),
      content))
    document.body.append(dialog)
    dialog.showModal()
  }

  function openSignIn () {
    let creating = false
    const message = h('p', { class: 'dialog-message', role: 'alert' })
    const title = h('h2')
    const submit = h('button', { class: 'btn btn-main', type: 'submit' })
    const swap = h('button', { class: 'link', type: 'button', onclick: () => { creating = !creating; label() } })
    const forgot = h('button', { class: 'link', type: 'button', onclick: () => reset() }, t('account.forgot'))
    const google = h('button', { class: 'btn', type: 'button', onclick: () => run(auth => auth.withGoogle(() => session.set(LEFT_FOR_GOOGLE))) }, t('account.google'))
    const email = h('input', { type: 'email', id: 'account-email', autocomplete: 'email', inputmode: 'email' })
    const password = h('input', { type: 'password', id: 'account-password' })

    const say = (text, isGood) => {
      message.textContent = text
      message.classList.toggle('is-good', Boolean(isGood))
    }
    const label = () => {
      title.textContent = submit.textContent = t(creating ? 'account.create' : 'account.signIn')
      swap.textContent = t(creating ? 'account.signIn' : 'account.create')
      password.setAttribute('autocomplete', creating ? 'new-password' : 'current-password')
      forgot.hidden = creating
      say('')
    }
    const busy = on => {
      ;[submit, google, forgot, swap].forEach(b => { b.disabled = on })
      submit.textContent = t(on ? 'account.working' : creating ? 'account.create' : 'account.signIn')
    }
    async function run (action) {
      say('')
      busy(true)
      try {
        return await action(await start())
      } catch (err) {
        console.warn('Account action failed:', err)
        say(messageFor(err))
      } finally {
        busy(false)
      }
    }
    const need = (box, code) => {
      if (box.value.trim()) return false
      say(t(`account.error.${code}`))
      box.focus()
      return true
    }
    const send = e => {
      e.preventDefault()
      if (need(email, 'missing-email') || need(password, 'missing-password')) return
      run(auth => (creating ? auth.create : auth.enter)(email.value.trim(), password.value))
    }
    const reset = () => {
      if (need(email, 'missing-email')) return
      const address = email.value.trim()
      run(auth => auth.sendReset(address).then(() => say(t('account.resetSent', address), true)))
    }

    label()
    open([
      title,
      h('p', { class: 'small' }, t('account.intro')),
      google,
      h('p', { class: 'dialog-or' }, t('account.or')),
      h('form', { onsubmit: send, novalidate: true },
        h('label', { for: 'account-email' }, t('account.email')), email,
        h('label', { for: 'account-password' }, t('account.password')), password,
        message,
        submit),
      h('p', { class: 'dialog-links' }, forgot, swap)
    ], t('account.signIn'))
    // Fetch it now, so the Google window can open right on the click.
    start().catch(() => { /* reported when an action is tried */ })
  }

  /** Publishing and voting need an address that is really theirs. */
  function openConfirm () {
    const message = h('p', { class: 'dialog-message', role: 'alert' })
    const say = (text, isGood) => {
      message.textContent = text
      message.classList.toggle('is-good', Boolean(isGood))
    }
    const run = action => async e => {
      const button = e.currentTarget
      button.disabled = true
      try {
        await action(await start())
      } catch (err) {
        console.warn('Confirmation failed:', err)
        say(messageFor(err))
      } finally {
        button.disabled = false
      }
    }
    open([
      h('h2', null, t('confirm.title')),
      h('p', { class: 'small' }, t('confirm.why', user.email)),
      h('button', { class: 'btn btn-main', type: 'button', onclick: run(auth => auth.sendConfirmation().then(() => say(t('confirm.sent', user.email), true))) }, t('confirm.send')),
      message,
      h('button', {
        class: 'btn',
        type: 'button',
        onclick: run(async auth => {
          if (!await auth.isConfirmed()) return say(t('confirm.notYet'))
          dialog.close()
          toast(t('confirm.done'))
        })
      }, t('confirm.check'))
    ], t('confirm.title'))
  }

  /** Someone who may publish and vote, or null after opening what is missing. */
  async function ready () {
    try {
      const auth = (user || store.get(SIGNED_IN)) && await start()
      if (auth) await known
      if (!user) openSignIn()
      else if (await auth.isConfirmed()) return user.uid
      else openConfirm()
    } catch (err) {
      console.warn('Could not check the account:', err)
      toast(messageFor(err))
    }
    return null
  }

  function openMenu () {
    const name = nameOf(user)
    open([
      h('h2', null, name),
      user.email && user.email !== name && h('p', { class: 'small' }, user.email),
      h('a', { class: 'btn btn-main', href: homeLink('favoritos'), onclick: () => dialog.close() }, t('saved.title')),
      h('button', {
        class: 'btn',
        type: 'button',
        onclick: async () => {
          dialog.close()
          try {
            await (await start()).leave()
          } catch (err) {
            console.warn('Sign-out failed:', err)
            toast(t('account.error.default'))
          }
        }
      }, t('account.signOut'))
    ], t('account.menu', name))
  }

  button.addEventListener('click', () => (user ? openMenu() : openSignIn()))
  paint()

  return {
    signIn: openSignIn,
    ready,
    uid: () => (user ? user.uid : ''),
    async resume () {
      if (await usedBefore()) await start()
    },
    async translate () {
      paint()
      if (firebase) (await firebase).speak(getLang() === 'en' ? 'en' : 'pt-BR')
    }
  }
}
