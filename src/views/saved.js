import { h, typeset } from '../dom.js'
import { t } from '../i18n.js'
import { loadHymnal } from '../data.js'
import { hymnalLink, hymnLink, readId } from '../links.js'
import { favouriteButton, accountHint, hymnTitle } from './parts.js'

export async function savedView (app) {
  const { hymnals } = app.index
  const ids = [...new Set([...app.saved.favorites(), ...Object.keys(app.saved.notes())])]

  const items = await Promise.all(ids.map(async id => {
    const { key, i } = readId(id)
    const hi = hymnals.findIndex(x => x.k === key)
    const hymnal = hymnals[hi]
    // A hymnal that left the site keeps its line, so a note is never lost.
    if (!hymnal) return { id, hi: hymnals.length, i, title: key, from: '' }
    if (i < 0) return { id, hi, i, title: hymnal.t, from: hymnal.p, link: hymnalLink(key) }
    const hymn = (await loadHymnal(key)).hymns[i]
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
        favouriteButton(app, x.id)
      ),
      note && h('p', { class: 'kept-note' }, note)
    )
  }
  const section = (title, list) => list.length > 0 &&
    h('section', null, h('h2', null, title), h('ul', { class: 'results', role: 'list' }, list.map(row)))

  return {
    title: t('saved.title'),
    banner: h('div', { class: 'wrap banner' }, h('h1', { tabindex: '-1' }, t('saved.title'))),
    node: h('div', { class: 'wrap saved' },
      !items.length && h('p', { class: 'lead' }, t('saved.empty')),
      section(t('saved.hymns'), items.filter(x => x.i >= 0)),
      section(t('saved.hymnals'), items.filter(x => x.i < 0)),
      accountHint(app)
    )
  }
}
