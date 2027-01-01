import { h, fill, icon, store } from './dom.js'
import { t, getLang, setLang } from './i18n.js'
import { loadIndex } from './data.js'
import { searchLink } from './links.js'
import { parseRoute, wholeKey } from './routes.js'
import { createSaved } from './saved.js'
import { createAccount } from './account.js'
import { createCommunity } from './community.js'
import { startOffline } from './offline.js'
import { homeView } from './views/home.js'
import { hymnalView } from './views/hymnal.js'
import { hymnView } from './views/hymn.js'
import { searchView, exampleLinks, warmUp } from './views/search.js'
import { topicView } from './views/topic.js'
import { savedView } from './views/saved.js'
import { studyView } from './views/study.js'
import { wordView } from './views/word.js'
import { peopleView, personView } from './views/person.js'
import { compareView } from './views/compare.js'
import { hideTip } from './charts.js'
import { aboutView } from './views/about.js'
import { toolsView } from './views/tools.js'
import { supportView } from './views/support.js'
import { commonsView } from './views/commons.js'
import { failure, missing, refreshSaved } from './views/parts.js'

setLang(document.documentElement.lang)

const views = {
  home: homeView,
  hymnal: hymnalView,
  hymn: hymnView,
  search: searchView,
  topic: topicView,
  study: studyView,
  word: wordView,
  people: peopleView,
  person: personView,
  compare: compareView,
  saved: savedView,
  commons: commonsView,
  about: aboutView,
  tools: toolsView,
  support: supportView,
  missing
}

const $ = id => document.getElementById(id)
const root = document.documentElement
const main = $('view')
const banner = $('banner')
const box = $('q')
const siteName = document.querySelector('.brand').textContent.trim()

const app = { index: null, saved: createSaved(store), found: null, signIn: () => account.signIn() }

/* Pages. Each history entry keeps its page, so going back is instant and finds
   the lists, filters and scroll position as they were left. */

const pages = new Map()
let current = null
let currentId = ''
let latest = 0

let places
try {
  places = new Map(JSON.parse(window.sessionStorage.getItem('aeterni-places')))
} catch (err) {
  places = new Map()
}

const forgetOldest = (map, most) => {
  if (map.size > most) map.delete(map.keys().next().value)
}

/** Note how far down the current page the reader is. */
function rememberPlace () {
  if (!currentId) return
  places.delete(currentId)
  places.set(currentId, window.scrollY)
  forgetOldest(places, 60)
}

function attach (page) {
  if (page !== current) {
    if (current && current.detach) current.detach()
    hideTip()
    current = page
    document.body.dataset.view = page.name
    fill(banner, page.banner)
    fill(main, page.node)
    if (page.refresh) page.refresh()
    if (page.attach) page.attach()
    refreshSaved(main)
    refreshSaved(banner)
  }
  document.querySelectorAll('.nav a').forEach(a => {
    if (a.hash === window.location.hash) a.setAttribute('aria-current', 'page')
    else a.removeAttribute('aria-current')
  })
  updateTopButton()
}

/** Where the reader lands: the same spot when going back, else the top or a section. */
function land (page, { section, isReturn, chooser }) {
  // Choosing another pair to compare leaves the reader at the same choice.
  if (chooser && $(chooser)) return $(chooser).focus({ preventScroll: true })
  const target = section && $(section)
  const heading = target ? target.querySelector('h2') : document.querySelector('#banner h1, #view h1') || $('heroTitle')
  if (isReturn) window.scrollTo(0, places.get(currentId) || 0)
  else if (target) target.scrollIntoView()
  else window.scrollTo(0, 0)

  if (isReturn && page.focused && page.focused.isConnected) page.focused.focus({ preventScroll: true })
  else {
    heading.setAttribute('tabindex', '-1')
    heading.focus({ preventScroll: true })
  }
}

/**
 * Show the page for the current address. `typing` leaves focus and scroll alone;
 * `isFirst` is the page the visitor arrived on.
 */
async function navigate ({ typing = false, isFirst = false, rebuild = false } = {}) {
  if (!typing) clearTimeout(typingTimer)
  if (!app.index) return start()
  // The last scroll may not have been reported yet when a link is tapped.
  rememberPlace()
  const route = parseRoute(window.location.hash)
  if (route.key) route.key = wholeKey(app.index.hymnals, route.key)
  const run = ++latest
  const known = window.history.state && window.history.state.id
  const id = known || `${Date.now().toString(36)}-${run}`
  if (!known) window.history.replaceState({ id }, '')

  const active = document.activeElement
  if (current && (main.contains(active) || banner.contains(active))) current.focused = active
  const chooser = current && current.name === route.name && active && active.tagName === 'SELECT' && active.id

  let page = pages.get(id)
  const staying = !rebuild && current && current.name === route.name && (route.name === 'home' || route.name === 'search')
  if (!page && staying) page = current
  const waiting = setTimeout(() => root.classList.add('is-loading'), 200)
  try {
    if (!page) {
      page = await views[route.name](app, route)
      page.name = route.name
      if (run !== latest) return
    }
    // Notes or stars may change in the reader while the saved list is closed.
    if (route.name !== 'saved') pages.set(id, page)
    forgetOldest(pages, 12)
    attach(page)
    currentId = id
    if (!typing || document.activeElement !== box) box.value = route.name === 'search' ? route.q : ''
    if (page.update) await page.update(route)
    if (run !== latest) return
  } catch (err) {
    if (run !== latest) return
    console.warn('Could not load the page:', err)
    pages.delete(id)
    attach({ ...failure(() => navigate()), name: 'error' })
  } finally {
    clearTimeout(waiting)
    if (run === latest) root.classList.remove('is-loading')
  }

  document.title = current.title ? `${current.title} · ${siteName}` : `${siteName} · ${t('title')}`
  if (typing) return
  if (isFirst && !known && !route.section) return
  land(current, { section: route.section, isReturn: Boolean(known), chooser })
}

/* Search box: results appear while typing, and Back leaves the search as a whole. */

let typingTimer

function search () {
  clearTimeout(typingTimer)
  const route = parseRoute(window.location.hash)
  const searching = route.name === 'search'
  const q = box.value.trim()
  if (!q && !searching) return
  const hash = searchLink(q, searching && route.key)
  if (searching && route.q === q) return
  if (searching) window.history.replaceState(window.history.state, '', hash)
  else window.history.pushState(null, '', hash)
  if (!searching) window.scrollTo(0, 0)
  navigate({ typing: true })
}

box.addEventListener('input', () => {
  clearTimeout(typingTimer)
  typingTimer = setTimeout(search, 160)
})
box.addEventListener('focus', () => { if (app.index) warmUp() })
$('searchForm').addEventListener('submit', e => {
  e.preventDefault()
  search()
  if (!box.value.trim()) return box.focus()
  // Put the phone's keyboard away, so the results can be seen.
  box.blur()
})
$('findLink').addEventListener('click', () => setTimeout(() => box.focus(), 0))

/* Language and theme. */

const systemDark = window.matchMedia('(prefers-color-scheme: dark)')

function paintTheme () {
  const dark = root.dataset.theme === 'dark'
  const button = $('themeBtn')
  fill(button, icon(dark ? 'sun' : 'moon'))
  button.setAttribute('aria-label', t(dark ? 'theme.light' : 'theme.dark'))
  button.title = t(dark ? 'theme.light' : 'theme.dark')
}

$('themeBtn').addEventListener('click', () => {
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark'
  root.dataset.theme = next
  // Back to the system's own choice: follow it again.
  store.set('aeterni-theme', (next === 'dark') === systemDark.matches ? null : next)
  paintTheme()
})
systemDark.addEventListener('change', () => {
  if (store.get('aeterni-theme')) return
  root.dataset.theme = systemDark.matches ? 'dark' : 'light'
  paintTheme()
})

function showTotals () {
  fill($('heroSub'), t('hero.sub', app.index.totals).map(stat => h('span', null, stat)))
}

function translate () {
  document.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t) })
  document.querySelectorAll('[data-t-label]').forEach(el => el.setAttribute('aria-label', t(el.dataset.tLabel)))
  box.placeholder = t('search.placeholder')
  $('savedLink').title = t('saved.title')
  $('toTop').title = t('nav.top')
  $('livroLink').href = t('foot.livro')
  $('langBtn').textContent = t('lang.short')
  $('langBtn').title = t('lang.switch')
  $('langBtn').setAttribute('aria-label', t('lang.switch'))
  $('langBtn').lang = getLang() === 'en' ? 'pt-BR' : 'en'
  fill($('heroTry'), h('span', null, t('search.try')), exampleLinks())
  if (app.index) showTotals()
  paintTheme()
  root.classList.add('is-ready')
}

$('langBtn').addEventListener('click', () => {
  setLang(getLang() === 'en' ? 'pt' : 'en', true)
  translate()
  account.translate()
  pages.clear()
  navigate({ typing: true, rebuild: true })
})

/* Keyboard: arrows turn the page of a hymn, "/" goes to the search. */

document.addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented) return
  if (document.querySelector('dialog[open]') || e.target.closest('input, textarea, select')) return
  const link = current && current.keys && current.keys[e.key]
  if (link) window.location.hash = link
  if (e.key === '/') {
    e.preventDefault()
    if (!['home', 'search'].includes(document.body.dataset.view)) window.location.hash = searchLink('')
    setTimeout(() => box.focus(), 0)
  }
})

$('skip').addEventListener('click', e => {
  e.preventDefault()
  main.focus()
  main.scrollIntoView()
})

const toTop = $('toTop')
function updateTopButton () {
  // Hymns already have navigation fixed to the bottom of the screen.
  toTop.hidden = document.body.dataset.view === 'hymn' || window.scrollY < window.innerHeight
}
toTop.addEventListener('click', () => {
  window.scrollTo(0, 0)
  document.querySelector('.brand').focus({ preventScroll: true })
})
window.addEventListener('scroll', updateTopButton, { passive: true })

/* Start. */

const account = createAccount({
  saved: app.saved,
  changed () {
    if (!current) return
    if (current.name === 'saved') {
      pages.clear()
      current = null
      navigate({ typing: true })
      return
    }
    if (current.refresh) current.refresh()
    refreshSaved(document)
  }
})

app.community = createCommunity(account)

window.history.scrollRestoration = 'manual'
window.addEventListener('popstate', () => navigate())
window.addEventListener('scroll', rememberPlace, { passive: true })
window.addEventListener('pagehide', () => {
  try {
    window.sessionStorage.setItem('aeterni-places', JSON.stringify([...places]))
  } catch (err) { /* only the scroll position is lost */ }
})

async function open () {
  try {
    app.index = await loadIndex()
  } catch (err) {
    console.warn('Could not load the hymnals:', err)
    attach({ ...failure(start), name: 'error' })
    return
  }
  showTotals()
  await navigate({ isFirst: true })
  account.resume().catch(err => console.warn('Accounts are not available:', err))
  // The page comes first; getting ready for offline reading can wait.
  setTimeout(() => {
    startOffline(app.index).catch(err => console.warn('Offline reading is not available:', err))
  }, 1000)
}

let opening = null

/** Load the list of hymnals, which every page needs, and show the page. */
function start () {
  opening = opening || open().finally(() => { opening = null })
  return opening
}

// On a slow connection people type before this code arrives. A search already
// sent comes back as "?q=", and one still in the box is picked up here.
const sent = new URLSearchParams(window.location.search).get('q')
if (sent) window.history.replaceState(null, '', `${window.location.pathname}${searchLink(sent)}`)

translate()
if (document.activeElement === box && box.value.trim()) search()
start()
