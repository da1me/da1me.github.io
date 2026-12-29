// The same index opens on the hymnal page and inside the reader.
import { h, icon } from '../dom.js'
import { t, getLang } from '../i18n.js'
import { findHymns } from '../search.js'
import { hymnLink, searchLink, inOrder } from '../links.js'
import { hymnTitle } from './parts.js'

function contents (key, data, current = -1) {
  const compact = current >= 0
  const order = inOrder(data)
  const hymns = order.map(i => data.hymns[i])
  const mixed = hymns.some(x => x.en && x.pt.length) && hymns.some(x => !x.en || !x.pt.length)
  const rows = hymns.map((x, i) => h('li', null,
    h('a', { class: 'line', href: hymnLink(key, order[i]), 'aria-current': order[i] === current && 'page' },
      h('span', { class: 'line-n' }, x.n),
      h('span', { lang: 'pt-BR' }, hymnTitle(x.t, x.n)),
      !x.pt.length && !x.en && h('small', null, t('hymnal.noText')),
      mixed && x.en && getLang() === 'en' && h('small', { class: 'line-en' }, t('hymn.en'))
    )))
  const list = h('ol', { class: compact ? 'hymns is-all' : 'hymns', role: 'list' }, rows)
  const more = !compact && hymns.length > 24 && h('button', {
    class: 'btn more',
    type: 'button',
    onclick: () => {
      list.classList.add('is-all')
      more.hidden = true
      rows[24].firstChild.focus({ preventScroll: true })
    }
  }, t('hymnals.all', hymns.length))

  let translated = false
  const toggle = mixed && h('button', {
    type: 'button',
    class: 'chip',
    'aria-pressed': 'false',
    onclick: () => { translated = !translated; update() }
  }, t('hymnal.translated'))
  const filter = h('input', {
    id: 'hymn-filter',
    type: 'search',
    placeholder: t('hymnal.filter'),
    'aria-label': t('hymnal.filter'),
    enterkeyhint: 'go',
    oninput: update,
    onkeydown: e => {
      if (e.isComposing) return
      const first = list.querySelector('li:not([hidden]) a')
      if (!first) return
      if (e.key === 'Enter' && filter.value.trim()) {
        // Two sections may both have a hymn numbered 1. Let the reader choose.
        if (list.querySelectorAll('li:not([hidden])').length === 1) first.click()
        else first.focus()
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        first.focus()
      }
    }
  })
  const lyrics = h('a', null, t('hymnal.lyrics'))
  const none = h('p', { class: 'small', hidden: true }, t('hymnal.none'), ' ', lyrics, ' ',
    h('button', {
      class: 'link',
      type: 'button',
      onclick: () => { filter.value = ''; translated = false; update(); filter.focus() }
    }, t('hymnal.clear')))
  const count = h('span', { class: 'sr', role: 'status' })

  function update () {
    const matches = new Set(findHymns(hymns, filter.value, translated))
    const active = translated || Boolean(filter.value.trim())
    rows.forEach((row, i) => { row.hidden = !matches.has(i) })
    list.classList.toggle('is-filtered', active)
    if (toggle) toggle.setAttribute('aria-pressed', String(translated))
    if (more) more.hidden = active || list.classList.contains('is-all')
    none.hidden = matches.size > 0
    lyrics.hidden = !filter.value.trim() || /^\d+$/.test(filter.value.trim())
    lyrics.href = searchLink(filter.value.trim(), key)
    count.textContent = t('count.hymns', matches.size)
    if (compact) list.scrollTop = 0
  }

  const controls = h('div', { class: 'row list-tools' }, filter, toggle, count)
  return { controls, list, none, more, filter }
}

export function hymnList (key, data, after) {
  const { controls, list, none, more } = contents(key, data)
  return h('section', { class: 'band', id: 'hinos' }, h('div', { class: 'wrap' },
    h('div', { class: 'head' }, h('h2', null, t('hymnal.hymns')), controls),
    list, none, more, after
  ))
}

/** Open on the current hymn, even in a hymnal with repeated numbers. */
export function jumpButton (hymnal, data, current) {
  const order = inOrder(data)
  const position = t('hymn.of', { at: order.indexOf(current) + 1, total: order.length })
  const label = t('hymn.jump')

  function open () {
    const { controls, list, none, filter } = contents(hymnal.k, data, current)
    const close = () => dialog.close()
    const dialog = h('dialog', {
      class: 'dialog jump',
      'aria-label': label,
      onclick: e => { if (e.target === dialog || e.target.closest('a')) close() },
      onclose: () => {
        window.removeEventListener('popstate', close)
        dialog.remove()
      }
    }, h('div', { class: 'dialog-in' },
      h('h2', null, label),
      h('button', { class: 'dialog-close', type: 'button', 'aria-label': t('account.close'), onclick: close }, '×'),
      h('p', { class: 'small', lang: 'pt-BR' }, hymnal.t),
      controls, list, none))
    window.addEventListener('popstate', close)
    document.body.append(dialog)
    dialog.showModal()
    if (window.matchMedia('(pointer: fine)').matches) filter.focus()
    list.querySelector('[aria-current]').scrollIntoView({ block: 'center' })
  }

  return h('button', {
    class: 'btn turn-at',
    type: 'button',
    title: label,
    'aria-label': `${label} · ${position}`,
    'aria-haspopup': 'dialog',
    onclick: open
  }, icon('list'), h('span', null, position))
}
