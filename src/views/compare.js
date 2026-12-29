// Two hymnals, or two people, side by side: the words that tell them apart, how each one
// sings, and the hymns where they come closest.
import { h, fill, icon, typeset } from '../dom.js'
import { t, num } from '../i18n.js'
import { loadStudy } from '../data.js'
import { openCorpus } from '../corpus.js'
import { written } from '../lexicon.js'
import { MEASURES, contrast, closestPairs } from '../stats.js'
import { hymnLink, hymnalLink, personLink, wordLink, compareLink, studyLink } from '../links.js'
import { withTip } from '../charts.js'
import { hymnTitle, whose } from './parts.js'
import { showMeasure } from './study.js'

const FIRST = ['p.mestre-irineu', 'p.padrinho-sebastiao']

export async function compareView (app, { a, b }) {
  const [corpus, { measures }] = await Promise.all([openCorpus(), loadStudy()])
  const { hymnals } = app.index
  const { people, main, docs, ofPerson } = corpus

  /** What an address names: { id, name, about, href, docs, m }, or undefined. */
  function side (id) {
    if (id.startsWith('p.')) {
      const at = people.findIndex(p => p.k === id.slice(2))
      if (at < 0) return undefined
      const { k, t: name, n, m } = people[at]
      return { id, name, about: t('count.hymns', n), href: personLink(k), docs: ofPerson(at), m }
    }
    const at = hymnals.findIndex(x => x.k === id)
    if (at < 0) return undefined
    const x = hymnals[at]
    return {
      id,
      name: typeset(x.t),
      about: `${whose(x)} · ${t('count.hymns', x.n)}`,
      href: hymnalLink(x.k),
      docs: docs.filter(doc => doc.h === at && doc.stanzas.length),
      m: measures[at]
    }
  }

  const left = side(a) || side(FIRST[0])
  const right = side(b) || side(FIRST.find(id => id !== left.id))
  const names = people.filter(p => p.n >= 5).sort((x, y) => x.t.localeCompare(y.t, 'pt-BR'))
  const books = hymnals.filter(x => x.n >= 5).sort((x, y) => x.t.localeCompare(y.t, 'pt-BR'))
  const chooser = (id, label, chosen, go) => h('label', { class: 'field' }, h('span', { class: 'sr' }, label), h('select', {
    id,
    onchange: e => { window.location.hash = go(e.target.value) }
  },
  h('optgroup', { label: t('sky.people') }, names.map(p => h('option', { value: `p.${p.k}`, selected: `p.${p.k}` === chosen.id }, p.t))),
  h('optgroup', { label: t('sky.hymnals') }, books.map(x => h('option', { value: x.k, selected: x.k === chosen.id }, typeset(x.t))))))

  const words = contrast(left.docs, right.docs)
  const share = (n, list) => (100 * n) / list.docs.length
  const top = Math.max(1, ...words.a.map(([, n]) => share(n, left)), ...words.b.map(([, , n]) => share(n, right)))
  /** The words one side sings more, each with a bar for either side. */
  const column = (own, other, list, tone, at) => h('section', { class: `card side-${tone}` },
    h('h2', null, t('compare.more', own.name)),
    list.length
      ? h('ul', { class: 'pairs-of-bars', role: 'list' }, list.map(x => {
        const [here, there] = [share(x[at], own), share(x[3 - at], other)]
        return h('li', null, withTip(h('a', { href: wordLink(x[0]) },
          h('span', { lang: 'pt-BR' }, written(x[0])),
          h('span', { class: 'two-bars', 'aria-hidden': 'true' },
            h('i', { class: 'own', vars: { width: `${((100 * here) / top).toFixed(1)}%` } }),
            h('i', { class: 'other', vars: { width: `${((100 * there) / top).toFixed(1)}%` } })),
          h('span', { class: 'bar-n' }, `${num(Math.round(here))}%`),
          h('span', { class: 'sr' }, t('compare.against', `${num(Math.round(there))}%`))),
        [`${num(Math.round(here))}% · ${num(Math.round(there))}%`, `${own.name} · ${other.name}`]))
      }))
      : h('p', { class: 'small' }, t('compare.alike')))

  const pairs = closestPairs(left.docs, right.docs, main)
  const hymn = doc => h('a', { href: hymnLink(hymnals[doc.h].k, doc.i), lang: 'pt-BR' },
    h('b', null, hymnTitle(doc.title, doc.n)), h('span', null, `${typeset(hymnals[doc.h].t)}, ${doc.n}`))
  const head = (x, tone) => h('th', { scope: 'col', class: `side-${tone}` }, h('i', { 'aria-hidden': 'true' }), h('a', { href: x.href, lang: 'pt-BR' }, x.name))
  const body = h('div')

  fill(body,
    h('section', { class: 'band' }, h('div', { class: 'wrap' },
      h('div', { class: 'head' }, h('div', null, h('h2', null, t('compare.words')), h('p', null, t('compare.wordsNote')))),
      h('ul', { class: 'legend compare-legend', role: 'list' },
        h('li', { class: 'side-a' }, h('i'), left.name), h('li', { class: 'side-b' }, h('i'), right.name)),
      h('div', { class: 'pair compare-pair' }, column(left, right, words.a, 'a', 1), column(right, left, words.b, 'b', 2)))),
    left.m && right.m && h('section', { class: 'band band-soft' }, h('div', { class: 'wrap' },
      h('div', { class: 'head' }, h('div', null, h('h2', null, t('compare.measures')), h('p', null, t('compare.measuresNote')))),
      h('div', { class: 'table-box' }, h('table', { class: 'compare-table' },
        h('thead', null, h('tr', null, h('td'), head(left, 'a'), head(right, 'b'))),
        h('tbody', null, MEASURES.map((name, k) => h('tr', null,
          h('th', { scope: 'row' }, t(`measure.${name}`)),
          [left, right].map(x => h('td', null, showMeasure(name, x.m[k])))))))))),
    pairs.length > 0 && h('section', { class: 'band' }, h('div', { class: 'wrap' },
      h('div', { class: 'head' }, h('div', null, h('h2', null, t('compare.hymns')), h('p', null, t('compare.hymnsNote')))),
      h('ul', { class: 'closest', role: 'list' }, pairs.map(x => h('li', null,
        hymn(x.a), hymn(x.b), h('small', null, t('shared', x.shared.map(written).join(', '))))))))
  )

  return {
    title: t('compare.title'),
    banner: h('div', { class: 'wrap banner' },
      h('p', { class: 'crumbs' }, h('a', { href: studyLink }, icon('left', 18), t('nav.study'))),
      h('h1', { tabindex: '-1' }, t('compare.title')),
      h('div', { class: 'row compare-tools' },
        chooser('compare-a', t('compare.first'), left, id => compareLink(id, right.id)),
        h('span', { 'aria-hidden': 'true' }, '×'),
        chooser('compare-b', t('compare.second'), right, id => compareLink(left.id, id)))),
    node: body
  }
}
