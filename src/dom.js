import { t } from './i18n.js'

/** Build an element: h('a', { class: 'link', href: '#/' }, 'text', otherElement) */
export function h (tag, props, ...children) {
  const el = document.createElement(tag)
  Object.entries(props || {}).forEach(([key, value]) => {
    if (value === undefined || value === null || value === false) return
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value)
    else if (key === 'vars') Object.entries(value).forEach(([k, v]) => el.style.setProperty(k, v))
    else el.setAttribute(key, value === true ? '' : value)
  })
  el.append(...solid(children))
  return el
}

const solid = children => children.flat(Infinity).filter(c => c !== null && c !== undefined && c !== false)

/** Replace what is inside `el`. Lists are flattened and empty values skipped. */
export const fill = (el, ...children) => el.replaceChildren(...solid(children))

const ICONS = {
  person: '<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>',
  star: '<path d="M12 3.6l2.6 5.3 5.8.85-4.2 4.1 1 5.8L12 16.9l-5.2 2.75 1-5.8-4.2-4.1 5.8-.85z"/>',
  share: '<path d="M12 15V4M8 7.5L12 3.5l4 4M6 11H5v9h14v-9h-1"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>',
  moon: '<path d="M19.5 14.2A8 8 0 0 1 9.8 4.5a8 8 0 1 0 9.7 9.7z"/>',
  up: '<path d="M5.5 14.5L12 8l6.5 6.5"/>',
  down: '<path d="M5.5 9.5L12 16l6.5-6.5"/>',
  left: '<path d="M14.5 5.5L8 12l6.5 6.5"/>',
  right: '<path d="M9.5 5.5L16 12l-6.5 6.5"/>',
  out: '<path d="M8 6h10v10M18 6L6 18"/>',
  full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  print: '<path d="M7 9V4h10v5M7 17H4v-7h16v7h-3M7 14h10v6H7z"/>',
  keep: '<path d="M12 4v11M8 11.5l4 4 4-4M5 16v4h14v-4"/>',
  done: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  shuffle: '<path d="M3 6h2.6c5.7 0 6.1 12 12.8 12H21m-3-3 3 3-3 3M3 18h2.6c2.2 0 3.6-1.9 4.3-3m4.2-6c.9-1.4 2.1-3 4.3-3H21m-3-3 3 3-3 3"/>',
  sunrise: '<path d="M2 17h20M6 21h12M6 17a6 6 0 0 1 12 0M12 3v4M5 6l2 2M19 6l-2 2M2 11l1.5.8M22 11l-1.5.8"/>',
  book: '<path d="M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14"/>',
  scroll: '<path d="M4 5h16M4 10h16M4 15h6m7-1v7m-3-3 3 3 3-3"/>',
  pause: '<path d="M8 5v14m8-14v14" stroke-width="3"/>',
  play: '<path d="M6 4v16l13-8z"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.5M3 12h.5M3 18h.5"/>'
}

/** A line icon. Decorative: the control around it carries the name. */
export function icon (name, size = 20) {
  const box = document.createElement('span')
  box.innerHTML = `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">${ICONS[name]}</svg>`
  return box.firstChild
}

/** Text with **bold** and [links](https://…), used by the About page. */
export function rich (text) {
  return text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/).map(part => {
    const bold = /^\*\*([^*]+)\*\*$/.exec(part)
    if (bold) return h('strong', null, bold[1])
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part)
    return link ? h('a', { href: link[2] }, link[1]) : part
  })
}

/** Turn the pairs from `highlight` into text with <mark>. */
export const marked = pieces => pieces.map(([text, on]) => (on ? h('mark', null, text) : text))

/** Hymns are typed with plain apostrophes and dashes; show the proper ones. */
export const typeset = text => text.replace(/'/g, '’').replace(/ - /g, ' – ')

let toastTimer
export function toast (message) {
  const el = document.getElementById('toast')
  el.textContent = message
  el.classList.add('is-on')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => el.classList.remove('is-on'), 3200)
}

/** Open the phone's share sheet, or copy the link where there is none. */
export function share (title) {
  const url = window.location.href
  const touch = window.matchMedia('(pointer: coarse)').matches
  if (touch && navigator.share) {
    navigator.share({ title, url }).catch(() => { /* closed without sharing */ })
    return
  }
  copy(url, t('share.copied'), t('share.failed'))
}

/** Copy `text` and say whether it worked. */
export function copy (text, done, failed) {
  const copied = navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject(new Error('no clipboard'))
  copied.then(() => toast(done), () => toast(failed))
}

export function download (blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = h('a', { href: url, download: filename })
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Button that shows `target` full screen, or nothing where that is not possible. */
export function fullscreenButton (target) {
  if (!document.fullscreenEnabled) return null
  return h('button', {
    class: 'icon-btn',
    type: 'button',
    title: t('fullscreen'),
    'aria-label': t('fullscreen'),
    onclick: () => (document.fullscreenElement ? document.exitFullscreen() : target.requestFullscreen()).catch(() => {})
  }, icon('full'))
}

/**
 * Safari, and every browser on an iPhone, deletes what a site stored after a week
 * without a visit, unless the site was added to the home screen.
 */
export const forgetsWeekly = /^Apple/.test(navigator.vendor) && !navigator.standalone

/** Read or write a small setting; private windows may refuse. */
export const store = {
  get (key) {
    try {
      return window.localStorage.getItem(key)
    } catch (err) {
      return null
    }
  },
  set (key, value) {
    try {
      if (value === null) window.localStorage.removeItem(key)
      else window.localStorage.setItem(key, value)
      return true
    } catch (err) {
      return false
    }
  }
}
