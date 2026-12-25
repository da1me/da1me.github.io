// Word cloud made of real links: sharp at any size, readable by screen readers,
// and coloured by theme through CSS. Words stay level so they can all be read.
import { h, fill } from './dom.js'

const FONT = 'ui-serif, "Iowan Old Style", Georgia, "Noto Serif", serif'

const LINE = 1.1

/** Repeatable "random" angles, so a hymnal's cloud looks the same on every visit. */
const angle = i => (i * 2.399963) % (Math.PI * 2)

/**
 * Place words around the centre, largest first, without overlaps.
 * `measure(word, size)` gives { width, up, down } in pixels: the ink above and
 * below the baseline, so "amor" and "alegria" both pack tightly.
 */
export function placeWords (items, width, measure, { min = 14, max = 64 } = {}) {
  const heaviest = Math.max(...items.map(x => x.weight))
  const lightest = Math.min(...items.map(x => x.weight))
  const span = heaviest - lightest || 1
  const stretch = width > 560 ? 2.1 : 1.05
  const placed = []

  items.forEach((item, i) => {
    let size = min + (max - min) * Math.pow((item.weight - lightest) / span, 0.8)
    let box = measure(item.word, size)
    if (box.width > width - 8) {
      size *= (width - 8) / box.width
      box = measure(item.word, size)
    }
    const gapX = 5 + size * 0.1
    const gapY = 2 + size * 0.05
    const w = box.width
    const tall = box.up + box.down

    for (let step = 0; step < 4000; step++) {
      const turn = step * 0.22
      const reach = turn * 2.1
      const cx = Math.cos(angle(i) + turn) * reach * stretch
      const cy = Math.sin(angle(i) + turn) * reach
      const left = cx - w / 2
      const top = cy - tall / 2
      if (left < -width / 2 + 2 || left + w > width / 2 - 2) continue
      const clash = placed.some(p =>
        left < p.left + p.width + gapX && left + w + gapX > p.left &&
        top < p.top + p.height + gapY && top + tall + gapY > p.top
      )
      if (clash) continue
      placed.push({ ...item, size, left, top, width: w, height: tall, up: box.up, base: box.base })
      return
    }
  })

  const x0 = Math.min(...placed.map(p => p.left))
  const x1 = Math.max(...placed.map(p => p.left + p.width))
  const y0 = Math.min(...placed.map(p => p.top))
  const y1 = Math.max(...placed.map(p => p.top + p.height))
  const shift = (width - (x1 - x0)) / 2 - x0
  return {
    height: Math.ceil(y1 - y0),
    words: placed.map(p => ({ ...p, left: p.left + shift, top: p.top - y0 }))
  }
}

function measurer () {
  const ctx = document.createElement('canvas').getContext('2d')
  return (word, size) => {
    ctx.font = `600 ${size}px ${FONT}`
    const m = ctx.measureText(word)
    const ascent = m.fontBoundingBoxAscent || size * 0.95
    const descent = m.fontBoundingBoxDescent || size * 0.25
    return {
      width: m.width,
      up: m.actualBoundingBoxAscent || size * 0.74,
      down: m.actualBoundingBoxDescent || size * 0.2,
      // Where the baseline falls inside a line box LINE times the font size.
      base: (size * LINE - ascent - descent) / 2 + ascent
    }
  }
}

const layoutFor = (items, width) =>
  placeWords(items, width, measurer(), {
    min: width < 480 ? 14 : 15,
    max: Math.max(38, Math.min(width / 11, 96))
  })

/**
 * Draw `items` ({ word, weight, theme, href, label }) into a list that redraws
 * itself when its width changes.
 */
export function wordCloud (items) {
  const list = h('ul', { class: 'cloud', role: 'list' })
  let drawnAt = 0

  const draw = width => {
    drawnAt = width
    const { height, words } = layoutFor(items, width)
    list.style.height = `${height}px`
    fill(list, words.map(p => h('li', null,
      h('a', {
        href: p.href,
        class: p.theme ? `c-${p.theme}` : '',
        title: p.label,
        'aria-label': p.label,
        lang: 'pt-BR',
        vars: {
          left: `${p.left.toFixed(1)}px`,
          top: `${(p.top + p.up - p.base).toFixed(1)}px`,
          'font-size': `${p.size.toFixed(1)}px`,
          'line-height': LINE
        }
      }, p.word))
    ))
  }

  const observer = new window.ResizeObserver(([entry]) => {
    const width = Math.floor(entry.contentRect.width)
    if (width > 0 && Math.abs(width - drawnAt) > 2) draw(width)
  })
  observer.observe(list)
  return list
}

/** The same cloud as a PNG, ready to share. */
export function cloudImage (items, { title, subtitle, colors }) {
  const width = 1600
  const pad = 90
  const scale = 2
  const { height, words } = layoutFor(items, (width - pad * 2) / scale)
  const top = 250
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = top + height * scale + pad + 60
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = colors.background
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.textBaseline = 'alphabetic'

  ctx.fillStyle = colors.ink
  ctx.font = `600 64px ${FONT}`
  ctx.fillText(title, pad, 130, width - pad * 2)
  ctx.fillStyle = colors.muted
  ctx.font = '400 32px system-ui, sans-serif'
  ctx.fillText(subtitle, pad, 184, width - pad * 2)
  ctx.fillText('da1me.github.io', pad, canvas.height - 56)

  words.forEach(p => {
    ctx.fillStyle = colors[p.theme] || colors.ink
    ctx.font = `600 ${p.size * scale}px ${FONT}`
    ctx.fillText(p.word, pad + p.left * scale, top + (p.top + p.up) * scale)
  })
  return new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
}
