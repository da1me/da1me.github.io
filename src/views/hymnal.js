import { h, fill, icon, download, fullscreenButton, rich, toast, typeset } from '../dom.js'
import { t, num, getLang } from '../i18n.js'
import { loadHymnal } from '../data.js'
import { fold, words } from '../text.js'
import { forms, isStopWord, themeOf, themeOfEnglish, written } from '../lexicon.js'
import { hymnalLink, hymnLink, searchLink, homeLink, compareLink, inOrder } from '../links.js'
import { strip } from '../charts.js'
import { hymnList } from './hymnList.js'
import { notes } from './notes.js'
import { LIKENESS } from './sky.js'
import { toLvr } from '../lvr.js'
import { wordCloud, cloudImage } from '../cloud.js'
import { favouriteButton, shareButton, missing, hymnTitle, personName, themeMeters, whose } from './parts.js'

/** Every word of the hymnal: how often it is sung and in how many hymns. */
function countWords (hymns) {
  const all = new Map()
  hymns.forEach(x => {
    const here = new Set()
    x.pt.forEach(s => words(s).forEach(w => {
      const entry = all.get(w) || { word: w, times: 0, hymns: 0 }
      entry.times += 1
      if (!here.has(w)) entry.hymns += 1
      here.add(w)
      all.set(w, entry)
    }))
  })
  return [...all.values()].sort((a, b) => b.hymns - a.hymns || b.times - a.times || a.word.localeCompare(b.word))
}

/**
 * In how many hymns a word is found, counted as the search does (plurals and the
 * title included), so the number shown is the number the link leads to.
 */
function finder (hymns) {
  const sung = hymns.map(x => new Set(fold(`${x.t} ${x.pt.join(' ')}`).split(' ')))
  return word => {
    const parts = fold(word).split(' ').map(forms)
    return sung.filter(here => parts.every(list => list.some(form => here.has(form)))).length
  }
}

/** The words in most hymns, with "flores" counted under "flor". */
function mostPresent (counted, findIn, { count, stop }) {
  const list = counted.filter(x => stop || !isStopWord(x.word))
  const known = new Set(list.map(x => x.word))
  const isPlural = word => [word.slice(0, -1), word.slice(0, -2)]
    .some(single => known.has(single) && forms(single).includes(word))
  return list.slice(0, count * 2)
    .filter(x => !isPlural(x.word))
    .map(x => ({ word: x.word, n: findIn(x.word) }))
    .sort((a, b) => b.n - a.n)
    .slice(0, count)
}

function csv (list) {
  const quote = v => `"${String(v).replace(/"/g, '""')}"`
  const rows = [t('cloud.columns'), ...list.map(x => [
    x.word, x.times, x.hymns, themeOf(x.word) ? t(`theme.${themeOf(x.word)}`) : '', isStopWord(x.word) ? t('cloud.yes') : ''
  ])]
  // Spreadsheets set to Portuguese expect semicolons.
  const between = getLang() === 'en' ? ',' : ';'
  return new Blob([`\ufeff${rows.map(r => r.map(quote).join(between)).join('\r\n')}`], { type: 'text/csv;charset=utf-8' })
}

/** What downloads of this hymnal are called. */
const fileName = hymnal => fold(hymnal.t).replace(/ /g, '-')

/** Hymnals whose chords someone has written down. */
const CHORDS = new Set(['cruzeirinho-mestre-irineu'])

/** The hymnal as a file for O Livro da Floresta, and what else it is good for. */
const takeAway = (hymnal, data) => h('div', { class: 'small' },
  h('p', { class: 'take' },
    h('button', {
      class: 'btn',
      type: 'button',
      onclick: () => download(new Blob([JSON.stringify(toLvr(hymnal, data), null, 2)], { type: 'application/json' }), `${fileName(hymnal)}.lvr`)
    }, icon('keep'), t('hymnal.lvr')),
    h('span', null, rich(t('hymnal.lvrNote')))),
  h('p', { class: 'take-more' }, rich(t('hymnal.print'))),
  CHORDS.has(hymnal.k) && h('p', { class: 'take-more' }, rich(t(`hymnal.chords.${hymnal.k}`))))

function cloudSection (key, hymnal, data) {
  const counted = countWords(data.hymns)
  const enough = data.apart.length >= 12
  const state = { mode: enough ? 'apart' : 'common', count: window.innerWidth < 768 ? 40 : 80, stop: false }

  const findIn = finder(data.hymns)
  const theme = word => themeOf(word) || (hymnal.l === 'en' ? themeOfEnglish(word) : '')
  const items = () => {
    const list = state.mode === 'apart'
      ? data.apart.slice(0, state.count).map(([word, , weight]) => ({ word, weight, n: findIn(word) }))
      : mostPresent(counted, findIn, state).map(x => ({ ...x, weight: x.n }))
    return list.map(({ word, weight, n }) => ({
      word: written(word), weight, theme: theme(word), href: searchLink(word, key), label: t('cloud.word', { word: written(word), n })
    }))
  }

  const holder = h('div', { class: 'cloud-box' })
  const note = h('p', { class: 'small' })
  const stop = h('label', { class: 'check' },
    h('input', { type: 'checkbox', onchange: e => { state.stop = e.target.checked; draw() } }), t('cloud.stop'))
  const tab = mode => h('button', {
    type: 'button',
    'aria-pressed': 'false',
    'data-mode': mode,
    onclick: () => { state.mode = mode; draw() }
  }, t(`cloud.${mode}`))
  const tabs = h('div', { class: 'seg', role: 'group', 'aria-label': t('hymnal.words') }, tab('apart'), tab('common'))

  function draw () {
    fill(holder, wordCloud(items()))
    note.textContent = t(`cloud.${state.mode}Note`)
    stop.hidden = state.mode !== 'common'
    tabs.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === state.mode)))
  }

  const file = fileName(hymnal)
  const saveImage = async () => {
    const css = window.getComputedStyle(holder)
    const color = name => css.getPropertyValue(name).trim()
    const blob = await cloudImage(items(), {
      title: hymnal.t,
      subtitle: `${whose(hymnal)} · ${t(`cloud.${state.mode}`)}`,
      colors: {
        background: color('--bg'),
        ink: color('--ink'),
        muted: color('--ink-2'),
        names: color('--c-names'),
        nature: color('--c-nature'),
        virtues: color('--c-virtues')
      }
    })
    if (blob) download(blob, `${file}-palavras.png`)
    else toast(t('account.error.default'))
  }

  const box = h('div', { class: 'cloud-card' })
  const amount = h('select', { id: 'cloud-count', onchange: e => { state.count = Number(e.target.value); draw() } },
    [20, 40, 80, 120].map(n => h('option', { value: n, selected: n === state.count }, num(n))))
  box.append(
    h('div', { class: 'cloud-top' }, enough && tabs, h('span', { class: 'grow' }), fullscreenButton(box)),
    note,
    holder,
    h('ul', { class: 'legend', role: 'list' },
      ['names', 'nature', 'virtues', 'other'].map(theme => h('li', { class: `t-${theme}` }, h('i'), t(`theme.${theme}`)))),
    h('details', { class: 'options' }, h('summary', null, t('cloud.options')),
      h('div', { class: 'options-in' },
        h('label', { class: 'field' }, t('cloud.count'), amount),
        stop,
        h('button', { class: 'btn', type: 'button', onclick: saveImage }, t('cloud.image')),
        h('button', { class: 'btn', type: 'button', onclick: () => download(csv(counted), `${file}-palavras.csv`) }, t('cloud.table'))
      ))
  )
  draw()
  return box
}

/**
 * Where along the hymnal its own words are sung. Hymnals tend to follow the order in which
 * the hymns were received, so this shows what came early, late or all the way.
 */
function course (key, data) {
  const order = inOrder(data)
  const sung = order.map(i => new Set(fold(data.hymns[i].pt.concat(data.hymns[i].en || []).join(' ')).split(' ')))
  const rows = data.apart.map(([word]) => {
    const wanted = fold(word).split(' ').map(forms)
    return { word, at: order.flatMap((_, at) => (wanted.every(list => list.some(form => sung[at].has(form))) ? [at] : [])) }
  }).filter(x => x.at.length > 2).slice(0, 10)
  if (order.length < 12 || rows.length < 3) return null
  const name = at => {
    const x = data.hymns[order[at]]
    return [hymnTitle(x.t, x.n), t('course.at', x.n)]
  }
  return h('section', { class: 'band', id: 'percurso' }, h('div', { class: 'wrap' },
    h('div', { class: 'head' }, h('div', null, h('h2', null, t('course.title')), h('p', null, t('course.note')))),
    h('ul', { class: 'course', role: 'list' }, rows.map(({ word, at }) => h('li', null,
      h('a', { href: searchLink(word, key), lang: 'pt-BR' }, written(word)),
      strip({
        at,
        total: order.length,
        name,
        open: x => { window.location.hash = hymnLink(key, order[x]) },
        label: t('course.label', { word, n: at.length, first: data.hymns[order[at[0]]].n, last: data.hymns[order[at[at.length - 1]]].n })
      }),
      h('span', { class: 'bar-n' }, num(at.length))))),
    h('p', { class: 'course-ends', 'aria-hidden': 'true' }, h('span', null, t('course.first')), h('span', null, t('course.last')))
  ))
}

/** Where a collection takes its hymns from. */
function sourcesCard ({ index }, data) {
  if (!data.from) return null
  return h('section', { class: 'card' },
    h('h3', null, t('from.title')),
    h('ul', { class: 'near', role: 'list' }, data.from.map(([i, n]) => h('li', null,
      h('a', { href: hymnalLink(index.hymnals[i].k), lang: 'pt-BR' }, h('b', null, typeset(index.hymnals[i].t)), h('span', null, whose(index.hymnals[i]))),
      h('small', null, t('count.hymns', n)))))
  )
}

function nearCard ({ index }, key, data) {
  if (!data.near.length) return null
  return h('section', { class: 'card' },
    h('h3', null, t('near.title')),
    h('ul', { class: 'near', role: 'list' }, data.near.map(([i, shared, agree]) => h('li', null,
      h('a', { href: hymnalLink(index.hymnals[i].k), lang: 'pt-BR' }, h('b', null, typeset(index.hymnals[i].t)), h('span', null, whose(index.hymnals[i]))),
      h('small', null, t('shared', shared.map(written).join(', ')),
        agree > 1 && ` · ${t('sky.agree', { n: agree, of: LIKENESS.length })}`, ' ',
        h('a', { class: 'link', href: compareLink(key, index.hymnals[i].k) }, t('near.compare')))
    )))
  )
}

function numbersCard ({ index }, key, data) {
  // Portuguese has more forms of each word, so the average says nothing of a hymnal in English.
  const english = index.hymnals.find(x => x.k === key).l === 'en'
  const row = (label, value) => h('div', null, h('dt', null, label), h('dd', null, value))
  const hymn = ([i, n]) => [h('a', { href: hymnLink(key, i), lang: 'pt-BR' }, typeset(data.hymns[i].t)), ` (${t('count.words', n)})`]
  return h('section', { class: 'card' },
    h('h3', null, t('numbers.title')),
    h('dl', { class: 'numbers' },
      row(t('numbers.words'), num(data.words)),
      row(t('numbers.distinct'), num(data.distinct)),
      data.variety > 0 && row(t('numbers.variety'), num(data.variety)),
      row(t('numbers.longest'), hymn(data.longest)),
      row(t('numbers.shortest'), hymn(data.shortest))
    ),
    data.variety > 0 && !english && h('p', { class: 'small' }, t('numbers.varietyNote', num(index.average.variety)))
  )
}

export async function hymnalView (app, { key }) {
  const hymnal = app.index.hymnals.find(x => x.k === key)
  if (!hymnal) return missing()
  const data = await loadHymnal(key)
  const translated = data.hymns.filter(x => x.en && x.pt.length).length
  const list = hymnList(key, data, takeAway(hymnal, data))

  return {
    title: hymnal.t,
    banner: h('div', { class: 'wrap banner' },
      h('p', { class: 'crumbs' }, h('a', { href: homeLink('hinarios') }, icon('left', 18), t('nav.hymnals'))),
      h('h1', { lang: 'pt-BR', tabindex: '-1' }, typeset(hymnal.t)),
      h('p', { class: 'banner-who' }, hymnal.p ? personName(data.who, hymnal.p) : whose(hymnal)),
      h('p', { class: 'banner-facts' },
        h('button', { class: 'link', type: 'button', onclick: () => list.scrollIntoView() }, t('count.hymns', hymnal.n)), translated > 0 && `, ${translated === hymnal.n ? t('count.allTranslated') : t('count.translated', translated)}`),
      h('div', { class: 'row' },
        h('a', { class: 'btn btn-moon', href: hymnLink(key, inOrder(data)[0]) }, t('hymnal.start')),
        favouriteButton(app, key),
        shareButton(`${hymnal.t} · ${whose(hymnal)}`),
        h('a', { class: 'btn', href: compareLink(key) }, t('person.compare')),
        data.source && h('a', { class: 'btn', href: data.source, rel: 'noopener' }, t('hymnal.source'), icon('out', 16))
      )
    ),
    node: h('div', null,
      h('section', { class: 'band band-soft', id: 'palavras' }, h('div', { class: 'wrap' },
        h('div', { class: 'head' }, h('h2', null, t('hymnal.words'))),
        h('div', { class: 'split' }, cloudSection(key, hymnal, data), h('div', { class: 'stack' },
          h('section', { class: 'card' }, themeMeters(app.index.average.themes, data.themes)),
          nearCard(app, key, data), sourcesCard(app, data)))
      )),
      course(key, data),
      list,
      h('section', { class: 'band' }, h('div', { class: 'wrap pair' }, numbersCard(app, key, data), notes(app, key)))
    )
  }
}
