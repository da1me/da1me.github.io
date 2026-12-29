// Checks the files made by `npm run build` before they are published.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createSearch } from '../src/search.js'
import { TOPIC_IDS, findTopic } from '../src/topics.js'
import { wholeKey } from '../src/routes.js'
import { fold, cleanText, hymnalKey } from '../src/text.js'
import { inOrder } from '../src/links.js'
import { groupLines } from '../src/bars.js'

const built = fs.existsSync('hinos/site/index.json')
const options = { skip: built ? false : 'run `npm run build` first' }
const read = name => JSON.parse(fs.readFileSync(`hinos/site/${name}.json`, 'utf8'))
const index = built && read('index')
const pages = built && index.hymnals.map(x => read(x.k))

test('every hymnal has its page, with as many hymns as announced', options, () => {
  assert.equal(new Set(index.hymnals.map(x => x.k)).size, index.totals.hymnals)
  index.hymnals.forEach((x, h) => {
    assert.equal(pages[h].hymns.filter(hymn => !hymn.gone).length, x.n, x.k)
    assert.equal(inOrder(pages[h]).length, x.n, x.k)
    assert.match(pages[h].source, /^https:\/\/nossairmandade\.com\//, x.k)
    pages[h].hymns.forEach(hymn => assert.ok(hymn.t || !hymn.pt.length, `${x.k} ${hymn.n} has no title`))
  })
})

test('references between hymns lead to the hymn they name', options, () => {
  pages.forEach(page => page.hymns.forEach(hymn => {
    [...(hymn.same || []), ...(hymn.related || [])].forEach(([h, i, n, title]) => {
      const to = pages[h].hymns[i]
      assert.equal(to.n, n)
      assert.equal(to.t, title)
      assert.notEqual(to, hymn)
    })
  }))
  pages.forEach(page => page.near.forEach(([h]) => assert.ok(index.hymnals[h])))
})

test('texts are clean, and translations are apart from the originals', options, () => {
  const all = pages.flatMap(page => page.hymns)
  const english = /\b(the|and|with|my|you)\b.*\b(the|and|of|is|to|my|you)\b/i
  const mixed = all.flatMap(hymn => hymn.pt.filter(s => english.test(s)))
  assert.deepEqual(mixed, [])
  all.forEach(hymn => [...hymn.pt, ...(hymn.en || [])].forEach(s => {
    assert.ok(s.trim(), hymn.t)
    assert.doesNotMatch(s, /<\w|&#|\ufeff/, hymn.t)
  }))
})

test('saved favourites and notes still find their hymns', options, () => {
  // hinos/td.json never changes: what people saved points to its titles and positions.
  const { hinarios } = JSON.parse(fs.readFileSync('hinos/td.json', 'utf8'))
  const saved = new Map(hinarios.map(x => [hymnalKey(x), x.hinos]))
  const corrected = new Set(['Flor em Botão'])
  index.hymnals.forEach((x, h) => saved.get(x.k).forEach((old, i) => {
    const now = pages[h].hymns[i]
    if (fold(old.title) && !corrected.has(now.t)) assert.equal(fold(now.t), fold(cleanText(old.title)), `${x.k} ${i + 1}`)
  }))
})

test('every stanza has as many bar marks as lines', options, () => {
  let barred = 0
  pages.flatMap(page => page.hymns).forEach(hymn => {
    [[hymn.pt, hymn.bars], [hymn.en, hymn.enBars]].forEach(([texts, bars]) => {
      if (!bars) return
      barred += 1
      assert.equal(bars.length, texts.length, hymn.t)
      bars.forEach((marks, k) => {
        if (!marks) return
        assert.match(marks, /^p?([0-3]s?)+$/, hymn.t)
        const lines = JSON.stringify(groupLines(bars, k)).match(/(?<=[[,])\d+(?=[\],])/g).length
        assert.equal(lines, texts[k].split('\n').length, `${hymn.t}, stanza ${k + 1}`)
      })
    })
  })
  assert.ok(barred > 2000)
})

test('the count shown for a word is the count its search finds', options, () => {
  const search = createSearch(read('search'))
  assert.equal(search.size, index.totals.hymns)
  Object.values(index.themes).flat().forEach(([word, n]) => assert.equal(search.count(word), n, word))
})

test('every topic has hymns, as many as announced', options, () => {
  const { docs } = createSearch(read('search'))
  assert.deepEqual(Object.keys(index.topics), TOPIC_IDS)
  TOPIC_IDS.forEach(id => {
    assert.ok(index.topics[id] > 0, id)
    assert.equal(findTopic(docs, id).matches.length, index.topics[id], id)
  })
})

test('the title alone leads to every hymnal', options, () => {
  index.hymnals.forEach(x => assert.equal(wholeKey(index.hymnals, fold(x.t).replace(/ /g, '-')), x.k))
})

test('the first visit stays light', options, () => {
  assert.ok(fs.statSync('hinos/site/index.json').size < 40000)
})

test('the page asks only for files that exist', () => {
  const html = fs.readFileSync('index.html', 'utf8')
  const css = fs.readFileSync('assets/style.css', 'utf8')
  const manifest = JSON.parse(fs.readFileSync('assets/site.webmanifest', 'utf8'))
  const files = [
    ...[...html.matchAll(/(?:href|src)="(assets\/[^"]+)"/g)].map(m => m[1]),
    ...[...html.matchAll(/content="https:\/\/da1me\.github\.io\/([^"]+\.\w+)"/g)].map(m => m[1]),
    ...[...css.matchAll(/url\(([^)]+)\)/g)].map(m => `assets/${m[1]}`),
    ...manifest.icons.map(x => `assets/${x.src}`)
  ]
  assert.ok(files.length > 8)
  files.forEach(file => assert.ok(fs.existsSync(file), file))
})

test('everything the site serves is published', () => {
  const workflow = fs.readFileSync('.github/workflows/pages.yml', 'utf8')
  for (const name of ['index.html', '404.html', 'sw.js', 'assets', 'scripts/dist', 'hinos/site', 'hinos/td.json']) {
    assert.match(workflow, new RegExp(`cp [^\\n]*${name.replace('.', '\\.')}`), name)
  }
})
