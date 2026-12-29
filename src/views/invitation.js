import { h, rich } from '../dom.js'
import { t } from '../i18n.js'

const ISSUES = 'https://github.com/da1me/da1me.github.io/issues/new'

/** Opens a message already begun, so nobody faces an empty page. */
const letter = kind => {
  const { title, body } = t(`invite.letter.${kind}`)
  return `${ISSUES}?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`
}

/** Asks those who keep, received or publish hymns to send them. */
export const invitation = () => h('section', { class: 'band invite', id: 'convite' }, h('div', { class: 'wrap' },
  h('h2', null, t('invite.title')),
  t('invite.body').map(text => h('p', null, rich(text))),
  h('div', { class: 'row' },
    h('a', { class: 'btn btn-main', href: letter('add'), rel: 'noopener' }, t('invite.add')),
    h('a', { class: 'btn', href: letter('fix'), rel: 'noopener' }, t('invite.fix'))),
  h('p', { class: 'small' }, rich(t('invite.note')))
))
