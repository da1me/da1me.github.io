// Firebase sign-in, loaded only when someone uses an account (see account.js).
// The key below identifies the project to Google and is public by design; what
// protects the data is firestore.rules.
import { initializeApp } from 'firebase/app'
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged
} from 'firebase/auth'

const firebaseConfig = {
  apiKey: 'AIzaSyD_ahGYl5u9cWHVKRFtKRggyCgwHJ2xZiI',
  authDomain: 'da1me-15fcd.firebaseapp.com',
  projectId: 'da1me-15fcd',
  storageBucket: 'da1me-15fcd.firebasestorage.app',
  messagingSenderId: '87456203245',
  appId: '1:87456203245:web:c4e308a3452964c94e67e4',
  measurementId: 'G-37Z7KKPGQT'
}

export const app = initializeApp(firebaseConfig)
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
