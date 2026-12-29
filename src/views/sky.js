// The three constellations: hymnals, people and words, one at a time.
import { h, fill, typeset, store } from '../dom.js'
import { t } from '../i18n.js'
import { loadSky } from '../data.js'
import { glossOf, written } from '../lexicon.js'
import { hymnalLink, personLink, wordLink } from '../links.js'
import { constellation } from '../constellation.js'
import { whose } from './parts.js'

const KINDS = ['hymnals', 'people', 'words']
const shared = words => t('shared', words.map(written).join(', '))

const skies = {
  hymnals: ({ index }, { hymnals: map }) => ({
    map,
    stars: index.hymnals.map(x => ({ name: typeset(x.t), about: `${whose(x)} · ${t('count.hymns', x.n)}`, size: x.n, href: hymnalLink(x.k) })),
    start: index.hymnals.findIndex(x => x.k === 'o-cruzeiro-mestre-irineu'),
    share: shared,
    alone: i => map.from[i]
      ? t('sky.gathers', map.from[i].slice(0, 3).map(([h]) => typeset(index.hymnals[h].t)).join(', '))
      : t('sky.few')
  }),
  people: (app, { people: map }) => ({
    map,
    stars: map.nodes.map(([k, name, n]) => ({ name, about: t('count.hymns', n), size: n, href: personLink(k) })),
    start: map.nodes.findIndex(([k]) => k === 'mestre-irineu'),
    share: shared,
    alone: () => t('sky.few')
  }),
  words: (app, { words: map }) => ({
    map,
    stars: map.nodes.map(([word, n, theme]) => ({
      name: written(word),
      about: [document.documentElement.lang === 'en' && glossOf(word), t('count.hymns', n)].filter(Boolean).join(' · '),
      size: n,
      href: wordLink(word),
      theme: theme || 'other'
    })),
    start: map.nodes.findIndex(([word]) => word === 'firmeza'),
    share: n => t('sky.together', n),
    alone: () => t('sky.few')
  })
}

export function sky (app) {
  let kind = KINDS.includes(store.get('aeterni-sky')) ? store.get('aeterni-sky') : KINDS[0]
  const title = h('h2')
  const note = h('p')
  const holder = h('div', { class: 'sky-holder' })
  const built = {}
  const tabs = h('div', { class: 'seg', role: 'group', 'aria-label': t('sky.kinds') }, KINDS.map(name => h('button', {
    type: 'button',
    'data-kind': name,
    onclick: () => {
      kind = name
      store.set('aeterni-sky', kind)
      show()
    }
  }, t(`sky.${name}`))))

  async function show () {
    const wanted = kind
    title.textContent = t(`sky.title.${kind}`)
    note.textContent = t(`sky.sub.${kind}`)
    tabs.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.kind === kind)))
    try {
      const data = await loadSky()
      if (wanted !== kind) return
      built[kind] = built[kind] || constellation({ kind, ...skies[kind](app, data) })
      fill(holder, built[kind])
    } catch (err) {
      console.warn('Could not load the constellation:', err)
      fill(holder, h('p', null, t('load.failed'), ' ', h('button', { class: 'link', type: 'button', onclick: show }, t('load.retry'))))
    }
  }

  const ready = show()
  return {
    ready,
    section: h('section', { class: 'band night-band sky', id: 'constelacao' }, h('div', { class: 'wrap' },
      h('div', { class: 'head' }, h('div', null, title, note), tabs),
      holder,
      h('ul', { class: 'legend sky-legend', role: 'list' }, ['names', 'nature', 'virtues', 'other'].map(theme =>
        h('li', { class: `t-${theme}` }, h('i'), t(`theme.${theme}`))))
    ))
  }
}
