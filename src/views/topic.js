import { h, fill, rich, typeset } from '../dom.js'
import { t } from '../i18n.js'
import { findTopic, markTopic, isTopic, speaksOf } from '../topics.js'
import { homeLink, topicLink } from '../links.js'
import { hymnSearch } from '../corpus.js'
import { missing, showMore } from './parts.js'
import { facets, hitItem, toHymns } from './search.js'
import { studyHolder, studyOf } from './portrait.js'

/** The hymns on one topic, each with the stanza that says most about it. */
export async function topicView (app, { id, key }) {
  if (!isTopic(id)) return missing()
  const { hymnals } = app.index
  const chosen = hymnals.findIndex(x => x.k === key)
  const name = t(`topic.${id}`)
  const { docs } = await hymnSearch()
  const { matches, byHymnal } = findTopic(docs, id, { hymnal: chosen })
  const study = studyHolder()
  study.ask(() => studyOf(app, {
    matches,
    byHymnal,
    link: hymnal => topicLink(id, hymnal),
    isMatch: line => speaksOf(line, id),
    skipTopics: [id, 'so-deus', id === 'so-deus' && 'deus'],
    hymnal: chosen,
    everywhere: chosen < 0 ? byHymnal : findTopic(docs, id).byHymnal
  }))
  const count = chosen < 0
    ? t('topic.count', { n: matches.length, m: byHymnal.length })
    : t('topic.countIn', { n: matches.length, title: typeset(hymnals[chosen].t) })
  const mark = text => markTopic(text, id)
  const body = h('div')
  fill(body,
    h('p', { class: 'lead' }, count, id === 'so-deus' && ` ${t('topic.only')}`),
    study.node,
    h('h2', { id: 'hinos' }, t('portrait.hymns', matches.length)),
    chosen < 0 && facets(app.index, byHymnal, hymnal => topicLink(id, hymnal)),
    showMore(matches, 20, 40, x => hitItem(app, x, { lang: 'pt-BR', mark }), t('results.more')),
    h('p', { class: 'small topic-note' }, rich(t('topic.note'))))
  return {
    title: name,
    node: h('div', { class: 'wrap found' },
      h('div', { class: 'found-head' },
        h('h1', { class: 'found-title', tabindex: '-1' }, name),
        h('div', { class: 'row' },
          toHymns(matches.length),
          chosen >= 0 && h('a', { class: 'link', href: topicLink(id) }, t('hymnal.clear')),
          h('a', { class: 'link', href: homeLink('assuntos') }, t('topics.all')))),
      body)
  }
}
