import { h, fill, icon, download, fullscreenButton, toast, typeset } from '../dom.js'
import { t, num, getLang } from '../i18n.js'
import { loadHymnal } from '../data.js'
import { fold, words } from '../text.js'
import { forms, isStopWord, themeOf } from '../lexicon.js'
import { hymnalLink, hymnLink, searchLink, homeLink } from '../links.js'
import { wordCloud, cloudImage } from '../cloud.js'
import { favouriteButton, shareButton, notes, missing, hymnTitle } from './parts.js'

const THEME_ORDER = ['names', 'nature', 'virtues', 'work']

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

function hymnList (key, hymns) {
  // For English readers, where only some hymns are translated: which ones.
  const marksEnglish = getLang() === 'en' && hymns.some(x => !x.en)
  const items = hymns.map((x, i) => ({
    text: ` ${x.n} ${fold(x.t)}`,
    node: h('li', null, h('a', { class: 'line', href: hymnLink(key, i) },
      h('span', { class: 'line-n' }, x.n),
      h('span', { lang: 'pt-BR' }, hymnTitle(x.t, x.n)),
      !x.pt.length && !x.en && h('small', null, t('hymnal.noText')),
      marksEnglish && x.en && h('small', { class: 'line-en' }, t('hymn.en'))
    ))
  }))
  const list = h('ol', { class: 'hymns', role: 'list' }, items.map(x => x.node))
  const none = h('p', { class: 'small', hidden: true }, t('hymnal.none'))
  const long = hymns.length > 24
  const all = long && h('button', {
    class: 'btn more',
    type: 'button',
    onclick: () => {
      const next = items.find(x => x.node.offsetParent === null)
      list.classList.add('is-all')
      all.hidden = true
      if (next) next.node.firstChild.focus({ preventScroll: true })
    }
  }, t('hymnals.all', hymns.length))
  const filter = long && h('input', {
    id: 'hymn-filter',
    type: 'search',
    placeholder: t('hymnal.filter'),
    'aria-label': t('hymnal.filter'),
    oninput: e => {
      const typed = fold(e.target.value).split(' ').filter(Boolean)
      let found = 0
      items.forEach(x => {
        // A number typed in full means that number, not every one starting with it.
        const on = typed.every(word => (/^\d+$/.test(word) ? x.text.includes(` ${word} `) : x.text.includes(` ${word}`)))
        x.node.hidden = !on
        if (on) found += 1
      })
      list.classList.toggle('is-filtered', typed.length > 0)
      all.hidden = typed.length > 0 || list.classList.contains('is-all')
      none.hidden = found > 0
    }
  })
  return h('section', { class: 'band', id: 'hinos' }, h('div', { class: 'wrap' },
    h('div', { class: 'head' }, h('h2', null, t('hymnal.hymns')), filter),
    list, none, all
  ))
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

function cloudSection (key, hymnal, data) {
  const counted = countWords(data.hymns)
  const enough = data.apart.length >= 12
  const state = { mode: enough ? 'apart' : 'common', count: window.innerWidth < 768 ? 40 : 80, stop: false }

  const findIn = finder(data.hymns)
  const items = () => {
    const list = state.mode === 'apart'
      ? data.apart.slice(0, state.count).map(([word, , weight]) => ({ word, weight, n: findIn(word) }))
      : mostPresent(counted, findIn, state).map(x => ({ ...x, weight: x.n }))
    return list.map(({ word, weight, n }) => ({
      word, weight, theme: themeOf(word), href: searchLink(word, key), label: t('cloud.word', { word, n })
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

  const file = fold(hymnal.t).replace(/ /g, '-')
  const saveImage = async () => {
    const css = window.getComputedStyle(holder)
    const color = name => css.getPropertyValue(name).trim()
    const blob = await cloudImage(items(), {
      title: hymnal.t,
      subtitle: `${hymnal.p} · ${t(`cloud.${state.mode}`)}`,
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

/** Which theme this hymnal sings about more than the others, in words and in bars. */
function themeCard ({ index }, data) {
  const average = index.average.themes
  const lead = THEME_ORDER
    .map(theme => ({ theme, ratio: data.themes[theme] / average[theme] }))
    .sort((a, b) => b.ratio - a.ratio)[0]
  const top = Math.max(...THEME_ORDER.flatMap(x => [data.themes[x], average[x]])) * 1.06
  return h('section', { class: 'card' },
    h('h3', null, lead.ratio > 1.12 ? t(`themes.more.${lead.theme}`) : t('themes.same')),
    h('ul', { class: 'meters', role: 'list' }, THEME_ORDER.map(theme => {
      const value = t('themes.value', { here: num(data.themes[theme], 1), average: num(average[theme], 1) })
      return h('li', { class: `t-${theme}`, title: value },
        h('span', null, t(`theme.${theme}`)),
        h('b', null, num(data.themes[theme], 1)),
        h('span', { class: 'meter', role: 'img', 'aria-label': value },
          h('i', { vars: { width: `${(100 * data.themes[theme]) / top}%` } }),
          h('em', { vars: { left: `${(100 * average[theme]) / top}%` } })
        )
      )
    })),
    h('p', { class: 'small' }, t('themes.note'))
  )
}

function nearCard ({ index }, data) {
  if (!data.near.length) return null
  return h('section', { class: 'card' },
    h('h3', null, t('near.title')),
    h('ul', { class: 'near', role: 'list' }, data.near.map(([i, shared]) => h('li', null,
      h('a', { href: hymnalLink(index.hymnals[i].k), lang: 'pt-BR' }, h('b', null, typeset(index.hymnals[i].t)), h('span', null, index.hymnals[i].p)),
      h('small', null, t('shared', shared.join(', ')))
    )))
  )
}

function numbersCard ({ index }, key, data) {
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
    data.variety > 0 && h('p', { class: 'small' }, t('numbers.varietyNote', num(index.average.variety)))
  )
}

export async function hymnalView (app, { key }) {
  const hymnal = app.index.hymnals.find(x => x.k === key)
  if (!hymnal) return missing()
  const data = await loadHymnal(key)
  const translated = data.hymns.filter(x => x.en && x.pt.length).length

  return {
    title: hymnal.t,
    banner: h('div', { class: 'wrap banner' },
      h('p', { class: 'crumbs' }, h('a', { href: homeLink('hinarios') }, icon('left', 18), t('nav.hymnals'))),
      h('h1', { lang: 'pt-BR', tabindex: '-1' }, typeset(hymnal.t)),
      h('p', { class: 'banner-who' }, hymnal.p),
      h('p', { class: 'banner-facts' }, t('count.hymns', hymnal.n), translated > 0 && `, ${translated === hymnal.n ? t('count.allTranslated') : t('count.translated', translated)}`),
      h('div', { class: 'row' },
        h('a', { class: 'btn btn-moon', href: hymnLink(key, 0) }, t('hymnal.start')),
        favouriteButton(app, key),
        shareButton(`${hymnal.t} · ${hymnal.p}`),
        data.source && h('a', { class: 'btn', href: data.source, rel: 'noopener' }, t('hymnal.source'), icon('out', 16))
      )
    ),
    node: h('div', null,
      hymnList(key, data.hymns),
      h('section', { class: 'band band-soft', id: 'palavras' }, h('div', { class: 'wrap' },
        h('div', { class: 'head' }, h('h2', null, t('hymnal.words'))),
        h('div', { class: 'split' }, cloudSection(key, hymnal, data), h('div', { class: 'stack' }, themeCard(app, data), nearCard(app, data)))
      )),
      h('section', { class: 'band' }, h('div', { class: 'wrap pair' }, numbersCard(app, key, data), notes(app, key)))
    )
  }
}
