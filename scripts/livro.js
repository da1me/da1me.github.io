// Reads the file that the hymns come from, with the repetition bars. Pure functions, used
// by updateHymns.js.
import { fold, hymnalKey } from '../src/text.js'

const number = url => (/hinario\/(\d+)/.exec(url) || [])[1]

/**
 * The file keeps in one stanza what a bar holds together, blank lines included. Here
 * those are stanzas of their own, as they look on paper: [text, bars].
 *
 * `bars` has a mark for each line: "0" to "3" bars, followed by "s" where the inner bar
 * stops. A "p" at the start means that the bars come from the stanza before. It is ''
 * when there is nothing to mark.
 */
function readStanza ({ l }) {
  const stanzas = []
  let before
  l.filter(line => line.t.trim()).forEach(line => {
    const bars = Number(line.r || 0)
    if (!before || line.p) {
      const crossing = before && Math.min(bars, before.r - (before.s ? 1 : 0)) > 0
      stanzas.push({ lines: [], marks: crossing ? 'p' : '' })
    }
    const stanza = stanzas[stanzas.length - 1]
    stanza.lines.push(line.t)
    stanza.marks += `${bars}${bars && line.s ? 's' : ''}`
    before = { r: bars, s: bars && line.s }
  })
  return stanzas.map(({ lines, marks }) => [lines.join('\n'), /[^0]/.test(marks) ? marks : ''])
}

// The site writes "ofertado a" before it, so "Para meu pai" loses its "para".
const tidyName = name => name.trim()
  .replace(/^para\s+/i, '')
  .replace(/^the memory of /, 'à memória de ')
  .replace(/^Aos /, 'aos ')
  .replace(/ (?:&|E) /g, ' e ')

function readSong (song, n, people, person) {
  const hymn = { id: song.nid || '', n, t: song.t || '' }
  const name = song.aid && people[song.aid] ? people[song.aid].t : ''
  const known = fold(person)
  if (name && !(known && (known.includes(fold(name)) || fold(name).includes(known)))) hymn.by = name
  if (song.of) hymn.to = tidyName(song.of)
  if (song.n) hymn.form = song.n.replace('waltz', 'valsa')
  if (song.audio === '1') hymn.audio = 1
  const stanzas = (song.w || []).flatMap(readStanza)
  if (stanzas.length) hymn.w = stanzas
  return hymn
}

/**
 * Give every hymn the position it already had: favourites, notes and shared links
 * depend on it. New hymns come after the others, and one that left keeps its place,
 * empty. `order` says how to show them, when that is not the order of the positions.
 */
export function placeHymns (before, now) {
  const free = new Set(now)
  const take = match => {
    const hymn = [...free].find(match)
    if (hymn) free.delete(hymn)
    return hymn
  }
  const placed = before.map(old => old.id ? take(x => x.id === old.id) : undefined)
  // The first time, the hymns are known only by title and number.
  const nameless = f => before.forEach((old, i) => { if (!old.id && !placed[i]) placed[i] = f(old) })
  nameless(old => fold(old.t) && (
    take(x => x.n === old.n && fold(x.t) === fold(old.t)) || take(x => fold(x.t) === fold(old.t))))
  nameless(old => take(x => x.n === old.n))

  const hymns = placed.map((hymn, i) => hymn || { id: before[i].id || '', n: before[i].n, t: before[i].t, gone: 1 })
  hymns.push(...now.filter(x => free.has(x)))
  const order = now.map(x => hymns.indexOf(x))
  return order.length === hymns.length && order.every((at, i) => at === i) ? { hymns } : { hymns, order }
}

/**
 * The person a hymnal is under: whoever received more than half of its hymns, or '' for
 * one that gathers hymns from many. A collection for a work, such as "Cura 1", takes most
 * of its hymns from other hymnals, so there one person must have nearly all of them.
 * Where the hymns name nobody, the file's own list may.
 */
function personOf (book, songs, people) {
  const name = id => (people[id] ? people[id].t : '')
  const received = new Map()
  songs.map(x => name(x.aid)).filter(Boolean).forEach(x => received.set(x, (received.get(x) || 0) + 1))
  const [most] = [...received].sort((a, b) => b[1] - a[1])
  const elsewhere = songs.filter(x => (x.hids || []).length > 1).length
  const enough = elsewhere > songs.length / 2 ? 0.9 : 0.5
  if (most && most[1] > songs.length * enough) return most[0]
  const named = [].concat(book.aid || []).map(name).filter(Boolean)
  return named.length === 1 && received.size < 2 ? named[0] : ''
}

/**
 * `site` has the hymnals of the 2024 copy: { key, person, source, hymns: [{ n, t }] }.
 * `previous` is what the last update kept. The file may have others, which come in with
 * the number (`id`) and person (`p`) they had the first time, so their key never changes.
 *
 * A hymnal of the 2024 copy that is not in the file stays as it was. One that came from
 * the file and left it goes away, except for the numbers and titles that hold its places.
 */
export function readLivro (file, site, previous = {}) {
  const byNumber = new Map(Object.values(file.h).map(h => [h.hnid, h]))
  const hymnals = {}
  const absent = []
  const read = (book, person) => book.sids.map(x => readSong(file.s[x.sid], x['#'], file.a, person))
  site.forEach(({ key, person, source, hymns }) => {
    const book = byNumber.get(number(source))
    if (!book) {
      absent.push(key)
      if (previous[key]) hymnals[key] = previous[key]
      return
    }
    byNumber.delete(book.hnid)
    hymnals[key] = { t: book.t, ...placeHymns(previous[key] ? previous[key].hymns : hymns, read(book, person)) }
  })
  Object.entries(previous).filter(([, old]) => old.id).forEach(([key, old]) => {
    const book = byNumber.get(old.id)
    byNumber.delete(old.id)
    hymnals[key] = { t: book ? book.t : old.t, p: old.p, id: old.id, ...placeHymns(old.hymns, book ? read(book, old.p) : []) }
  })
  const others = [...byNumber.values()].sort((a, b) => a.hnid - b.hnid)
  others.forEach(book => {
    const person = personOf(book, book.sids.map(x => file.s[x.sid]), file.a)
    let key = hymnalKey({ title: book.t, person })
    if (hymnals[key]) key += `-${book.hnid}`
    hymnals[key] = { t: book.t, p: person, id: book.hnid, ...placeHymns([], read(book, person)) }
  })
  return { hymnals, absent }
}

/** What an update changed, for whoever runs it to read. */
export function changes (before, after) {
  const lines = []
  const text = hymn => (hymn.w || []).map(([words]) => words).join('\n\n')
  Object.entries(after).forEach(([key, book]) => {
    const old = before[key]
    if (!old) return lines.push(`${key}: new, with ${book.hymns.length} hymns`)
    if (old.t !== book.t) lines.push(`${key}: now called "${book.t}"`)
    book.hymns.forEach((hymn, i) => {
      const was = old.hymns[i]
      const say = what => lines.push(`${key} ${hymn.n}, ${hymn.t || 'no title'}: ${what}`)
      if (!was) say('new')
      else if (hymn.gone && !was.gone) say('no longer there')
      else if (text(was) && !text(hymn)) say('lost its text')
      else if (text(was) !== text(hymn)) say('text changed')
    })
  })
  return lines
}
