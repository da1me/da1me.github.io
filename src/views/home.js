import { h, fill, icon, store, toast, typeset, forgetsWeekly } from '../dom.js'
import { t, num, getLang } from '../i18n.js'
import { loadHymnal } from '../data.js'
import { fold, hash, words } from '../text.js'
import { glossOf, written } from '../lexicon.js'
import { hymnalLink, hymnLink, hymnId, wordLink, compareLink, joinLink, studyLink } from '../links.js'
import { withTip } from '../charts.js'
import { canKeep, watch, keepAll, dropAll } from '../offline.js'
import { TOPICS } from '../topics.js'
import { favouriteButton, stanza, topicChip, whose } from './parts.js'
import { sky } from './sky.js'
import { invitation } from './invitation.js'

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
async function pickHymn (hymnals, seed, skip) {
  const english = getLang() === 'en'
  const sizes = hymnals.map(x => (english ? x.e || 0 : x.n))
  let at = seed % sizes.reduce((a, b) => a + b, 0)
  const hi = sizes.findIndex(size => {
    if (at < size) return true
    at -= size
    return false
  })
  const { hymns } = await loadHymnal(hymnals[hi].k)
  const good = hymns.filter(x => x !== skip && suits(x) && (!english || hasBoth(x)))
  if (!good.length) return pickHymn(hymnals, hash(String(seed)), skip)
  const hymn = good[at % good.length]
  return { hi, i: hymns.indexOf(hymn), hymn }
}

function daily (app) {
  const body = h('div', { class: 'daily-in wrap' })
  const section = h('section', { class: 'daily', 'aria-busy': 'true', 'aria-labelledby': 'daily-title' }, body)
  const seed = hash(today())
  let current

  async function show (random = false) {
    if (current && section.getAttribute('aria-busy') === 'true') return
    section.setAttribute('aria-busy', 'true')
    let picked
    try {
      picked = await pickHymn(app.index.hymnals, random ? Math.floor(Math.random() * 1e9) : seed, random && current)
    } catch (err) {
      console.warn('Could not load the hymn of the day:', err)
      if (current) toast(t(navigator.onLine ? 'load.failedNote' : 'load.offlineNote'))
      else section.hidden = true
      return
    } finally {
      section.setAttribute('aria-busy', 'false')
    }
    const { hi, i, hymn } = picked
    const hymnal = app.index.hymnals[hi]
    const link = hymnLink(hymnal.k, i)
    const title = h('h2', { id: 'daily-title', class: 'daily-title', tabindex: '-1' }, h('a', { href: link, lang: 'pt-BR' }, typeset(hymn.t)))
    const preview = h('div', { class: 'daily-text' })
    const switcher = h('button', { class: 'link', type: 'button', onclick: () => excerpt(!english) })
    let english = getLang() === 'en' && hasBoth(hymn)
    function excerpt (en) {
      english = en
      const lines = (en ? hymn.en : hymn.pt).join('\n').split('\n')
      fill(preview, stanza(lines.slice(0, 4).join('\n').trim(), en ? 'en' : 'pt-BR'))
      switcher.textContent = t(en ? 'daily.pt' : 'daily.en')
    }
    excerpt(english)
    fill(body,
      h('div', { class: 'daily-about' },
        h('p', { class: 'daily-label' }, icon('sunrise', 23), t(random ? 'daily.random' : 'daily.today')),
        h('div', { class: 'row' }, title, favouriteButton(app, hymnId(hymnal.k, i))),
        h('p', { class: 'daily-from', lang: 'pt-BR' },
          h('a', { href: hymnalLink(hymnal.k) }, `${typeset(hymnal.t)}, ${hymn.n}`), ' · ', hymn.by || whose(hymnal)),
        h('div', { class: 'row daily-actions' },
          h('a', { class: 'btn btn-main', href: link }, icon('book'), t('daily.read')),
          h('button', { class: 'btn', type: 'button', onclick: () => show(true) }, icon('shuffle'), t('daily.another'))
        ),
        random && h('button', { class: 'link daily-back', type: 'button', onclick: () => show() }, t('daily.back'))
      ),
      h('div', { class: 'daily-verse' }, preview, hasBoth(hymn) && switcher)
    )
    if (current) title.focus({ preventScroll: true })
    current = hymn
  }

  return { section, ready: show() }
}

/** Back to the last hymn. Empty on a first visit. */
function shelf ({ index }) {
  let last = null
  try {
    last = JSON.parse(store.get('aeterni-last'))
  } catch (err) { /* an old or broken entry is no loss */ }
  const hymnal = last && index.hymnals.find(x => x.k === last.key)
  if (!hymnal || !Number.isInteger(last.i) || last.i < 0 || last.i >= hymnal.n || typeof last.title !== 'string') return null
  return h('div', { class: 'shelf wrap' },
    h('a', { class: 'shelf-item', href: hymnLink(last.key, last.i) },
      icon('book'), h('span', null, h('small', null, t('shelf.resume')), h('b', { lang: 'pt-BR' }, `${typeset(last.title)} · ${typeset(hymnal.t)}, ${last.n}`)), icon('right'))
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
  const items = index.hymnals.map((x, i) => ({
    text: ` ${fold(`${x.t} ${whose(x)}`)}`,
    hymnal: x,
    node: h('li', null,
      h('a', { class: 'entry', href: hymnalLink(x.k) },
        h('span', { class: `cover cover-${i % 6}`, 'aria-hidden': 'true' }),
        h('span', { class: 'entry-title', lang: 'pt-BR' }, typeset(x.t)),
        h('span', { class: 'entry-who', lang: x.p ? 'pt-BR' : false }, whose(x)),
        h('span', { class: 'entry-count' }, t('count.hymns', x.n),
          x.l === 'en' && ` · ${t('hymnals.english')}`,
          x.e && h('span', { class: 'entry-en' }, ' · ', t('count.translated', x.e))),
        h('span', { class: 'entry-words', lang: x.l === 'en' ? 'en' : 'pt-BR' }, x.w.map(written).join(' · '))
      ))
  }))
  const title = h('h2', { 'aria-live': 'polite' }, t('hymnals.title', items.length))
  const list = h('ul', { class: 'directory', role: 'list' }, items.map(x => x.node))
  const none = h('p', { class: 'small', hidden: true }, t('hymnals.none'), ' ',
    h('button', { type: 'button', class: 'link', onclick: () => { filter.value = ''; update(); filter.focus() } }, t('hymnal.clear')))
  const all = h('button', {
    class: 'btn more',
    type: 'button',
    onclick: () => {
      const next = [...list.children].find(node => node.offsetParent === null)
      list.classList.add('is-all')
      all.hidden = true
      if (next) next.firstChild.focus({ preventScroll: true })
    }
  }, t('hymnals.all', items.length))
  const filter = h('input', {
    id: 'hymnal-filter',
    type: 'search',
    placeholder: t('hymnals.filter'),
    'aria-label': t('hymnals.filter'),
    oninput: update
  })

  function update () {
    const typed = fold(filter.value).split(' ').filter(Boolean)
    let found = 0
    items.forEach(x => {
      x.node.hidden = !typed.every(word => x.text.includes(` ${word}`))
      if (!x.node.hidden) found += 1
    })
    title.textContent = t('hymnals.title', found)
    list.classList.toggle('is-filtered', typed.length > 0)
    all.hidden = typed.length > 0 || list.classList.contains('is-all')
    none.hidden = found > 0
  }

  const orders = {
    original: null,
    alpha: (a, b) => a.t.localeCompare(b.t, 'pt-BR'),
    size: (a, b) => b.n - a.n,
    translated: (a, b) => (b.e || 0) - (a.e || 0)
  }
  const sort = h('select', {
    'aria-label': t('hymnals.order'),
    onchange: () => {
      const by = orders[sort.value]
      const order = by ? [...items].sort((a, b) => by(a.hymnal, b.hymnal)) : items
      list.replaceChildren(...order.map(x => x.node))
    }
  }, Object.keys(orders).map(value => h('option', { value }, t(`hymnals.${value}`))))

  return h('section', { class: 'band', id: 'hinarios' }, h('div', { class: 'wrap' },
    h('div', { class: 'head' }, title, h('div', { class: 'directory-tools' }, filter, sort)),
    list, none, all, h('p', { class: 'small directory-note' }, t('hymnals.sub')), below
  ))
}

function topics (app) {
  return h('section', { class: 'band', id: 'assuntos' }, h('div', { class: 'wrap' },
    h('div', { class: 'head' }, h('div', null, h('h2', null, t('topics.title')), h('p', null, t('topics.sub')))),
    h('div', { class: 'topics' }, Object.entries(TOPICS).map(([group, list]) =>
      h('section', null,
        h('h3', null, t(`topics.${group}`)),
        h('ul', { class: 'chips', role: 'list' }, Object.keys(list).map(id => h('li', null, topicChip(app, id))))
      )
    ))
  ))
}

function themes ({ index }) {
  const most = Math.max(...Object.values(index.themes).flat().map(([, n]) => n))
  const love = index.themes.virtues.find(([w]) => w === 'amor')
  const share = n => num(Math.round((100 * n) / index.totals.hymns))
  const english = getLang() === 'en'
  return h('section', { class: 'band', id: 'palavras' }, h('div', { class: 'wrap' },
    h('div', { class: 'head' }, h('div', null, h('h2', null, t('words.title', share(love ? love[1] : most))), h('p', null, t('words.sub')))),
    h('div', { class: 'themes' }, Object.entries(index.themes).map(([theme, list]) =>
      h('section', { class: `theme t-${theme}` },
        h('h3', null, t(`theme.${theme}`)),
        h('ul', { role: 'list' }, list.map(([word, n]) => h('li', null, withTip(
          h('a', { class: 'bar', href: wordLink(word) },
            h('span', { class: 'bar-word' }, h('span', { lang: 'pt-BR' }, written(word)), english && h('small', null, glossOf(word))),
            h('span', { class: 'bar-n' }, num(n)),
            h('span', { class: 'bar-line', 'aria-hidden': 'true' }, h('i', { vars: { width: `${((100 * n) / most).toFixed(1)}%` } }))
          ), [t('count.hymns', n), t('words.share', { word: written(word), share: share(n) })]
        ))))
      )
    ))
  ))
}

/** What the studies found, in four numbers. */
function findings ({ index }) {
  const { shared, hundred, rhyme, eu, nos } = index.findings
  const [a, b, n] = rhyme
  const cards = [
    [`${num(shared)}%`, t('find.shared'), 'versos'],
    [`${num(hundred)}%`, t('find.hundred'), 'vocabulario'],
    [`${written(a)} · ${written(b)}`, t('find.rhyme', n), 'rimas'],
    [`${num(eu)}%`, t('find.voices', num(nos)), 'vozes']
  ]
  return h('section', { class: 'band band-soft', id: 'achados' }, h('div', { class: 'wrap' },
    h('div', { class: 'head' }, h('div', null, h('h2', null, t('find.title')), h('p', null, t('find.sub')))),
    h('ul', { class: 'findings', role: 'list' }, cards.map(([figure, text, part]) => h('li', null,
      h('a', { href: `${studyLink}/${part}` }, h('b', null, figure), h('span', null, text))))),
    h('div', { class: 'row findings-more' },
      h('a', { class: 'btn btn-main', href: studyLink }, t('find.all')),
      h('a', { class: 'btn', href: compareLink() }, t('find.compare')),
      h('a', { class: 'btn', href: joinLink }, t('asks.study')))
  ))
}

export async function homeView (app, { section, by }) {
  const stars = sky(app, by)
  const today = daily(app)
  const back = h('div')
  const offline = keeper(app)
  const refresh = () => {
    fill(back, shelf(app))
    if (offline) offline.refresh()
  }
  const node = h('div', null,
    stars.section, topics(app), themes(app), findings(app), back, today.section, directory(app, offline), invitation())
  // Going straight to a section: let what is above it settle first.
  if (section) await Promise.race([Promise.all([stars.ready, today.ready]), new Promise(resolve => setTimeout(resolve, 1500))])
  let asked = by
  const update = route => {
    // The page is already here when a link asks for another criterion.
    if (route.by && route.by !== asked) stars.choose(route.by)
    asked = route.by
  }
  return { title: '', node, refresh, update }
}
