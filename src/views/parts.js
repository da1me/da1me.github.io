// Pieces shared by several pages.
import { h, icon, share, toast, typeset, forgetsWeekly } from '../dom.js'
import { t, num } from '../i18n.js'
import { written } from '../lexicon.js'
import { topicLink, personLink, wordLink } from '../links.js'

/** The star that adds a hymn or hymnal to the favourites. */
export function favouriteButton (app, id, changed) {
  const label = h('span')
  const button = h('button', {
    class: 'btn fav',
    type: 'button',
    title: t('favourite'),
    'aria-label': t('favourite'),
    onclick: async () => {
      const wanted = app.saved.toggleFavorite(id)
      paint()
      try {
        await wanted
      } catch (err) {
        console.warn('Could not save the favourite:', err)
        toast(t('notes.failed'))
        paint()
        return
      }
      if (changed) changed(button)
    }
  }, icon('star'), label)
  const paint = () => {
    const on = app.saved.isFavorite(id)
    button.setAttribute('aria-pressed', String(on))
    label.textContent = t(on ? 'favourited' : 'favourite')
  }
  paint()
  button.refresh = paint
  return button
}

export const shareButton = title =>
  h('button', { class: 'btn share', type: 'button', 'aria-label': t('share'), onclick: () => share(title) },
    icon('share'), h('span', null, t('share')))

/** Private notes on a hymn or hymnal, saved as you type. */
export function notes (app, id) {
  const status = h('p', { class: 'notes-status', role: 'status' })
  const box = h('textarea', {
    id: 'notes',
    rows: 4,
    placeholder: t('notes.placeholder'),
    'aria-label': t('notes.title')
  })
  box.value = app.saved.note(id)

  let timer
  const say = (key, isError) => {
    status.classList.toggle('is-error', Boolean(isError))
    status.textContent = t(key)
  }
  const save = async () => {
    clearTimeout(timer)
    if (box.value.trim() === app.saved.note(id)) return
    say('notes.saving')
    try {
      await app.saved.saveNote(id, box.value)
      say(app.saved.inAccount() ? 'notes.account' : 'notes.local')
    } catch (err) {
      console.warn('Could not save the note:', err)
      say('notes.failed', true)
      // The text is still in the box: try again when the connection returns.
      window.addEventListener('online', save, { once: true })
    }
  }
  box.addEventListener('input', () => {
    clearTimeout(timer)
    timer = setTimeout(save, 800)
  })
  box.addEventListener('blur', save)

  const hint = accountHint(app)
  const section = h('section', { class: 'notes', 'aria-labelledby': 'notes-title' },
    h('h2', { id: 'notes-title' }, t('notes.title')), box, status, hint)
  box.refresh = () => {
    status.textContent = ''
    if (document.activeElement !== box) box.value = app.saved.note(id)
  }
  return section
}

/** Where saved things live, for visitors without an account. */
export function accountHint (app) {
  const text = t(forgetsWeekly ? 'notes.hintWeekly' : 'notes.hint')
  const hint = h('p', { class: 'small', hidden: app.saved.inAccount() }, text, ' ',
    h('button', { class: 'link', type: 'button', onclick: () => app.signIn() }, t('account.signIn')))
  hint.refresh = () => { hint.hidden = app.saved.inAccount() }
  return hint
}

/** Bring stars and notes up to date after they changed elsewhere. */
export function refreshSaved (root) {
  root.querySelectorAll('.fav, .notes textarea, .notes .small, .saved .small').forEach(el => el.refresh && el.refresh())
}

/** A few hymns have no title in the source, only their number. */
export const hymnTitle = (title, n) => typeset(title) || t('hymn.untitled', n)

/** Who a hymnal is by. Some gather hymns received by many. */
export const whose = hymnal => hymnal.p || t('people.various')

const THEME_ORDER = ['names', 'nature', 'virtues', 'work']

/** Which theme these hymns sing about more, or less, than the others do, in words and in bars. */
export function themeMeters (average, here, heading = 'h3') {
  const ranked = THEME_ORDER
    .map(theme => ({ theme, ratio: here[theme] / average[theme] }))
    .sort((a, b) => b.ratio - a.ratio)
  const [most, least] = [ranked[0], ranked[ranked.length - 1]]
  const top = Math.max(...THEME_ORDER.flatMap(x => [here[x], average[x]])) * 1.06
  return [
    h(heading, null, most.ratio > 1.12
      ? t(`themes.more.${most.theme}`)
      : least.ratio < 0.8 ? t(`themes.less.${least.theme}`) : t('themes.same')),
    h('ul', { class: 'meters', role: 'list' }, THEME_ORDER.map(theme => {
      const value = t('themes.value', { here: num(here[theme], 1), average: num(average[theme], 1) })
      return h('li', { class: `t-${theme}`, title: value },
        h('span', null, t(`theme.${theme}`)),
        h('b', null, num(here[theme], 1)),
        h('span', { class: 'meter', role: 'img', 'aria-label': value },
          h('i', { vars: { width: `${(100 * here[theme]) / top}%` } }),
          h('em', { vars: { left: `${(100 * average[theme]) / top}%` } })
        )
      )
    })),
    h('p', { class: 'small' }, t('themes.note'))
  ]
}

/** A person's name, leading to what is known of their hymns. */
export const personName = (key, name) =>
  key ? h('a', { href: personLink(key), lang: 'pt-BR' }, name) : h('span', { lang: 'pt-BR' }, name)

/** A word to study, with a number beside it. */
export const wordChip = (word, n, title) =>
  h('a', { class: 'chip', href: wordLink(word), title }, h('span', { lang: 'pt-BR' }, written(word)), n !== undefined && h('small', null, n))

/** A topic and how many hymns are on it. */
export const topicChip = ({ index }, id) =>
  h('a', { class: 'chip', href: topicLink(id) }, t(`topic.${id}`), h('small', null, num(index.topics[id])))

/** A stanza keeps its own lines. */
export const stanza = (text, lang = 'pt-BR') => h('p', { class: 'stanza', lang }, typeset(text))

/** Show the first items and a button for the rest. */
export function showMore (list, first, step, render, label) {
  const holder = h('ul', { class: 'results', role: 'list' })
  let shown = 0
  const more = h('button', { class: 'btn more', type: 'button', onclick: () => grow(step) }, label)
  const grow = by => {
    const next = list.slice(shown, shown + by).map(render)
    holder.append(...next)
    if (shown && next[0]) next[0].querySelector('a').focus({ preventScroll: true })
    shown += next.length
    more.hidden = shown >= list.length
  }
  grow(first)
  return [holder, more]
}

/** A page that only has something to say. */
const notice = (title, note, action) => ({
  title,
  banner: h('div', { class: 'wrap banner' }, h('h1', { tabindex: '-1' }, title)),
  node: h('div', { class: 'wrap notice' }, h('p', { class: 'lead' }, note), action)
})

export const failure = retry => notice(t('load.failed'), t(navigator.onLine ? 'load.failedNote' : 'load.offlineNote'),
  h('button', { class: 'btn btn-main', type: 'button', onclick: retry }, t('load.retry')))

export const missing = () => notice(t('missing.title'), t('missing.note'),
  h('a', { class: 'btn btn-main', href: '#/' }, t('missing.home')))
