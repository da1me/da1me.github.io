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
import { MEASURES } from '../src/stats.js'
import { portrait } from '../src/portrait.js'
import { random } from '../scripts/analysis.js'
import { CRITERIA as LIKENESS } from '../scripts/criteria.js'
import { NOT_SHOWN } from '../scripts/corpus.js'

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
    pages[h].hymns.forEach(hymn => { if (hymn.mix) assert.equal(hymn.mix.length, hymn.pt.length, hymn.t) })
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
  const mixed = all.filter(hymn => !hymn.mix).flatMap(hymn => hymn.pt.filter(s => english.test(s)))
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
  assert.equal(index.hymnals.filter(x => saved.has(x.k)).length, 64 - NOT_SHOWN.size)
  index.hymnals.forEach((x, h) => (saved.get(x.k) || []).forEach((old, i) => {
    const now = pages[h].hymns[i]
    if (fold(old.title) && !corrected.has(now.t)) assert.equal(fold(now.t), fold(cleanText(old.title)), `${x.k} ${i + 1}`)
  }))
})

test('a hymnal that is not shown is nowhere on the site', options, () => {
  const known = new Set(JSON.parse(fs.readFileSync('hinos/td.json', 'utf8')).hinarios.map(hymnalKey))
  const everything = fs.readdirSync('hinos/site').map(name => fs.readFileSync(`hinos/site/${name}`, 'utf8')).join('\n')
  NOT_SHOWN.forEach(key => {
    assert.ok(known.has(key), `${key} is not a hymnal`)
    assert.ok(!everything.includes(key), key)
    assert.ok(!fs.existsSync(`hinos/site/${key}.json`), key)
  })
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

test('every person has as many hymns as announced, and links to people that exist', options, () => {
  const { people, by } = read('people')
  assert.equal(people.filter(p => p.n).length, index.totals.people)
  assert.equal(new Set(people.map(p => p.k)).size, people.length)
  const { docs } = createSearch(read('search'))
  const count = new Map()
  docs.filter(doc => !doc.sameAs && doc.stanzas.length).forEach(doc => {
    const who = Array.isArray(by[doc.h]) ? by[doc.h][doc.i] : by[doc.h]
    if (who >= 0) count.set(who, (count.get(who) || 0) + 1)
  })
  people.forEach((p, i) => {
    assert.equal(count.get(i) || 0, p.n, p.t)
    if (p.m) assert.equal(p.m.length, MEASURES.length, p.t);
    (p.near || []).forEach(([other]) => assert.ok(people[other] && other !== i, p.t));
    [...(p.given || []), ...(p.to || []), ...(p.o || [])].forEach(([h, at, n, title]) => {
      assert.equal(pages[h].hymns[at].n, n, p.t)
      assert.equal(pages[h].hymns[at].t, title, p.t)
    })
  })
})

test('every star has a place, and every line joins two of them', options, () => {
  const { hymnals, people, words } = read('sky')
  const skies = read('skies')
  const known = read('people').people
  assert.deepEqual(people.nodes.filter(([k]) => !known.some(p => p.k === k)), [])
  const check = (name, stars, { xy, ties }) => {
    assert.equal(xy.length, stars, name)
    xy.flat().forEach(v => assert.ok(Number.isFinite(v), name))
    assert.ok(ties.length, name)
    ties.forEach(([a, b]) => assert.ok(xy[a] && xy[b] && a !== b, name))
    // A star that has lines keeps one, however few are asked for.
    const [tied, shown] = [ties, ties.filter(([, , , rank]) => rank < 1)].map(list => new Set(list.flatMap(([a, b]) => [a, b])))
    assert.equal(shown.size, tied.size, name)
  }
  check('hymnals', index.hymnals.length, hymnals)
  check('people', people.nodes.length, people)
  check('words', words.nodes.length, words)
  assert.deepEqual(Object.keys(skies.hymnals), LIKENESS.slice(1))
  assert.deepEqual(Object.keys(skies.people), [...LIKENESS.slice(1), 'offered'])
  assert.deepEqual(Object.keys(skies.words), ['use', 'rhyme'])
  Object.entries(skies.hymnals).forEach(([name, map]) => check(name, index.hymnals.length, map))
  Object.entries(skies.people).forEach(([name, map]) => check(name, people.nodes.length, map))
  Object.entries(skies.words).forEach(([name, map]) => check(name, (map.nodes || words.nodes).length, map))
})

test('the constellation opens on the criterion that knows a hymnal best', options, () => {
  const { tested } = read('sky')
  assert.deepEqual(Object.keys(tested).sort(), [...LIKENESS].sort())
  const shares = LIKENESS.map(name => tested[name].share)
  assert.equal(shares[0], Math.max(...shares))
  // By luck it would be less than 1%, as the page says.
  LIKENESS.forEach(name => assert.ok(tested[name].halves > 100 && tested[name].share > 5, name))
})

test('hymns drawn by lot do not seem to have anything of their own', options, () => {
  const search = createSearch(read('search'))
  const docs = [...new Map(search.docs.filter(doc => !doc.lang).map(doc => [doc.folded, doc])).values()]
  const rnd = random(5)
  const draws = [10, 40, 200].flatMap(size => Array.from({ length: 12 }, () =>
    portrait(docs.map(doc => [rnd(), doc]).sort((a, b) => a[0] - b[0]).slice(0, size).map(([, doc]) => doc), docs)))
  assert.ok(draws.filter(x => x.words.length || x.topics.length).length <= 5)
  // And a real search does.
  const found = new Set(search.find('sol lua').matches.map(x => `${x.h} ${x.i}`))
  assert.ok(portrait(docs.filter(doc => found.has(`${doc.h} ${doc.i}`)), docs, { skip: ['sol', 'lua'] }).words.some(([w]) => w === 'estrelas'))
})

test('every hymnal has a line to another in the constellation', options, () => {
  const { ties } = read('sky').hymnals
  const tied = new Set(ties.flatMap(([a, b]) => [a, b]))
  assert.deepEqual(index.hymnals.filter((x, h) => !tied.has(h)).map(x => x.k), [])
  // Those without a likeness of their own say what the line stands for instead.
  ties.forEach(([a, b, , , shared, sort]) => assert.equal(typeof shared === 'number', sort === 1, `${a} ${b}`))
  ties.forEach(([a, b, , , , , agree]) => assert.ok(agree >= 0 && agree <= LIKENESS.length, `${a} ${b}`))
})

test('a shared verse is found in as many hymns as the study says', options, () => {
  const search = createSearch(read('search'))
  const { verses } = read('study')
  verses.slice(0, 12).forEach(([text, hymns, people]) => {
    assert.ok(people <= hymns, text)
    // The search also finds the verse inside a longer one.
    assert.ok(search.find(`"${text}"`).matches.length >= hymns, text)
  })
})

test('the sentences about the whole corpus still hold', options, () => {
  const { voices, coverage } = read('study')
  const { findings } = index
  // "study.voicesNote" says so in both languages.
  assert.ok(voices.eu > voices.nos)
  assert.ok(voices.vos > voices.tu && voices.tu > voices.voce)
  assert.equal(findings.eu, voices.eu)
  // "Cem palavras fazem 60%…": the title rounds the same number.
  assert.equal(findings.hundred, Math.round(coverage.curve.find(([n]) => n === 100)[1]))
  coverage.curve.slice(1).forEach(([n, share], i) => assert.ok(n > coverage.curve[i][0] && share >= coverage.curve[i][1]))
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
