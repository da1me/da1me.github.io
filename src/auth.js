// Firebase sign-in, loaded only when someone uses an account (see account.js).
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged
} from 'firebase/auth'
import { app } from './firebase.js'

export { app }
const auth = getAuth(app)

/** Emails and Google's window follow the language of the site. */
export const speak = lang => { auth.languageCode = lang }

/** Calls `changed(user | null)` now and whenever someone signs in or out. */
export function watch (changed) {
  // Finishes a sign-in that left the page to go to Google.
  getRedirectResult(auth).catch(err => console.warn('Redirect sign-in failed:', err))
  onAuthStateChanged(auth, changed, err => {
    console.warn('Auth state error:', err)
    changed(null)
  })
}

/** `leaving` runs before the page itself goes to Google, where windows are blocked. */
export async function withGoogle (leaving) {
  const provider = new GoogleAuthProvider()
  try {
    await signInWithPopup(auth, provider)
  } catch (err) {
    if (err.code !== 'auth/popup-blocked' && err.code !== 'auth/operation-not-supported-in-this-environment') throw err
    leaving()
    await signInWithRedirect(auth, provider)
  }
}

export const create = (email, password) => createUserWithEmailAndPassword(auth, email, password)
export const enter = (email, password) => signInWithEmailAndPassword(auth, email, password)
export const sendReset = email => sendPasswordResetEmail(auth, email)
export const leave = () => signOut(auth)

/** Send the link that proves the address is theirs. */
export const sendConfirmation = () => sendEmailVerification(auth.currentUser)

/** Whether the address is confirmed. The database has to hear it too, in a new token. */
export async function isConfirmed () {
  if (!auth.currentUser.emailVerified) await auth.currentUser.reload()
  if (!auth.currentUser.emailVerified) return false
  const { claims } = await auth.currentUser.getIdTokenResult()
  if (!claims.email_verified) await auth.currentUser.getIdToken(true)
  return true
}
