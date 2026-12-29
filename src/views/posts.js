// Notes and requests that people shared: how one looks, how it is voted, and how it is signed.
import { h, fill, icon, toast } from '../dom.js'
import { t, num, getLang } from '../i18n.js'
import { counted, isHidden, LONGEST } from '../posts.js'
import { placeOf } from './place.js'

const day = time => new Intl.DateTimeFormat(getLang() === 'en' ? 'en-GB' : 'pt-BR', { day: 'numeric', month: 'short', year: 'numeric' }).format(time)

/** What to say when the database refuses. Publishing twice in a row is what it refuses most. */
export const troubleWith = err => t(/permission-denied/.test(err.code) ? 'posts.wait' : 'posts.failed')

/** Up, the count, and down. */
function voting (app, post) {
  let mine = 0
  let isOwn = false
  let busy = false
  const score = h('b', { 'aria-hidden': 'true' })
  const said = h('span', { class: 'sr', role: 'status' })
  const button = (v, name, label) => h('button', { class: 'vote', type: 'button', title: t(label), 'aria-label': t(label), onclick: () => cast(v) }, icon(name, 20))
  const up = button(1, 'up', 'votes.up')
  const down = button(-1, 'down', 'votes.down')
  const node = h('div', { class: 'votes', role: 'group', 'aria-label': t('votes.label') }, up, score, down, said)

  function paint () {
    score.textContent = num(post.score)
    score.title = said.textContent = t('votes.count', post)
    up.setAttribute('aria-pressed', String(mine === 1))
    down.setAttribute('aria-pressed', String(mine === -1))
    // Nobody votes on what they wrote.
    up.disabled = down.disabled = isOwn
  }

  async function cast (v) {
    if (busy || !await app.community.ready() || await app.community.isMine(post)) return
    if (busy) return
    busy = true
    const before = { count: { up: post.up, down: post.down, score: post.score }, mine }
    const wanted = mine === v ? 0 : v
    Object.assign(post, counted(post, mine, wanted))
    mine = wanted
    paint()
    try {
      Object.assign(post, await app.community.vote(post, wanted))
    } catch (err) {
      console.warn('Could not vote:', err)
      Object.assign(post, before.count)
      mine = before.mine
      toast(t('posts.failed'))
    }
    busy = false
    paint()
  }

  node.refresh = async () => {
    const [votes, own] = await Promise.all([app.community.votes(), app.community.isMine(post)])
    mine = votes[post.id] || 0
    isOwn = own
    paint()
  }
  paint()
  node.refresh()
  return node
}

/** Where a request stands, and what was answered. */
const answerTo = post => (post.reply || post.link) && h('div', { class: 'post-reply' },
  h('b', null, t('asks.reply')),
  post.reply && h('p', { class: 'post-text' }, post.reply),
  post.link && h('a', { href: post.link, rel: 'noopener' }, t('asks.see')))

/** Lets whoever looks after the site answer a request. */
function answering (app, post, changed) {
  const state = h('select', { 'aria-label': t('asks.state') }, ['open', 'doing', 'done', 'no'].map(name =>
    h('option', { value: name, selected: name === post.state }, t(`asks.state.${name}`))))
  const reply = h('textarea', { rows: 3, maxlength: 2000, 'aria-label': t('asks.reply'), placeholder: t('asks.reply') })
  const link = h('input', { type: 'text', maxlength: 300, 'aria-label': t('asks.link'), placeholder: t('asks.link') })
  reply.value = post.reply || ''
  link.value = post.link || ''
  return h('details', { class: 'options' }, h('summary', null, t('asks.answer')),
    h('form', {
      class: 'sign',
      onsubmit: async e => {
        e.preventDefault()
        const answer = { state: state.value, reply: reply.value.trim(), link: link.value.trim() }
        try {
          await app.community.answer(post.id, answer)
          Object.assign(post, answer)
          changed()
        } catch (err) {
          console.warn('Could not answer:', err)
          toast(t('posts.failed'))
        }
      }
    }, state, reply, link, h('button', { class: 'btn btn-main', type: 'submit' }, t('asks.save'))))
}

/** A note or a request. `withPlace` says what it is about. `gone` runs after it is removed. */
export function postItem (app, post, { withPlace, gone }) {
  const item = h('li', { class: 'post', 'data-id': post.id })

  function draw () {
    const place = withPlace && post.about && h('p', { class: 'post-place' })
    if (place) {
      placeOf(app, post.about).then(x => fill(place,
        h(x.link ? 'a' : 'span', { href: x.link, lang: 'pt-BR' }, x.title), x.from && h('span', { lang: 'pt-BR' }, ` · ${x.from}`)))
    }
    const remove = h('button', {
      class: 'link',
      type: 'button',
      hidden: true,
      onclick: async () => {
        if (!window.confirm(t('posts.sure'))) return
        try {
          await app.community.remove(post)
          gone(post)
        } catch (err) {
          console.warn('Could not remove:', err)
          toast(t('posts.failed'))
        }
      }
    }, t('posts.remove'))
    const desk = post.kind === 'asks' && h('div')
    const votes = voting(app, post)
    const text = h('p', { class: 'post-text', lang: post.lang === 'en' ? 'en' : 'pt-BR' }, post.text)
    fill(item, votes, h('div', { class: 'post-body' },
      place,
      post.kind === 'asks' && post.state !== 'open' && h('p', { class: `post-state is-${post.state}` }, t(`asks.state.${post.state}`)),
      isHidden(post) ? h('details', null, h('summary', null, t('posts.hidden')), text) : text,
      answerTo(post),
      h('p', { class: 'post-by' },
        [post.name || t('posts.nobody'), day(post.at), post.edited && t('posts.edited')].filter(Boolean).join(' · '), ' ', remove),
      desk))
    item.refresh = async () => {
      votes.refresh()
      const [admin, own] = await Promise.all([app.community.isAdmin(), app.community.isMine(post)])
      remove.hidden = !(admin || own)
      if (desk) fill(desk, admin && answering(app, post, draw))
    }
    item.refresh()
  }
  draw()
  return item
}

/** Runs `load` once `node` is about to come into view. What is above the page as it is read
 * waits, so it does not push the text down. */
export function whenSeen (node, load) {
  const observer = new window.IntersectionObserver(entries => {
    if (!entries.some(x => x.isIntersecting)) return
    observer.disconnect()
    load()
  }, { rootMargin: '0px 0px 200px' })
  observer.observe(node)
}

/** The name to publish under, with what publishing means. */
export function signature (app) {
  const name = h('input', { type: 'text', maxlength: LONGEST.name, placeholder: t('posts.nobody'), autocomplete: 'nickname' })
  name.value = app.community.name()
  return {
    node: h('label', { class: 'sign-name' }, h('span', null, t('posts.signAs')), name, h('small', null, t('posts.public'))),
    value: () => name.value.trim()
  }
}
