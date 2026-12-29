import { h, fill, typeset } from '../dom.js'
import { t } from '../i18n.js'
import { fold } from '../text.js'
import { loadHymnal } from '../data.js'
import { hymnalLink, hymnLink, readId } from '../links.js'
import { favouriteButton, accountHint, hymnTitle, whose } from './parts.js'

export async function savedView (app) {
  const { hymnals } = app.index
  const ids = [...new Set([...app.saved.favorites(), ...Object.keys(app.saved.notes())])]

  const items = await Promise.all(ids.map(async id => {
    const { key, i } = readId(id)
    const hi = hymnals.findIndex(x => x.k === key)
    const hymnal = hymnals[hi]
    // A hymnal that left the site keeps its line, so a note is never lost.
    if (!hymnal) return { id, hi: hymnals.length, i, title: key, from: '' }
    if (i < 0) return { id, hi, i, title: hymnal.t, from: whose(hymnal), link: hymnalLink(key) }
    // A book not yet available offline must not hide the other saved items.
    let hymn
    try {
      hymn = (await loadHymnal(key)).hymns[i]
    } catch (err) {
      return { id, hi, i, title: hymnal.t, from: t(navigator.onLine ? 'load.failedNote' : 'load.offlineNote'), link: hymnLink(key, i) }
    }
    const n = hymn ? hymn.n : i + 1
    return { id, hi, i, title: hymnTitle(hymn ? hymn.t : '', n), from: `${hymnal.t}, ${n}`, link: hymnLink(key, i) }
  }))
  items.sort((a, b) => a.hi - b.hi || a.i - b.i)

  const row = x => {
    const note = app.saved.note(x.id)
    return h('li', null,
      h('div', { class: 'kept' },
        h('div', null,
          h(x.link ? 'a' : 'span', { class: 'kept-title', href: x.link, lang: 'pt-BR' }, typeset(x.title)),
          h('span', { class: 'kept-from', lang: 'pt-BR' }, typeset(x.from))
        ),
        favouriteButton(app, x.id, button => {
          if (note || app.saved.isFavorite(x.id) || !button.isConnected) return
          const index = [...results.querySelectorAll('.fav')].indexOf(button)
          const focused = document.activeElement === button
          show()
          const links = results.querySelectorAll('a')
          if (focused) (links[index] || links[index - 1] || filter).focus()
        })
      ),
      note && h('p', { class: 'kept-note' }, note)
    )
  }
  const section = (title, list) => list.length > 0 &&
    h('section', null, h('h2', null, title), h('ul', { class: 'results', role: 'list' }, list.map(row)))

  const results = h('div')
  const count = h('p', { class: 'small', role: 'status' })
  const filter = h('input', {
    type: 'search',
    placeholder: t('saved.filter'),
    'aria-label': t('saved.filter'),
    autocomplete: 'off',
    oninput: show
  })
  function show () {
    const words = fold(filter.value).split(' ')
    const matches = items.filter(x => {
      if (!app.saved.isFavorite(x.id) && !app.saved.note(x.id)) return false
      const text = fold(`${x.title} ${x.from} ${app.saved.note(x.id)}`)
      return words.every(word => text.includes(word))
    })
    count.textContent = t('saved.count', matches.length)
    const empty = !app.saved.count()
    tools.hidden = empty
    fill(results,
      empty && [h('p', { class: 'lead' }, t('saved.empty')), h('a', { class: 'btn btn-main more', href: '#/hinarios' }, t('nav.hymnals'))],
      section(t('saved.hymns'), matches.filter(x => x.i >= 0)),
      section(t('saved.hymnals'), matches.filter(x => x.i < 0)))
  }
  const tools = h('div', { class: 'row saved-filter' }, filter, count)
  show()

  return {
    title: t('saved.title'),
    banner: h('div', { class: 'wrap banner' }, h('h1', { tabindex: '-1' }, t('saved.title'))),
    node: h('div', { class: 'wrap saved' }, tools, results, accountHint(app))
  }
}
