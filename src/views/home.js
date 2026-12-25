import { h, fill, icon, store, typeset, forgetsWeekly } from '../dom.js'
import { t, num, getLang } from '../i18n.js'
import { loadHymnal } from '../data.js'
import { fold, hash, words } from '../text.js'
import { glossOf } from '../lexicon.js'
import { hymnalLink, hymnLink, searchLink, homeLink } from '../links.js'
import { constellation } from '../constellation.js'
import { canKeep, watch, keepAll, dropAll } from '../offline.js'
import { stanza } from './parts.js'

const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}

/** A hymn long enough to say something and short enough for one screen. */
const suits = hymn => {
  const length = hymn.pt.reduce((n, s) => n + words(s).length, 0)
  return hymn.pt.length > 1 && length >= 30 && length <= 170
}

const hasBoth = hymn => Boolean(hymn.en) && hymn.en.length === hymn.pt.length

/** Turn a number into a hymn, the same one for everybody. In English, a translated one. */
async function pickHymn (hymnals, seed) {
  const english = getLang() === 'en'
  const sizes = hymnals.map(x => (english ? x.e || 0 : x.n))
  let at = seed % sizes.reduce((a, b) => a + b, 0)
  const hi = sizes.findIndex(size => {
    if (at < size) return true
    at -= size
    return false
  })
  const { hymns } = await loadHymnal(hymnals[hi].k)
  const good = hymns.filter(x => suits(x) && (!english || hasBoth(x)))
  if (!good.length) return pickHymn(hymnals, hash(String(seed)))
  const hymn = good[at % good.length]
  return { hi, i: hymns.indexOf(hymn), hymn }
}

function daily ({ index }) {
  const body = h('div', { class: 'daily-in wrap' })
  const section = h('section', { class: 'daily', 'aria-busy': 'true' }, body)

  async function show (seed, label, focus) {
    section.setAttribute('aria-busy', 'true')
    let picked
    try {
      picked = await pickHymn(index.hymnals, seed)
    } catch (err) {
      console.warn('Could not load the hymn of the day:', err)
      section.hidden = true
      return
    }
    const { hi, i, hymn } = picked
    const hymnal = index.hymnals[hi]
    const link = hymnLink(hymnal.k, i)
    const both = getLang() === 'en' && hasBoth(hymn)
    const lines = both || window.innerWidth < 768 ? 8 : 14
    let count = 0
    const shown = hymn.pt.filter(s => {
      const fits = count < lines
      count += s.split('\n').length
      return fits
    })
    const title = h('h2', { class: 'daily-title', tabindex: '-1' }, h('a', { href: link, lang: 'pt-BR' }, typeset(hymn.t)))
    fill(body,
      h('div', { class: 'daily-about' },
        h('p', { class: 'daily-label' }, label),
        title,
        h('p', { class: 'daily-from' }, h('a', { href: hymnalLink(hymnal.k) }, `${typeset(hymnal.t)}, ${hymn.n}`), h('br'), hymnal.p),
        h('div', { class: 'row' },
          h('a', { class: 'btn btn-moon', href: link }, t(shown.length < hymn.pt.length ? 'daily.read' : 'daily.open')),
          h('button', {
            class: 'btn btn-dim',
            type: 'button',
            onclick: () => show(Math.floor(Math.random() * 1e9), t('daily.random'), true)
          }, icon('again'), t('daily.another'))
        )
      ),
      h('div', { class: both ? 'daily-text is-both' : 'daily-text' },
        shown.map((s, k) => (both ? [stanza(s), stanza(hymn.en[k], 'en')] : stanza(s)))
      )
    )
    section.setAttribute('aria-busy', 'false')
    if (focus) title.focus({ preventScroll: true })
  }

  return { section, ready: show(hash(today()), t('daily.today')) }
}

/** Back to the last hymn, and to what was saved. Empty on a first visit. */
function shelf ({ index, saved }) {
  let last = null
  try {
    last = JSON.parse(store.get('aeterni-last'))
  } catch (err) { /* an old or broken entry is no loss */ }
  const hymnal = last && index.hymnals.find(x => x.k === last.key)
  const count = saved.count()
  if (!hymnal && !count) return null
  return h('div', { class: 'shelf wrap' },
    hymnal && h('a', { class: 'shelf-item', href: hymnLink(last.key, last.i) },
      icon('right'), h('span', null, h('small', null, t('shelf.resume')), h('b', { lang: 'pt-BR' }, `${typeset(last.title)} · ${typeset(hymnal.t)}, ${last.n}`))),
    count > 0 && h('a', { class: 'shelf-item', href: homeLink('favoritos') },
      icon('star'), h('span', null, h('small', null, t('shelf.favourites')), h('b', null, t('shelf.count', count))))
  )
}

/** One button to keep all the hymns on the device, for where there is no signal. */
function keeper ({ index }) {
  if (!canKeep) return null
  let step = ''
  const text = h('p', { role: 'status' })
  const button = h('button', {
    type: 'button',
    onclick: () => {
      if (step === 'all') dropAll()
      else if (step !== 'saving') keepAll(index)
    }
  })
  const card = h('div', { class: 'keeper', hidden: true },
    h('div', null, h('h3', null, t('offline.title')), text), button)

  const size = num(index.sizes.all / 1e6, 1)
  const paint = now => {
    if (now.step !== step) {
      const notes = {
        some: t('offline.note', size),
        saving: t('offline.note', size),
        failed: t('offline.failed'),
        all: [t('offline.done'), forgetsWeekly && ` ${t('offline.weekly')}`]
      }
      if (step !== 'some' || now.step !== 'saving') fill(text, notes[now.step])
      step = now.step
    }
    card.hidden = !step
    button.className = step === 'all' ? 'link' : 'btn'
    button.setAttribute('aria-disabled', String(step === 'saving'))
    if (step === 'all') fill(button, t('offline.remove'))
    else if (step === 'saving') fill(button, icon('keep'), t('offline.saving', now.percent))
    else fill(button, icon('keep'), t(step === 'failed' ? 'load.retry' : 'offline.save'))
  }
  card.refresh = () => watch(paint)
  return card
}

function directory ({ index }, below) {
  const english = getLang() === 'en'
  const items = index.hymnals.map(x => ({
    text: ` ${fold(`${x.t} ${x.p}`)}`,
    translated: x.e || 0,
    node: h('li', null,
      h('a', { class: 'entry', href: hymnalLink(x.k), lang: 'pt-BR' },
        h('span', { class: 'entry-title' }, typeset(x.t)),
        h('span', { class: 'entry-count' }, num(x.n)),
        h('span', { class: english && x.e ? 'entry-who is-short' : 'entry-who' }, x.p),
        english && x.e && h('span', { class: 'entry-en', lang: 'en' }, t('count.translated', x.e)),
        h('span', { class: 'entry-words' }, x.w.join(' · '))
      ))
  }))
  const list = h('ul', { class: 'directory', role: 'list' }, items.map(x => x.node))
  const none = h('p', { class: 'small', hidden: true }, t('hymnals.none'))
  const all = h('button', {
    class: 'btn more',
    type: 'button',
    onclick: () => {
      const next = items.find(x => x.node.offsetParent === null)
      list.classList.add('is-all')
      all.hidden = true
      if (next) next.node.firstChild.focus({ preventScroll: true })
    }
  }, t('hymnals.all', items.length))
  const filter = h('input', {
    id: 'hymnal-filter',
    type: 'search',
    placeholder: t('hymnals.filter'),
    'aria-label': t('hymnals.filter'),
    oninput: e => {
      const typed = fold(e.target.value).split(' ').filter(Boolean)
      let found = 0
      items.forEach(x => {
        const on = typed.every(word => x.text.includes(` ${word}`))
        x.node.hidden = !on
        if (on) found += 1
      })
      list.classList.toggle('is-filtered', typed.length > 0)
      all.hidden = typed.length > 0 || list.classList.contains('is-all')
      none.hidden = found > 0
    }
  })
  const translatedFirst = english && h('button', {
    class: 'chip',
    type: 'button',
    'aria-pressed': 'false',
    onclick: e => {
      const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'
      e.currentTarget.setAttribute('aria-pressed', String(on))
      const order = on ? [...items].sort((a, b) => b.translated - a.translated) : items
      list.replaceChildren(...order.map(x => x.node))
    }
  }, t('hymnals.translated'))

  return h('section', { class: 'band', id: 'hinarios' }, h('div', { class: 'wrap' },
    h('div', { class: 'head' },
      h('div', null, h('h2', null, t('hymnals.title', items.length)), h('p', null, t('hymnals.sub'))),
      translatedFirst, filter
    ),
    list, none, all, below
  ))
}

function themes ({ index }) {
  const most = Math.max(...Object.values(index.themes).flat().map(([, n]) => n))
  const love = index.themes.virtues.find(([w]) => w === 'amor')
  const percent = num(Math.round((100 * (love ? love[1] : most)) / index.totals.hymns))
  const english = getLang() === 'en'
  return h('section', { class: 'band band-soft', id: 'palavras' }, h('div', { class: 'wrap' },
    h('div', { class: 'head' }, h('div', null, h('h2', null, t('words.title', percent)), h('p', null, t('words.sub')))),
    h('div', { class: 'themes' }, Object.entries(index.themes).map(([theme, list]) =>
      h('section', { class: `theme t-${theme}` },
        h('h3', null, t(`theme.${theme}`)),
        h('ul', { role: 'list' }, list.map(([word, n]) => h('li', null,
          h('a', { class: 'bar', href: searchLink(word) },
            h('span', { class: 'bar-word' }, h('span', { lang: 'pt-BR' }, word), english && h('small', null, glossOf(word))),
            h('span', { class: 'bar-n' }, num(n)),
            h('span', { class: 'bar-line', 'aria-hidden': 'true' }, h('i', { vars: { width: `${((100 * n) / most).toFixed(1)}%` } }))
          )
        )))
      )
    ))
  ))
}

function sky (app) {
  return h('section', { class: 'band night-band', id: 'constelacao' }, h('div', { class: 'wrap' },
    h('div', { class: 'head' }, h('div', null, h('h2', null, t('sky.title')), h('p', null, t('sky.sub')))),
    constellation(app)
  ))
}

export async function homeView (app, { section }) {
  const today = daily(app)
  const back = h('div')
  const offline = keeper(app)
  const refresh = () => {
    fill(back, shelf(app))
    if (offline) offline.refresh()
  }
  const node = h('div', null, today.section, back, directory(app, offline), themes(app), sky(app))
  // Going straight to a section: let the hymn above it settle first.
  if (section) await Promise.race([today.ready, new Promise(resolve => setTimeout(resolve, 1200))])
  return { title: '', node, refresh }
}
