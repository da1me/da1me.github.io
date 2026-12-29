// Hymnals as .lvr files, the format of O Livro da Floresta:
// https://github.com/livrodafloresta/lvr/blob/main/LVR-File-Definition.md
import { inOrder } from './links.js'
import { lvrStanzas } from './bars.js'

/** The format wants every word of a title with a capital. */
const capitals = title => title.replace(/(^|[\s(])(\p{Ll})/gu, (all, before, letter) => before + letter.toUpperCase())

/** The hymn as it was received, without its translation. A few are sung in two languages. */
function original ({ pt, en = [], bars, enBars, enFirst, both }) {
  const portuguese = lvrStanzas(pt, bars)
  const english = lvrStanzas(en, enBars)
  if (both) return enFirst ? [...english, ...portuguese] : [...portuguese, ...english]
  return enFirst || !pt.length ? english : portuguese
}

/** `hymnal` is its entry in the index, and `data` its own file. */
export function toLvr (hymnal, data) {
  const id = /hinario\/(\d+)/.exec(data.source)
  return {
    hinario: { title: hymnal.t, recebidopor: hymnal.p, ...(id && { noss_id: id[1] }) },
    songs: inOrder(data).map(i => data.hymns[i]).map(hymn => {
      const words = original(hymn)
      const title = hymn.untitled ? '' : capitals(hymn.t)
      return {
        hnumero: hymn.n,
        title,
        recebidopor: hymn.by || hymnal.p,
        ...(hymn.to && { ofereceupara: hymn.to }),
        ...(hymn.form && { notation: hymn.form }),
        words,
        ...(!words.length && (title ? { wm: 1 } : { missing: 1 })),
        ...(hymn.id && { noss_id: hymn.id })
      }
    })
  }
}
