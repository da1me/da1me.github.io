import { h, fill, icon, store } from '../dom.js'
import { t } from '../i18n.js'

const speeds = [0.5, 0.75, 1, 1.25, 1.5, 2, 3]

/** Hands-free reading. Only an explicit start or resume can move the text. */
export function autoScroll (sheet, turns) {
  let frame
  let speed = speeds.indexOf(Number(store.get('aeterni-speed')))
  if (speed < 0) speed = speeds.indexOf(1)

  const start = h('button', { class: 'btn scroll-start', type: 'button', onclick: begin }, icon('scroll'), t('scroll.start'))
  const play = h('button', { class: 'btn btn-main', type: 'button', onclick: () => frame ? pause() : run() })
  const control = (label, text, onclick) => h('button', {
    class: 'icon-btn', type: 'button', 'aria-label': t(label), title: t(label), onclick
  }, text)
  const slower = control('scroll.slower', '−', () => adjust(-1))
  const faster = control('scroll.faster', '+', () => adjust(1))
  const rate = h('output')
  const stop = control('scroll.stop', '×', () => end(true))
  const bar = h('div', { class: 'scroll-bar', hidden: true }, play, slower, rate, faster, stop)
  turns.append(bar)

  function adjust (delta) {
    speed += delta
    if (delta) store.set('aeterni-speed', String(speeds[speed]))
    slower.disabled = speed === 0
    faster.disabled = speed === speeds.length - 1
    rate.textContent = `${speeds[speed]}×`
  }

  // Stop when the bottom of the last stanza clears the page controls.
  const remaining = () => sheet.getBoundingClientRect().bottom + turns.offsetHeight - window.innerHeight

  function run () {
    fill(play, icon('pause'), t('scroll.pause'))
    let last = window.performance.now()
    let y = window.scrollY
    const step = now => {
      if (remaining() < 1) return end(true)
      // Keep subpixel progress and avoid jumping after a slow frame.
      y += Math.max(0, Math.min(100, now - last)) * 0.012 * speeds[speed]
      last = now
      window.scrollTo(0, y)
      frame = window.requestAnimationFrame(step)
    }
    frame = window.requestAnimationFrame(step)
  }

  function pause () {
    if (frame == null) return
    window.cancelAnimationFrame(frame)
    frame = null
    fill(play, icon('play'), t('scroll.resume'))
  }

  function interrupt (e) {
    if (e.key === 'Escape') return end(true)
    if (e.type === 'wheel' || !bar.contains(e.target)) pause()
  }

  function begin () {
    if (!bar.hidden) return
    turns.classList.add('is-scrolling')
    bar.hidden = false
    adjust(0)
    run()
    play.focus({ preventScroll: true })
    document.addEventListener('pointerdown', interrupt)
    document.addEventListener('wheel', interrupt, { passive: true })
    document.addEventListener('keydown', interrupt)
    document.addEventListener('visibilitychange', pause)
  }

  function end (restoreFocus = false) {
    if (bar.hidden) return
    const focused = bar.contains(document.activeElement)
    pause()
    turns.classList.remove('is-scrolling')
    bar.hidden = true
    document.removeEventListener('pointerdown', interrupt)
    document.removeEventListener('wheel', interrupt)
    document.removeEventListener('keydown', interrupt)
    document.removeEventListener('visibilitychange', pause)
    if (restoreFocus && focused) turns.querySelector('.turn-at').focus({ preventScroll: true })
  }

  const fit = () => {
    start.hidden = remaining() + window.scrollY < 1
    if (start.hidden) end()
  }
  const observer = new window.ResizeObserver(fit)
  return {
    start,
    attach () {
      observer.observe(sheet)
      window.addEventListener('resize', fit)
      fit()
    },
    detach () {
      end()
      observer.disconnect()
      window.removeEventListener('resize', fit)
    }
  }
}
