import { h, rich } from '../dom.js'
import { t } from '../i18n.js'

export function aboutView ({ index }) {
  return {
    title: t('about.title'),
    banner: h('div', { class: 'wrap banner' }, h('h1', { tabindex: '-1' }, t('about.title'))),
    node: h('div', { class: 'wrap prose' }, t('about.body', index.totals).map(([title, paragraphs]) => [
      title && h('h2', null, title),
      paragraphs.map(text => h('p', null, rich(text)))
    ]))
  }
}
