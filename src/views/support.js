import { h, copy, icon, rich } from '../dom.js'
import { t } from '../i18n.js'

/** The wallet of the Æterni Anima collective. assets/qr-bitcoin.svg holds the same address. */
export const WALLET = 'bc1qjw72xa6c8c924j8aj8y737q56let8envx4j0xd'

const way = (name, ...children) => h('section', { class: 'card' },
  h('h2', null, t(`support.${name}`)),
  h('p', null, rich(t(`support.${name}Note`))),
  children)

/** Ways to give money or help to the work on the site. */
export function supportView () {
  return {
    title: t('support.title'),
    banner: h('div', { class: 'wrap banner' }, h('h1', { tabindex: '-1' }, t('support.title'))),
    node: h('div', { class: 'wrap prose support' },
      h('p', null, t('support.lead')),
      h('p', null, t('support.hymns')),
      h('div', { class: 'ways' },
        way('sponsors',
          h('div', { class: 'row' }, h('a', { class: 'btn btn-main', href: 'https://github.com/sponsors/ttm', rel: 'noopener' }, t('support.sponsorsGo'), icon('out', 16)))),
        way('bitcoin',
          h('img', { src: 'assets/qr-bitcoin.svg', width: 148, height: 148, alt: t('support.qr') }),
          h('p', null, h('code', null, WALLET)),
          h('div', { class: 'row' },
            h('button', { class: 'btn btn-main', type: 'button', onclick: () => copy(WALLET, t('support.copied'), t('support.copyFailed')) }, t('support.copy')),
            h('a', { class: 'btn', href: `bitcoin:${WALLET}` }, t('support.wallet')))),
        way('bank'),
        way('time')))
  }
}
