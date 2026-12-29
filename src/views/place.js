import { typeset } from '../dom.js'
import { t } from '../i18n.js'
import { loadHymnal, loadPeople } from '../data.js'
import { written } from '../lexicon.js'
import { hymnalLink, hymnLink, personLink, wordLink, readId } from '../links.js'
import { hymnTitle, whose } from './parts.js'

/**
 * What a saved or shared text is about: { kind, title, from, link, hi, i }. `hi` and `i` put
 * hymnals and hymns in their order. Without a link, there is no such thing on the site. The
 * id is as in links.js.
 */
export async function placeOf (app, id) {
  const { hymnals } = app.index
  const last = { hi: hymnals.length, i: -1, from: '' }
  if (id.startsWith('w.')) return { ...last, kind: 'word', title: written(id.slice(2)), link: wordLink(id.slice(2)) }
  if (id.startsWith('p.')) {
    const key = id.slice(2)
    let person = { t: key.replace(/-/g, ' ') }
    try {
      person = (await loadPeople()).people.find(p => p.k === key) || {}
    } catch (err) { /* the link still opens the page */ }
    return { ...last, kind: 'person', title: person.t || key, from: person.n ? t('count.hymns', person.n) : '', link: person.t && personLink(key) }
  }

  const { key, i } = readId(id)
  const kind = i < 0 ? 'hymnal' : 'hymn'
  const hi = hymnals.findIndex(x => x.k === key)
  const hymnal = hymnals[hi]
  // A hymnal that left the site keeps its line, so a note is never lost.
  if (!hymnal) return { ...last, kind, i, title: key }
  if (i < 0) return { kind, hi, i, title: typeset(hymnal.t), from: whose(hymnal), link: hymnalLink(key) }
  // A book not yet available offline must not hide the other items.
  let hymn
  try {
    hymn = (await loadHymnal(key)).hymns[i]
  } catch (err) {
    return { kind, hi, i, title: typeset(hymnal.t), from: t(navigator.onLine ? 'load.failedNote' : 'load.offlineNote'), link: hymnLink(key, i) }
  }
  const n = hymn ? hymn.n : i + 1
  return { kind, hi, i, title: hymnTitle(hymn ? hymn.t : '', n), from: `${typeset(hymnal.t)}, ${n}`, link: hymn && hymnLink(key, i) }
}
