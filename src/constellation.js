// A sky of hymnals, people or words: every star is a link, lines join those that are close.
import { h, fill, icon, fullscreenButton } from './dom.js'
import { t, num } from './i18n.js'

const SVG = 'http://www.w3.org/2000/svg'
const NAME = '500 13px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
const short = name => (name.length > 30 ? `${name.slice(0, 28).trim()}…` : name)

/**
 * `stars` are { name, about, size, href, theme? }, in the order of `map.xy`. `map.ties` are
 * [star, star, strength, rank, …what they share, sort], and `share` turns that into a
 * sentence. The sort is missing for a likeness, 1 for hymns in common, and 2 for a likeness
 * on few words. `kind` picks the texts, and `start` the star chosen first.
 */
export function constellation ({ stars: items, map, kind, start, share }) {
  const largest = Math.max(...items.map(x => x.size))
  const radius = i => 2.5 + 5 * Math.sqrt(items[i].size / largest)

  let selected = start
  let perStar = 2
  let points = []
  let size = { width: 0, height: 0 }

  const lines = document.createElementNS(SVG, 'svg')
  lines.setAttribute('aria-hidden', 'true')

  const ctx = document.createElement('canvas').getContext('2d')
  ctx.font = NAME
  const nameWidth = items.map(x => ctx.measureText(short(x.name)).width + 4)

  let hover
  const stars = items.map((x, i) => {
    let touched = -1
    return h('a', {
      class: `star${x.theme ? ` t-${x.theme}` : ''}`,
      href: x.href,
      tabindex: i === start ? '0' : '-1',
      'aria-label': `${x.name}, ${x.about}`,
      vars: { '--r': `${radius(i).toFixed(1)}px` },
      // Wait a moment, so crossing the sky towards the panel does not change it.
      onpointerenter: e => { if (e.pointerType === 'mouse') hover = setTimeout(select, 120, i) },
      onpointerleave: () => clearTimeout(hover),
      onpointerdown: e => { touched = e.pointerType === 'mouse' ? -1 : selected },
      onclick: e => {
        // On a touch screen the first tap shows the star, the second opens it.
        if (touched === -1 || touched === i) return
        e.preventDefault()
        select(i)
      },
      onfocus: () => select(i),
      onkeydown: e => step(e, i)
    }, h('i'), h('span', { class: 'star-name' }, short(x.name)))
  })

  const field = h('div', { class: 'sky-field', role: 'group', 'aria-label': t(`sky.map.${kind}`) }, lines, stars)
  const card = h('div', { class: 'sky-card', 'aria-live': 'polite' })

  /** The stars tied to `i`, closest first, with what they share. Any likeness comes alone. */
  function nearest (i) {
    const all = map.ties
      .filter(([a, b]) => a === i || b === i)
      .map(([a, b, strength, , shared, sort = 0]) => ({ i: a === i ? b : a, strength, shared, sort }))
      .sort((a, b) => b.strength - a.strength)
    const alike = all.filter(x => !x.sort)
    return alike.length ? alike : all
  }

  function select (i) {
    if (i === selected && card.childElementCount) return
    stars[selected].setAttribute('tabindex', '-1')
    selected = i
    stars[i].setAttribute('tabindex', '0')
    showCard()
    paint()
  }

  /** Arrow keys go to the nearest star in that direction. */
  function step (e, from) {
    const way = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key]
    if (!way) return
    e.preventDefault()
    let best = -1
    let least = Infinity
    points.forEach(([x, y], i) => {
      const dx = x - points[from][0]
      const dy = y - points[from][1]
      const ahead = dx * way[0] + dy * way[1]
      const aside = Math.abs(dx * way[1] + dy * way[0])
      if (i === from || ahead <= 1) return
      const cost = ahead + aside * 2
      if (cost < least) {
        least = cost
        best = i
      }
    })
    if (best >= 0) stars[best].focus()
  }

  function showCard () {
    const x = items[selected]
    const near = nearest(selected).slice(0, 4)
    finder.value = selected
    fill(card,
      h('h3', null, x.name),
      h('p', { class: 'sky-who' }, x.about),
      near.length
        ? [
            h('p', { class: 'sky-label' }, t(near[0].sort ? `sky.sort.${near[0].sort}` : `sky.near.${kind}`)),
            h('ul', { class: 'sky-near' }, near.map(n => h('li', null,
              h('a', { href: items[n.i].href }, items[n.i].name),
              h('span', null, share(n.shared))
            ))),
            near[0].sort === 2 && h('p', { class: 'sky-label' }, t('sky.hint'))
          ]
        : h('p', { class: 'sky-label' }, t('sky.few')),
      h('a', { class: 'btn btn-moon', href: x.href }, t(`sky.open.${kind}`), icon('right', 18))
    )
  }

  function paint () {
    // Not placed yet: the first drawing will paint it.
    if (!points.length) return
    const shown = map.ties.filter(([a, b, , rank]) => rank < perStar || a === selected || b === selected)
    const near = new Set(nearest(selected).slice(0, 4).map(n => n.i))
    lines.replaceChildren(...shown
      .filter(([a, b, , , , sort]) => sort || (a !== selected && b !== selected) || near.has(a) || near.has(b))
      .map(([a, b, strength, , , sort]) => {
        const line = document.createElementNS(SVG, 'line')
        const on = (a === selected && near.has(b)) || (b === selected && near.has(a))
        ;[['x1', points[a][0]], ['y1', points[a][1]], ['x2', points[b][0]], ['y2', points[b][1]]]
          .forEach(([k, v]) => line.setAttribute(k, v.toFixed(1)))
        line.setAttribute('class', `${on ? 'on' : ''}${sort ? ` sort-${sort}` : ''}`)
        line.setAttribute('stroke-width', (0.6 + 1.6 * strength).toFixed(2))
        return line
      }))
    stars.forEach((star, i) => {
      star.classList.toggle('is-on', i === selected)
      star.classList.toggle('is-near', near.has(i))
    })
    placeNames(near)
  }

  /** Show as many names as fit: the chosen star's first, then those of the largest. */
  function placeNames (near) {
    const order = items.map((_, i) => i).sort((a, b) =>
      (b === selected) - (a === selected) || near.has(b) - near.has(a) || items[b].size - items[a].size
    )
    const boxes = points.map(([x, y], i) => [x - radius(i) - 1, y - radius(i) - 1, x + radius(i) + 1, y + radius(i) + 1, i])
    const free = (box, own) => boxes.every(([l, u, r, d, i]) =>
      i === own || box[0] > r || box[2] < l || box[1] > d || box[3] < u
    )
    order.forEach(i => {
      const [x, y] = points[i]
      const w = nameWidth[i]
      const r = radius(i) + 5
      const spots = [
        ['right', [x + r, y - 9, x + r + w, y + 9]],
        ['left', [x - r - w, y - 9, x - r, y + 9]],
        ['below', [x - w / 2, y + r - 1, x + w / 2, y + r + 17]],
        ['above', [x - w / 2, y - r - 17, x + w / 2, y - r + 1]]
      ].filter(([, b]) => b[0] >= 2 && b[2] <= size.width - 2 && b[1] >= 0 && b[3] <= size.height)
      const spot = spots.find(([, b]) => free(b, i)) || (i === selected ? spots[0] : null)
      stars[i].dataset.name = spot ? spot[0] : ''
      if (spot) boxes.push([...spot[1], -1])
    })
  }

  function draw () {
    const width = field.clientWidth
    const height = field.clientHeight
    if (!width || !height) return
    size = { width, height }
    const tall = height > width
    const side = Math.min(44, width * 0.1)
    const edge = 26
    points = map.xy.map(([x, y]) => {
      const [u, v] = tall ? [y, x] : [x, y]
      return [side + u * (width - side * 2), edge + v * (height - edge * 2)]
    })
    lines.setAttribute('viewBox', `0 0 ${width} ${height}`)
    stars.forEach((star, i) => {
      star.style.left = `${points[i][0].toFixed(1)}px`
      star.style.top = `${points[i][1].toFixed(1)}px`
    })
    paint()
  }

  const amount = h('output', { for: 'ties' }, num(perStar))
  const slider = h('input', {
    id: 'ties',
    type: 'range',
    min: 1,
    max: 6,
    value: perStar,
    oninput: e => {
      perStar = Number(e.target.value)
      amount.textContent = num(perStar)
      paint()
    }
  })

  const finder = h('select', { 'aria-label': t(`sky.find.${kind}`), onchange: () => select(Number(finder.value)) },
    items.map((x, i) => [x.name, i]).sort((a, b) => a[0].localeCompare(b[0], 'pt-BR'))
      .map(([name, i]) => h('option', { value: i }, name)))

  showCard()
  new window.ResizeObserver(draw).observe(field)

  const node = h('div', { class: 'sky-map' }, field, card)
  const tools = h('div', { class: 'sky-tools' },
    finder,
    h('label', { for: 'ties' }, t('sky.links')), slider, amount, fullscreenButton(node)
  )
  node.append(tools)
  if (map.ties.some(tie => tie[5])) {
    node.append(h('ul', { class: 'legend sky-sorts', role: 'list' }, [0, 1, 2].map(sort =>
      h('li', null, h('i', { class: `sort-${sort}` }), t(`sky.line.${sort}`)))))
  }
  return node
}
