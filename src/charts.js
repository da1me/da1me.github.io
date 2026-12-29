// The charts of the studies. Each value can be read without the pointer: in a label, in
// the text for screen readers, or in the table under the chart.
import { h, fill } from './dom.js'
import { t, num } from './i18n.js'

const SVG = 'http://www.w3.org/2000/svg'
export function svg (tag, attributes, ...children) {
  const el = document.createElementNS(SVG, tag)
  Object.entries(attributes || {}).forEach(([key, value]) => el.setAttribute(key, value))
  el.append(...children)
  return el
}

/* ---------------------------------------------------------------- tooltip */

let tip
/** Show `value` and what it is of, near a point of the window. */
function showTip (x, y, [value, label]) {
  if (!tip) tip = document.body.appendChild(h('div', { class: 'tip', 'aria-hidden': 'true' }))
  fill(tip, h('b', null, value), label && h('span', null, label))
  tip.classList.add('is-on')
  const { width, height } = tip.getBoundingClientRect()
  tip.style.left = `${Math.min(Math.max(x - width / 2, 8), document.documentElement.clientWidth - width - 8)}px`
  tip.style.top = `${y - height - 14 < 8 ? y + 18 : y - height - 14}px`
}
export const hideTip = () => { if (tip) tip.classList.remove('is-on') }

/** Give an element a tooltip, with the pointer over it and with the keyboard on it. */
export function withTip (el, content) {
  el.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') showTip(e.clientX, e.clientY, content) })
  el.addEventListener('pointerleave', hideTip)
  el.addEventListener('focus', () => {
    if (!el.matches(':focus-visible')) return
    const box = el.getBoundingClientRect()
    showTip(box.left + box.width / 2, box.top, content)
  })
  el.addEventListener('blur', hideTip)
  el.addEventListener('click', hideTip)
  return el
}

/* ------------------------------------------------------------------- bars */

/**
 * Ranked bars, each one a link: { label, small, value, text, href, tip, lang }.
 * `first` of them are shown, and a button brings the rest.
 */
export function barList (items, { first = 12, most, tone = 'study' } = {}) {
  const top = most || Math.max(...items.map(x => x.value))
  const row = x => h('li', null, withTip(
    h('a', { class: 'bar', href: x.href },
      h('span', { class: 'bar-word' }, h('span', { lang: x.lang || 'pt-BR' }, x.label), x.small && h('small', null, x.small)),
      h('span', { class: 'bar-n' }, x.text || num(x.value)),
      h('span', { class: 'bar-line', 'aria-hidden': 'true' }, h('i', { vars: { width: `${((100 * x.value) / top).toFixed(1)}%` } }))),
    x.tip || [x.text || num(x.value), x.label]))
  const list = h('ul', { class: `bars t-${tone}`, role: 'list' }, items.slice(0, first).map(row))
  if (items.length <= first) return list
  const more = h('button', {
    class: 'btn more',
    type: 'button',
    onclick: () => {
      const rest = items.slice(first).map(row)
      list.append(...rest)
      more.remove()
      rest[0].firstChild.focus({ preventScroll: true })
    }
  }, t('hymnals.all', items.length))
  return h('div', null, list, more)
}

/** The numbers of a chart as a table, for whoever prefers to read them. */
export const tableView = (columns, rows) => h('details', { class: 'options table-view' },
  h('summary', null, t('chart.table')),
  h('div', { class: 'table-box', tabindex: '0', role: 'region', 'aria-label': t('chart.table') }, h('table', null,
    h('thead', null, h('tr', null, columns.map(name => h('th', { scope: 'col' }, name)))),
    h('tbody', null, rows.map(([name, ...cells]) => h('tr', null,
      h('th', { scope: 'row' }, name), cells.map(cell => h('td', null, cell)))))
  )))

/* ------------------------------------------------------------------- axes */

/** Round numbers from `low` to `high`, about `count` of them. */
export function ticks (low, high, count = 5) {
  const rough = (high - low) / count || 1
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 5, 10].map(x => x * power).find(x => x >= rough * 0.99)
  const out = []
  for (let v = Math.ceil(low / step) * step; v <= high + step * 1e-6; v += step) out.push(Number(v.toFixed(6)))
  return out
}

/* ---------------------------------------------------------------- scatter */

/**
 * One dot for each hymnal or person: { name, sub, x, y, href }. Those farthest from the
 * others get their names. Arrow keys go from dot to dot.
 */
export function scatter ({ points, x, y, label }) {
  const pad = 0.06
  const range = key => {
    const values = points.map(p => p[key])
    const [low, high] = [Math.min(...values), Math.max(...values)]
    const extra = (high - low || 1) * pad
    return [Math.max(low - extra, low >= 0 ? 0 : low - extra), high + extra]
  }
  const [x0, x1] = range('x')
  const [y0, y1] = range('y')
  const left = v => (100 * (v - x0)) / (x1 - x0)
  const top = v => 100 - (100 * (v - y0)) / (y1 - y0)

  const mean = key => points.reduce((a, p) => a + p[key], 0) / points.length
  const spread = (key, m) => Math.sqrt(points.reduce((a, p) => a + (p[key] - m) ** 2, 0) / points.length) || 1
  const [mx, my] = [mean('x'), mean('y')]
  const [sx, sy] = [spread('x', mx), spread('y', my)]
  const far = p => Math.hypot((p.x - mx) / sx, (p.y - my) / sy)

  const order = points.map((_, i) => i).sort((a, b) => points[a].x - points[b].x)
  const dots = points.map((p, i) => withTip(h('a', {
    class: 'dot',
    href: p.href,
    tabindex: i === order[0] ? '0' : '-1',
    'aria-label': `${p.name}, ${p.sub}. ${x.name}: ${x.format(p.x)}. ${y.name}: ${y.format(p.y)}`,
    vars: { left: `${left(p.x).toFixed(2)}%`, top: `${top(p.y).toFixed(2)}%` },
    onkeydown: e => {
      const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]
      if (!step) return
      e.preventDefault()
      const next = dots[order[(order.indexOf(i) + step + order.length) % order.length]]
      dots[i].setAttribute('tabindex', '-1')
      next.setAttribute('tabindex', '0')
      next.focus()
    }
  }, h('i'), h('span', { class: 'dot-name' }, p.name)),
  [`${x.format(p.x)} · ${y.format(p.y)}`, `${p.name}, ${p.sub}`]))

  const plot = h('div', { class: 'plot', role: 'group', 'aria-label': label },
    ticks(x0, x1).map(v => h('span', { class: 'tick-x', vars: { left: `${left(v)}%` } }, h('small', null, x.tick(v)))),
    ticks(y0, y1).map(v => h('span', { class: 'tick-y', vars: { top: `${top(v)}%` } }, h('small', null, y.tick(v)))),
    dots)

  /** Name as many of the unusual ones as fit. */
  function placeNames () {
    const { width, height } = plot.getBoundingClientRect()
    if (!width) return
    const at = points.map(p => [(left(p.x) / 100) * width, (top(p.y) / 100) * height])
    const boxes = at.map(([px, py]) => [px - 6, py - 6, px + 6, py + 6])
    const free = (box, own) => boxes.every((b, i) => i === own || box[0] > b[2] || box[2] < b[0] || box[1] > b[3] || box[3] < b[1])
    const most = width < 560 ? 7 : 16
    let named = 0
    dots.forEach(dot => { dot.dataset.name = '' })
    points.map((_, i) => i).sort((a, b) => far(points[b]) - far(points[a])).forEach(i => {
      if (named >= most) return
      const size = dots[i].lastChild.textContent.length * 7 + 6
      const [px, py] = at[i]
      const spots = [['right', [px + 9, py - 9, px + 9 + size, py + 9]], ['left', [px - 9 - size, py - 9, px - 9, py + 9]]]
        .filter(([, b]) => b[0] >= 0 && b[2] <= width)
      const spot = spots.find(([, b]) => free(b, i))
      if (!spot) return
      dots[i].dataset.name = spot[0]
      boxes.push(spot[1])
      named += 1
    })
  }
  new window.ResizeObserver(placeNames).observe(plot)

  return h('figure', { class: 'scatter' },
    h('p', { class: 'axis-y' }, `↑ ${y.name}`), plot, h('p', { class: 'axis-x' }, `${x.name} →`))
}

/* -------------------------------------------------------------- one curve */

/** A line that grows: `points` are [x, y in percent]. A hairline follows the pointer. */
export function curve (points, { describe, label, marks }) {
  const [width, height] = [600, 260]
  const last = points[points.length - 1][0]
  const px = v => (width * v) / last
  const py = v => height - (height * v) / 100
  const path = points.map(([a, b], i) => `${i ? 'L' : 'M'}${px(a).toFixed(1)} ${py(b).toFixed(1)}`).join('')
  const line = svg('svg', { viewBox: `0 0 ${width} ${height}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' },
    svg('path', { class: 'wash', d: `${path}L${width} ${height}L0 ${height}Z` }),
    svg('path', { class: 'stroke', d: path, 'vector-effect': 'non-scaling-stroke' }))
  const hair = h('span', { class: 'hair', hidden: true }, h('i'))
  const plot = h('div', { class: 'plot', role: 'img', 'aria-label': label },
    [0, 25, 50, 75, 100].map(v => h('span', { class: 'tick-y', vars: { top: `${100 - v}%` } }, h('small', null, `${v}%`))),
    ticks(0, last, 5).map(v => h('span', { class: 'tick-x', vars: { left: `${(100 * v) / last}%` } }, h('small', null, num(v)))),
    line,
    marks.map(([a, b]) => h('span', { class: a === last ? 'mark is-last' : 'mark', vars: { left: `${(100 * a) / last}%`, top: `${100 - b}%` } }, h('i'), h('b', null, `${num(b)}%`))),
    hair)
  plot.addEventListener('pointermove', e => {
    const box = plot.getBoundingClientRect()
    const wanted = ((e.clientX - box.left) / box.width) * last
    const near = points.reduce((a, b) => (Math.abs(b[0] - wanted) < Math.abs(a[0] - wanted) ? b : a))
    hair.hidden = false
    hair.style.left = `${(100 * near[0]) / last}%`
    hair.firstChild.style.top = `${100 - near[1]}%`
    showTip(box.left + (box.width * near[0]) / last, box.top + (box.height * (100 - near[1])) / 100, describe(near))
  })
  plot.addEventListener('pointerleave', () => {
    hair.hidden = true
    hideTip()
  })
  return h('figure', { class: 'curve' }, plot)
}

/* ------------------------------------------------------------- dispersion */

/**
 * Where something happens along a hymnal: a tick for each hymn in `at`, out of `total`.
 * `name(i)` says which hymn it is, and `open(i)` goes to it.
 */
export function strip ({ at, total, name, open, label }) {
  const nearest = e => {
    const box = plot.getBoundingClientRect()
    const wanted = ((e.clientX - box.left) / box.width) * total - 0.5
    return at.reduce((a, b) => (Math.abs(b - wanted) < Math.abs(a - wanted) ? b : a))
  }
  const center = i => (100 * (i + 0.5)) / total
  const plot = h('div', {
    class: 'strip',
    role: 'img',
    'aria-label': label,
    onpointermove: e => {
      const i = nearest(e)
      const box = plot.getBoundingClientRect()
      showTip(box.left + (box.width * center(i)) / 100, box.top, name(i))
    },
    onpointerleave: hideTip,
    onclick: e => {
      hideTip()
      open(nearest(e))
    }
  }, at.map(i => h('i', { vars: { left: `${center(i).toFixed(2)}%` } })))
  return plot
}
