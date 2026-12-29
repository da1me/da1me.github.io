// The notes on a hymn, a hymnal or a person: one's own, kept as they are typed, and those
// that others chose to share.
import { h, fill, icon, toast } from '../dom.js'
import { t } from '../i18n.js'
import { best, LONGEST } from '../posts.js'
import { askLink } from '../links.js'
import { accountHint, showMore } from './parts.js'
import { postItem, signature, troubleWith, whenSeen } from './posts.js'

/** Private notes, saved as you type. `typed` runs after each change. */
function ownNotes (app, id, typed) {
  const status = h('p', { class: 'notes-status', role: 'status' })
  const box = h('textarea', {
    id: 'notes',
    rows: 4,
    placeholder: t('notes.placeholder'),
    'aria-label': t('notes.title')
  })
  box.value = app.saved.note(id)

  let timer
  const say = (key, isError) => {
    status.classList.toggle('is-error', Boolean(isError))
    status.textContent = t(key)
  }
  const save = async () => {
    clearTimeout(timer)
    if (box.value.trim() === app.saved.note(id)) return
    say('notes.saving')
    try {
      await app.saved.saveNote(id, box.value)
      say(app.saved.inAccount() ? 'notes.account' : 'notes.local')
    } catch (err) {
      console.warn('Could not save the note:', err)
      say('notes.failed', true)
      // The text is still in the box: try again when the connection returns.
      window.addEventListener('online', save, { once: true })
    }
  }
  box.addEventListener('input', () => {
    clearTimeout(timer)
    timer = setTimeout(save, 800)
    typed()
  })
  box.addEventListener('blur', save)
  box.refresh = () => {
    status.textContent = ''
    if (document.activeElement !== box) box.value = app.saved.note(id)
    typed()
  }
  return { box, status }
}

export function notes (app, id) {
  let posts = null
  let mine = null
  /** Find which of the shared notes is this person's. */
  async function findMine () {
    const own = await Promise.all((posts || []).map(app.community.isMine))
    mine = (posts || []).find((_, i) => own[i]) || null
    paintSharing()
  }
  const { box, status } = ownNotes(app, id, paintSharing)

  /* Sharing one's own. */

  const sharing = h('div', { class: 'sharing' })
  let signing = false
  function paintSharing () {
    if (signing) return
    const text = box.value.trim()
    if (!text) return fill(sharing)
    if (mine && mine.text === text) return fill(sharing, h('p', { class: 'small' }, t('share.isShared')))
    fill(sharing, h('button', { class: 'btn', type: 'button', onclick: sign }, icon('share'), t(mine ? 'share.update' : 'share.note')))
  }
  async function sign () {
    if (!await app.community.ready()) return
    signing = true
    const name = signature(app)
    const publish = h('button', { class: 'btn btn-main', type: 'submit' }, t('share.publish'))
    const message = h('p', { class: 'notes-status is-error', role: 'alert' })
    const close = () => { signing = false; paintSharing() }
    const form = h('form', {
      class: 'sign',
      onsubmit: async e => {
        e.preventDefault()
        const text = box.value.trim()
        if (!text) return close()
        if (text.length > LONGEST.notes) { message.textContent = t('posts.long', LONGEST.notes); return }
        publish.disabled = true
        const post = { about: id, text, name: name.value() }
        try {
          if (mine) {
            await app.community.edit(mine.id, post)
            Object.assign(mine, { text, name: post.name, edited: Date.now() })
          } else {
            mine = await app.community.share(post)
            posts = [mine, ...(posts || [])]
          }
          close()
          draw()
          toast(t('share.done'))
        } catch (err) {
          console.warn('Could not share the note:', err)
          message.textContent = troubleWith(err)
          publish.disabled = false
        }
      }
    }, name.node, message, h('div', { class: 'row tight' }, publish, h('button', { class: 'btn', type: 'button', onclick: close }, t('share.cancel'))))
    fill(sharing, form)
    form.querySelector('input').focus()
  }

  /* Those of everyone. */

  const list = h('div', null, h('p', { class: 'small' }, t('load.wait')))
  function draw () {
    if (!posts.length) return fill(list, h('p', { class: 'small' }, t('shared.none')))
    const gone = post => {
      posts = posts.filter(x => x !== post)
      if (mine === post) mine = null
      draw()
      paintSharing()
    }
    const [items, more] = showMore([...posts].sort(best), 5, 20, post => postItem(app, post, { gone }), t('results.more'))
    items.className = 'posts'
    fill(list, items, more)
  }
  async function load () {
    try {
      posts = await app.community.notesOn(id)
      draw()
      findMine()
    } catch (err) {
      console.warn('Could not load the shared notes:', err)
      fill(list, h('p', { class: 'small' }, t('shared.failed'), ' ', h('button', { class: 'link', type: 'button', onclick: load }, t('load.retry'))))
    }
  }
  const everyone = h('section', { class: 'shared', 'aria-labelledby': 'shared-title' },
    h('h2', { id: 'shared-title' }, t('shared.title')), list,
    h('p', { class: 'small' }, t('shared.ask'), ' ', h('a', { href: askLink(id) }, t('shared.askLink'))))
  everyone.refresh = () => {
    findMine()
    list.querySelectorAll('.post').forEach(x => x.refresh())
  }
  whenSeen(everyone, load)
  paintSharing()

  return h('div', { class: 'notes' },
    h('section', { 'aria-labelledby': 'notes-title' },
      h('h2', { id: 'notes-title' }, t('notes.title')), box, status, sharing, accountHint(app)),
    everyone)
}
