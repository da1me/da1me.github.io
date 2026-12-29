// Where people ask for studies and anything else, vote on what others asked, and see the
// notes shared lately.
import { h, fill, store, toast } from '../dom.js'
import { t } from '../i18n.js'
import { best, isSettled, newest, LONGEST } from '../posts.js'
import { placeOf } from './place.js'
import { postItem, signature, troubleWith, whenSeen } from './posts.js'
import { showMore } from './parts.js'
import { invitation } from './invitation.js'

// A sign-in may leave the page, and what was typed must not be lost.
const DRAFT = 'aeterni-ask'

/** `place` is what the request is about, if it is about something. */
function askForm (app, place, added) {
  const box = h('textarea', {
    id: 'ask', rows: 4, maxlength: LONGEST.asks, placeholder: t('asks.placeholder'), oninput: () => store.set(DRAFT, box.value || null)
  })
  box.value = store.get(DRAFT) || ''
  const name = signature(app)
  const message = h('p', { class: 'notes-status is-error', role: 'alert' })
  const send = h('button', { class: 'btn btn-main', type: 'submit' }, t('asks.send'))
  const subject = h('p', { class: 'post-place' })
  if (place) {
    fill(subject, t('asks.about'), ' ', h('b', { lang: 'pt-BR' }, place.title), ' ',
      h('button', { class: 'link', type: 'button', onclick: () => { place = null; subject.remove(); box.focus() } }, t('asks.anything')))
  }
  return h('form', {
    class: 'card sign ask-form',
    onsubmit: async e => {
      e.preventDefault()
      const text = box.value.trim()
      message.textContent = ''
      if (!text) return box.focus()
      if (!await app.community.ready()) return
      send.disabled = true
      try {
        const post = await app.community.ask({ about: place ? place.id : '', text, name: name.value() })
        box.value = ''
        store.set(DRAFT, null)
        toast(t('asks.sent'))
        added(post)
      } catch (err) {
        console.warn('Could not send the request:', err)
        message.textContent = troubleWith(err)
      }
      send.disabled = false
    }
  }, h('label', { for: 'ask' }, h('h2', null, t('asks.title'))), h('p', { class: 'small' }, t('asks.examples')),
  place && subject, box, name.node, message, h('div', null, send))
}

/** Lists of posts that load when seen. `load` brings them and `draw(posts, item)` shows them. */
function board (app, load, draw) {
  const node = h('div', { class: 'shared' }, h('p', { class: 'small' }, t('load.wait')))
  let posts = null
  const item = withPlace => post => postItem(app, post, { withPlace, gone: x => { posts = posts.filter(y => y !== x); show() } })
  const show = () => posts && fill(node, posts.length ? draw(posts, item(true)) : h('p', { class: 'small' }, t('posts.none')))
  async function bring () {
    try {
      posts = await load()
      show()
    } catch (err) {
      console.warn('Could not load what people shared:', err)
      fill(node, h('p', { class: 'small' }, t('shared.failed'), ' ', h('button', { class: 'link', type: 'button', onclick: bring }, t('load.retry'))))
    }
  }
  node.refresh = () => node.querySelectorAll('.post').forEach(x => x.refresh())
  whenSeen(node, bring)
  return { node, show, add: post => { posts = [post, ...(posts || [])]; show() } }
}

const listed = (posts, first, item) => {
  const [items, more] = showMore(posts, first, 20, item, t('results.more'))
  items.className = 'posts'
  return [items, more]
}

export async function commonsView (app, { about, section }) {
  const place = about && { id: about, ...await placeOf(app, about) }
  let order = 'best'
  const asks = board(app, () => app.community.asks(), (posts, item) => {
    const by = order === 'best' ? best : newest
    const [waiting, settled] = [posts.filter(x => !isSettled(x)), posts.filter(isSettled)]
    return [
      listed(waiting.sort(by), 10, item),
      settled.length > 0 && [h('h3', null, t('asks.settled')), listed(settled.sort(newest), 5, item)]
    ]
  })
  const tab = name => h('button', {
    type: 'button',
    'aria-pressed': String(name === order),
    onclick: e => {
      order = name
      e.currentTarget.parentNode.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget)))
      asks.show()
    }
  }, t(`asks.order.${name}`))
  const notes = board(app, () => app.community.latestNotes(10), (posts, item) => listed(posts, 10, item))

  return {
    title: t('nav.join'),
    banner: h('div', { class: 'wrap banner' },
      h('h1', { tabindex: '-1' }, t('nav.join')),
      h('p', { class: 'banner-who' }, t('asks.lead'))),
    node: h('div', null,
      // Those who come for the invitation find it first: the lists grow as they load.
      section === 'convite' && invitation(),
      h('section', { class: 'band', id: 'pedidos' }, h('div', { class: 'wrap split asking' },
        askForm(app, place && place.link ? place : null, asks.add),
        h('div', null,
          h('div', { class: 'head' }, h('h2', null, t('asks.list')),
            h('div', { class: 'seg', role: 'group', 'aria-label': t('asks.order') }, ['best', 'newest'].map(tab))),
          asks.node))),
      h('section', { class: 'band band-soft', id: 'notas' }, h('div', { class: 'wrap' },
        h('div', { class: 'head' }, h('div', null, h('h2', null, t('shared.latest')), h('p', null, t('shared.latestNote')))),
        notes.node,
        h('p', { class: 'small' }, t('posts.manners')))),
      section !== 'convite' && invitation())
  }
}
