import { h, rich } from '../dom.js'
import { t } from '../i18n.js'

/** Programs and archives around the hymns. */
export function toolsView () {
  return {
    title: t('tools.title'),
    banner: h('div', { class: 'wrap banner' }, h('h1', { tabindex: '-1' }, t('tools.title'))),
    node: h('div', { class: 'wrap prose' },
      h('p', null, t('tools.lead')),
      t('tools.list').map(({ title, entries }) => [
        h('h2', null, title),
        h('ul', { class: 'near catalogue', role: 'list' }, entries.map(([name, href, note]) => h('li', null,
          h('a', { href, rel: 'noopener' }, h('b', null, name)),
          h('span', null, note))))
      ]),
      h('h2', null, t('tools.add')),
      h('p', null, rich(t('tools.addNote'))))
  }
}
