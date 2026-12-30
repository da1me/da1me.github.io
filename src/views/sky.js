// The constellations of hymnals, people and words, one at a time, each by several criteria.
import { h, fill, rich, typeset, store } from '../dom.js'
import { t, getLang } from '../i18n.js'
import { loadSky, loadSkies } from '../data.js'
import { glossOf, written } from '../lexicon.js'
import { hymnalLink, personLink, wordLink } from '../links.js'
import { constellation } from '../constellation.js'
import { whose } from './parts.js'

/** What stars can be brought together by. The first of each comes in sky.json. */
export const LIKENESS = ['sings', 'words', 'small', 'endings', 'verses', 'topics']
const BY = {
  hymnals: LIKENESS,
  people: [...LIKENESS, 'offered'],
  words: ['stanza', 'use', 'rhyme']
}
const KINDS = Object.keys(BY)

const common = names => t('shared', names.join(', '))
const inWords = list => common(list.map(written))
/** What two stars share, by each criterion, as a sentence. */
const SHARE = {
  sings: inWords,
  words: inWords,
  small: inWords,
  endings: list => t('sky.share.endings', list.map(written)),
  verses: ([n, verse]) => t('sky.share.verses', { n, verse: typeset(verse) }),
  topics: ids => common(ids.map(id => t(`topic.${id}`))),
  offered: ([gave, got], isFirst) => t('sky.share.offered', isFirst ? { gave, got } : { gave: got, got: gave }),
  stanza: n => t('sky.together', n),
  use: () => '',
  rhyme: n => t('sky.share.rhyme', n)
}

const STARS = {
  hymnals: ({ index }) => ({
    stars: index.hymnals.map(x => ({ name: typeset(x.t), about: `${whose(x)} · ${t('count.hymns', x.n)}`, size: x.n, href: hymnalLink(x.k) })),
    start: index.hymnals.findIndex(x => x.k === 'o-cruzeiro-mestre-irineu')
  }),
  people: (app, nodes) => ({
    stars: nodes.map(([k, name, n]) => ({ name, about: t('count.hymns', n), size: n, href: personLink(k) })),
    start: nodes.findIndex(([k]) => k === 'mestre-irineu')
  }),
  words: (app, nodes) => ({
    stars: nodes.map(([word, n, theme]) => ({
      name: written(word),
      about: [getLang() === 'en' && glossOf(word), t('count.hymns', n)].filter(Boolean).join(' · '),
      size: n,
      href: wordLink(word),
      theme: theme || 'other'
    })),
    start: Math.max(nodes.findIndex(([word]) => word === 'firmeza'), nodes.findIndex(([word]) => word === 'amor'))
  })
}

/** `wanted` is a criterion that the address asks for. */
export function sky (app, wanted) {
  const kept = store.get('aeterni-sky')
  let kind = KINDS.includes(kept) ? kept : KINDS[0]
  const by = Object.fromEntries(KINDS.map(name => [name, BY[name][0]]))
  const title = h('h2')
  const note = h('p')
  const holder = h('div', { class: 'sky-holder' })
  const built = {}
  const tabs = h('div', { class: 'seg', role: 'group', 'aria-label': t('sky.kinds') }, KINDS.map(name => h('button', {
    type: 'button',
    'data-kind': name,
    onclick: () => {
      // Hymnals and people have criteria in common: stay with the one chosen.
      if (BY[name].includes(by[kind])) by[name] = by[kind]
      kind = name
      store.set('aeterni-sky', kind)
      show()
    }
  }, t(`sky.${name}`))))
  const criteria = h('div', { class: 'chips facets sky-by', role: 'group', 'aria-label': t('sky.by') })
  const tested = h('p', { class: 'small sky-test' })

  function paintCriteria () {
    if (criteria.dataset.kind !== kind) {
      criteria.dataset.kind = kind
      fill(criteria, h('span', { 'aria-hidden': 'true' }, t('sky.by')), BY[kind].map(name => h('button', {
        class: 'chip',
        type: 'button',
        'data-by': name,
        // By the time it is pressed, the map is often here.
        onpointerenter: () => { loadSkies().catch(() => { /* reported when it is chosen */ }) },
        onclick: () => {
          by[kind] = name
          show()
        }
      }, t(`sky.by.${name}`))))
    }
    criteria.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.by === by[kind])))
  }

  async function show () {
    const [what, criterion] = [kind, by[kind]]
    title.textContent = t(`sky.title.${criterion}`, kind)
    note.textContent = `${t(`sky.star.${kind}`)} ${t(`sky.why.${criterion}`)}`
    tabs.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.kind === kind)))
    paintCriteria()
    try {
      const data = await loadSky()
      const map = criterion === BY[what][0] ? data[what] : (await loadSkies())[what][criterion]
      if (what !== kind || criterion !== by[kind]) return
      // Most criteria move the same stars. The words that rhyme are others.
      const name = map.nodes ? `${what}.${criterion}` : what
      const id = criterion === BY[what][0] ? what : name
      built[id] = built[id] || constellation({ kind: what, ...STARS[what](app, map.nodes || data[what].nodes) })
      if (holder.firstChild !== built[id]) fill(holder, built[id])
      built[id].show({
        map,
        share: SHARE[criterion],
        near: t(`sky.near.${criterion}`),
        none: t(['verses', 'offered'].includes(criterion) ? `sky.none.${criterion}` : 'sky.none.few'),
        line: t(`sky.by.${criterion}`),
        of: what === 'words' ? 0 : LIKENESS.length
      })
      const test = what === 'hymnals' && data.tested[criterion]
      tested.hidden = !test
      if (test) fill(tested, rich(t('sky.test', test.share)))
    } catch (err) {
      console.warn('Could not load the constellation:', err)
      fill(holder, h('p', null, t('load.failed'), ' ', h('button', { class: 'link', type: 'button', onclick: show }, t('load.retry'))))
    }
  }

  /** Go to a criterion, such as the one in the address. */
  function choose (name) {
    const [what] = [kind, ...KINDS].filter(k => BY[k].includes(name))
    if (!what) return null
    kind = what
    by[kind] = name
    return show()
  }

  return {
    ready: choose(wanted) || show(),
    choose,
    section: h('section', { class: 'band night-band sky', id: 'constelacao' }, h('div', { class: 'wrap' },
      h('div', { class: 'head' }, h('div', null, title, note), tabs),
      criteria,
      holder,
      tested,
      h('ul', { class: 'legend sky-legend', role: 'list' }, ['names', 'nature', 'virtues', 'other'].map(theme =>
        h('li', { class: `t-${theme}` }, h('i'), t(`theme.${theme}`))))
    ))
  }
}
