#!/usr/bin/env node
// Brings the hymns up to date with a newer file. Writes hinos/livro.json and says what
// changed. It publishes nothing.
//
//   npm run update             download the file if there is a newer one
//   npm run update -- a.json   read a copy already on this computer
//
// Where to download it from is private. On GitHub it comes from the secrets HYMNS_MANIFEST
// and HYMNS_FILE. On a computer, hinos/source.local.json, which git ignores, has
// { "manifest": address, "file": address }.
import fs from 'node:fs'
import crypto from 'node:crypto'
import { hymnalKey } from '../src/text.js'
import { NOT_SHOWN } from './corpus.js'
import { readLivro, changes } from './livro.js'

const SOURCE = 'hinos/source.local.json'
const TARGET = 'hinos/livro.json'
const read = name => JSON.parse(fs.readFileSync(name, 'utf8'))

const previous = fs.existsSync(TARGET) ? read(TARGET) : { version: '', hymnals: {} }

async function get (address) {
  const response = await fetch(address)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return Buffer.from(await response.arrayBuffer())
}

function addresses () {
  const { HYMNS_MANIFEST: manifest, HYMNS_FILE: file } = process.env
  if (manifest && file) return { manifest, file }
  if (fs.existsSync(SOURCE)) return read(SOURCE)
  console.error(`${SOURCE} is not on this computer. To read a copy: npm run update -- a.json`)
  process.exit(1)
}

async function download () {
  const source = addresses()
  const manifest = JSON.parse(await get(source.manifest))
  if (manifest.sha256 === previous.version) return null
  const file = await get(source.file)
  if (fingerprint(file) !== manifest.sha256) throw new Error('The file is not the one its manifest describes. Try again later.')
  return { version: manifest.sha256, file: JSON.parse(file) }
}

/** `version` only tells one file from the next. */
const fingerprint = file => crypto.createHash('sha256').update(file).digest('hex')

const copy = process.argv[2]
const latest = copy
  ? { version: fingerprint(fs.readFileSync(copy)), file: read(copy) }
  : await download()

if (!latest) {
  console.log('There is nothing newer.')
  process.exit()
}

const sources = read('hinos/sources.json')
const site = read('hinos/td.json').hinarios.map(h => ({
  key: hymnalKey(h),
  person: h.person,
  source: h.url || sources[hymnalKey(h)] || '',
  hymns: h.hinos.map(x => ({ n: x.index, t: x.title }))
}))
const { hymnals, absent } = readLivro(latest.file, site, previous.hymnals)

// One hymn per line, so a change is easy to read in git.
const line = value => JSON.stringify(value)
const books = Object.entries(hymnals).map(([key, { hymns, ...book }]) =>
  `${line(key)}: ${line(book).slice(0, -1)},"hymns":[\n${hymns.map(line).join(',\n')}\n]}`)
fs.writeFileSync(TARGET, `{"version":${line(latest.version)},"hymnals":{\n${books.join(',\n')}\n}}\n`)

const list = (title, items) => items.length && console.log(`\n${title}\n${items.map(x => `  ${x}`).join('\n')}`)
console.log(`${Object.keys(hymnals).length} hymnals.`)
list('Changed:', changes(previous.hymnals, hymnals))
list('In the 2024 copy but not in the file (they stay as they were; find out why):', absent.filter(key => !NOT_SHOWN.has(key)))
console.log('\nLook at the changes with `git diff --stat hinos/livro.json`, then run `npm run build && npm test`.')
