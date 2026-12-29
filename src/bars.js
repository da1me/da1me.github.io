// The repetition bars that printed hymnals have beside the text. A stanza's bars are
// written as one mark per line: see readStanza in scripts/livro.js.

const read = marks => (marks.match(/\ds?/g) || []).map(mark => ({ bars: Number(mark[0]), stops: mark.length > 1 }))

/** The most bars any line of the hymn has. */
export const mostBars = list => Math.max(0, ...list.flatMap(marks => read(marks).map(line => line.bars)))

/**
 * The lines of stanza `at` as nested groups, one for each bar: a number is a line, and
 * { deep, joined, parts } is a bar. `deep` counts the bars from this one to the text,
 * and `joined` means that it comes down from the stanza before.
 */
export function groupLines (list, at) {
  const lines = read(list[at])
  let crossing = 0
  if (list[at][0] === 'p') {
    const last = read(list[at - 1]).pop()
    crossing = last.bars - (last.stops ? 1 : 0)
  }
  const group = (from, to, depth) => {
    const parts = []
    let i = from
    while (i < to) {
      const start = i++
      if (lines[start].bars <= depth) {
        parts.push(start)
        continue
      }
      // Only the bar nearest to the text stops at an "s".
      const goesOn = () => lines[i].bars > depth && !(lines[i - 1].stops && lines[i - 1].bars === depth + 1)
      while (i < to && goesOn()) i++
      const inner = group(start, i, depth + 1)
      parts.push({
        deep: 1 + Math.max(0, ...inner.map(part => part.deep || 0)),
        joined: start === 0 && depth < crossing,
        parts: inner
      })
    }
    return parts
  }
  return group(0, lines.length, 0)
}

/** The same marks as the lines of a .lvr file. A joined stanza goes on with the last one. */
export function lvrStanzas (texts, list) {
  const stanzas = []
  texts.forEach((text, at) => {
    const marks = (list && list[at]) || ''
    const bars = read(marks)
    const lines = text.split('\n').map((t, i) => {
      const line = { t }
      if (bars[i] && bars[i].bars) line.r = String(bars[i].bars)
      if (bars[i] && bars[i].stops) line.s = true
      return line
    })
    if (marks[0] === 'p') {
      lines[0].p = true
      stanzas[stanzas.length - 1].l.push(...lines)
    } else {
      stanzas.push({ l: lines })
    }
  })
  return stanzas
}
