// The corpus as a whole: what passes from one hymnal to another, how the hymns rhyme and
// who they speak to, and where each hymnal and person stands.
import { h, fill, icon, rich, typeset } from '../dom.js'
import { t, num, getLang } from '../i18n.js'
import { loadStudy, loadPeople, loadSky } from '../data.js'
import { written } from '../lexicon.js'
import { MEASURES } from '../stats.js'
import { hymnalLink, personLink, searchLink, wordLink, compareLink, peopleLink, homeLink, joinLink, skyLink } from '../links.js'
import { barList, curve, scatter, tableView } from '../charts.js'
import { whose } from './parts.js'

const VOICES = ['eu', 'nos', 'vos', 'tu', 'voce']
const PERCENT = new Set(['eu', 'nos', 'vos', 'shared'])
const decimals = name => (['names', 'nature', 'virtues', 'work'].includes(name) ? 1 : 0)
export const showMeasure = (name, value) => `${num(value, decimals(name))}${PERCENT.has(name) ? '%' : ''}`

const part = (id, title, note, ...content) => h('section', { class: 'band study-part', id }, h('div', { class: 'wrap' },
  h('div', { class: 'head' }, h('div', null, h('h2', null, title), note && h('p', null, note))), content))

function verses ({ verses: list }, { shared }) {
  return part('versos', t('study.verses', num(shared)), t('study.versesNote'),
    h('div', { class: 'wide-bars' }, barList(list.map(([text, hymns, people]) => ({
      label: typeset(text),
      value: people,
      text: t('count.people', people),
      href: searchLink(`"${text}"`),
      tip: [t('count.hymns', hymns), t('count.people', people)]
    })), { first: 12 })))
}

function rhymes ({ rhymes: list }) {
  const pair = ([a, b]) => `${written(a)} – ${written(b)}`
  return part('rimas', t('study.rhymes', pair(list[0])), t('study.rhymesNote'),
    h('div', { class: 'wide-bars' }, barList(list.map(x => ({
      label: pair(x),
      value: x[2],
      href: wordLink(x[1]),
      tip: [t('count.hymns', x[2]), t('count.people', x[3])]
    })), { first: 16 })))
}

function voices ({ voices: heard }) {
  return part('vozes', t('study.voices', num(heard.eu)), t('study.voicesNote'),
    h('ul', { class: 'voices', role: 'list' }, VOICES.map(name => h('li', null,
      h('b', { lang: 'pt-BR' }, t(`voice.${name}`)),
      h('span', { class: 'bar-line t-study', 'aria-hidden': 'true' }, h('i', { vars: { width: `${heard[name]}%` } })),
      h('span', { class: 'bar-n' }, `${num(heard[name])}%`),
      h('small', null, t(`voice.${name}Words`))))))
}

function vocabulary ({ coverage }) {
  const { distinct, once, curve: points } = coverage
  const at = n => points.find(([x]) => x === n)
  return part('vocabulario', t('study.words', num(Math.round(at(100)[1]))),
    t('study.wordsNote', { distinct: num(distinct), once: num(once), most: num(Math.round(at(300)[1])) }),
    curve(points, {
      label: t('study.wordsLabel'),
      describe: ([n, share]) => [`${num(share, 1)}%`, t('study.wordsAt', n)],
      marks: [at(100), at(300), at(1000)].map(([n, share]) => [n, Math.round(share)])
    }),
    h('p', { class: 'small axis-note' }, t('study.wordsAxis')),
    tableView([t('study.wordsColumn'), t('study.shareColumn')],
      points.filter(([n]) => [20, 40, 100, 200, 300, 500, 700, 1000].includes(n)).map(([n, share]) => [num(n), `${num(share, 1)}%`])))
}

/** How often each criterion of the constellation knows a hymnal by half of it. */
function criteria ({ tested }) {
  const list = Object.entries(tested).sort((a, b) => b[1].share - a[1].share)
  return part('criterios', t('study.criteria', t(`sky.by.${list[0][0]}`).toLowerCase()), t('study.criteriaNote', list[0][1].halves),
    h('div', { class: 'wide-bars' }, barList(list.map(([name, { share }]) => ({
      label: t(`sky.by.${name}`),
      small: t(`sky.why.${name}`),
      lang: getLang() === 'en' ? 'en' : 'pt-BR',
      value: share,
      text: `${num(share)}%`,
      href: skyLink(name)
    })), { most: 100 })))
}

/** Hymnals or people on two measures of the reader's choice. */
function explorer ({ index }, { measures }, { people }) {
  const groups = {
    hymnals: index.hymnals.map((x, i) => ({ name: typeset(x.t), sub: whose(x), href: hymnalLink(x.k), m: measures[i] })),
    people: people.map(x => ({ name: x.t, sub: t('count.hymns', x.n), href: personLink(x.k), m: x.n >= 10 ? x.m : null }))
  }
  Object.keys(groups).forEach(kind => { groups[kind] = groups[kind].filter(x => x.m) })
  const state = { kind: 'hymnals', x: 'variety', y: 'names' }
  const holder = h('div')
  const axis = name => ({ name: t(`measure.${name}`), format: v => showMeasure(name, v), tick: v => `${num(v, Number.isInteger(v) ? 0 : 1)}${PERCENT.has(name) ? '%' : ''}` })
  const pick = which => h('select', { onchange: e => { state[which] = e.target.value; draw() } },
    MEASURES.map(name => h('option', { value: name, selected: state[which] === name }, t(`measure.${name}`))))
  const kinds = h('div', { class: 'seg', role: 'group', 'aria-label': t('sky.kinds') }, ['hymnals', 'people'].map(kind =>
    h('button', { type: 'button', 'data-kind': kind, onclick: () => { state.kind = kind; draw() } }, t(`sky.${kind}`))))

  function draw () {
    const at = [MEASURES.indexOf(state.x), MEASURES.indexOf(state.y)]
    const list = groups[state.kind]
    kinds.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.kind === state.kind)))
    fill(holder,
      scatter({ points: list.map(p => ({ ...p, x: p.m[at[0]], y: p.m[at[1]] })), x: axis(state.x), y: axis(state.y), label: t(`study.map.${state.kind}`) }),
      h('p', { class: 'small' }, t(`study.places.${state.kind}`)),
      tableView([t(`sky.${state.kind}`), ...MEASURES.map(name => t(`measure.${name}`))],
        list.map(p => [h('a', { href: p.href, lang: 'pt-BR' }, p.name), ...p.m.map((v, i) => showMeasure(MEASURES[i], v))])))
  }
  draw()
  return part('mapa', t('study.map'), t('study.mapNote'),
    h('div', { class: 'row chart-tools' }, kinds,
      h('label', { class: 'field' }, t('study.x'), pick('x')),
      h('label', { class: 'field' }, t('study.y'), pick('y'))),
    holder)
}

export async function studyView (app) {
  const [study, everyone, sky] = await Promise.all([loadStudy(), loadPeople(), loadSky()])
  const { totals, findings } = app.index
  return {
    title: t('nav.study'),
    banner: h('div', { class: 'wrap banner' },
      h('h1', { tabindex: '-1' }, t('study.title')),
      h('p', { class: 'banner-who' }, t('study.lead', totals)),
      h('div', { class: 'row' },
        h('a', { class: 'btn btn-moon', href: compareLink() }, t('find.compare')),
        h('a', { class: 'btn', href: peopleLink }, t('people.title')),
        h('a', { class: 'btn', href: joinLink }, t('asks.study')),
        h('a', { class: 'btn', href: homeLink('constelacao') }, t('nav.sky')))),
    node: h('div', { class: 'study' },
      verses(study, findings),
      criteria(sky),
      explorer(app, study, everyone),
      rhymes(study),
      voices(study),
      vocabulary(study),
      h('section', { class: 'band' }, h('div', { class: 'wrap' },
        h('p', { class: 'small topic-note' }, rich(t('study.method')), ' ', icon('right', 14)))))
  }
}
