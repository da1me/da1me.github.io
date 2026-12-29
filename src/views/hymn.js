import { h, fill, icon, store, typeset, marked } from '../dom.js'
import { t, getLang } from '../i18n.js'
import { written } from '../lexicon.js'
import { loadHymnal } from '../data.js'
import { hymnalLink, hymnLink, hymnId, personLink, inOrder } from '../links.js'
import { groupLines, mostBars } from '../bars.js'
import { favouriteButton, shareButton, missing, hymnTitle, personName, whose } from './parts.js'
import { hymnStudy } from './hymnStudy.js'
import { notes } from './notes.js'
import { jumpButton } from './hymnList.js'
import { autoScroll } from './scroll.js'

const SIZES = ['0.9', '1', '1.15', '1.35', '1.6']

/** The size of the letters, remembered between hymns. */
function sizeButtons (sheet) {
  let at = SIZES.indexOf(store.get('aeterni-size'))
  if (at < 0) at = 1
  const button = (step, name, label) => h('button', {
    class: 'icon-btn',
    type: 'button',
    title: t(name),
    'aria-label': t(name),
    onclick: () => {
      at = Math.min(Math.max(at + step, 0), SIZES.length - 1)
      store.set('aeterni-size', SIZES[at])
      apply()
    }
  }, h('span', { class: 'size-a', 'aria-hidden': 'true' }, label))
  const smaller = button(-1, 'hymn.smaller', 'A−')
  const larger = button(1, 'hymn.larger', 'A+')
  const apply = () => {
    sheet.style.setProperty('--size', SIZES[at])
    smaller.disabled = at === 0
    larger.disabled = at === SIZES.length - 1
  }
  apply()
  return [smaller, larger]
}

/** Split the pieces of a stanza, some of them marked, into its lines. */
function linesOf (pieces) {
  const lines = [[]]
  pieces.forEach(([text, on]) => text.split('\n').forEach((part, i) => {
    if (i) lines.push([])
    if (part) lines[lines.length - 1].push([part, on])
  }))
  return lines
}

/** A stanza with the bars that tell which lines are repeated. */
function barred (pieces, groups, attributes) {
  const lines = linesOf(pieces)
  const draw = part => typeof part === 'number'
    ? h('span', { class: 'verse' }, marked(lines[part]))
    : h('span', { class: part.joined ? 'rep is-joined' : 'rep', role: 'group', 'aria-label': t('hymn.repeats'), vars: { '--deep': part.deep } }, part.parts.map(draw))
  return h('p', attributes, groups.map(draw))
}

export async function hymnView (app, { key, at }) {
  const hi = app.index.hymnals.findIndex(x => x.k === key)
  const hymnal = app.index.hymnals[hi]
  if (!hymnal) return missing()
  const data = await loadHymnal(key)
  const i = Number(at) - 1
  const hymn = data.hymns[i]
  if (!hymn) return missing()

  const title = hymnTitle(hymn.t, hymn.n)

  const hasPt = hymn.pt.length > 0
  const hasEn = Boolean(hymn.en && hymn.en.length)
  const paired = hasPt && hasEn && hymn.pt.length === hymn.en.length
  const found = app.found && app.found.id === hymnId(key, i) ? app.found : null
  const received = hymn.lang === 'es' ? 'es' : 'pt-BR'
  /** Stanza `k` as it is in `pt` or in `en`. `alone`: with only its own language above it. */
  const verse = (side, k, alone) => {
    const english = side === 'en'
    // A hymn sung in two languages says which one each stanza is in.
    const lang = english || (hymn.mix && hymn.mix[k] === 'e') ? 'en' : received
    const text = typeset((english ? hymn.en : hymn.pt)[k])
    const bars = english ? hymn.enBars : hymn.bars
    const pieces = found && (found.lang === side || (found.lang === 'pt-BR' && !hasPt)) ? found.mark(text) : [[text, false]]
    if (!bars) return h('p', { class: 'stanza', lang }, marked(pieces))
    const attributes = { class: 'stanza is-barred', lang, vars: { '--bars': mostBars(bars) } }
    // A bar cannot come down from the stanza before if a translation is in between.
    const groups = bars[k] ? groupLines(alone ? bars : bars.map(x => x.replace('p', '')), k) : null
    return groups ? barred(pieces, groups, attributes) : h('p', attributes, marked(pieces))
  }

  const barsNote = (hymn.bars || hymn.enBars) && h('span', null, t('hymn.barsNote'))
  const sheet = h('div', { class: 'sheet' })
  const versions = h('div', { class: 'seg', role: 'group', 'aria-label': t('hymn.version') })

  function show (mode) {
    sheet.dataset.mode = mode
    versions.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)))
    if (barsNote) barsNote.hidden = !(mode === 'en' ? hymn.enBars : mode === 'pt' ? hymn.bars : true)
    if (mode !== 'both') {
      const list = mode === 'en' ? hymn.en : hymn.pt
      fill(sheet, list.map((_, k) => verse(mode === 'en' ? 'en' : 'pt-BR', k, true)))
    } else if (paired) {
      fill(sheet, hymn.pt.map((_, k) => h('div', { class: 'pairing' }, verse('pt-BR', k), verse('en', k))))
    } else {
      // The two versions break their stanzas differently, so set them whole.
      fill(sheet, h('div', { class: 'pairing' },
        h('div', null, hymn.pt.map((_, k) => verse('pt-BR', k, true))),
        h('div', null, hymn.en.map((_, k) => verse('en', k, true)))))
    }
  }

  if (hasPt && hasEn) {
    versions.append(...['pt', 'en', 'both'].map(mode => h('button', {
      type: 'button',
      'data-mode': mode,
      'aria-pressed': 'false',
      onclick: () => {
        store.set('aeterni-version', mode)
        show(mode)
      }
    }, t(`hymn.${mode}`))))
    const chosen = store.get('aeterni-version')
    const first = found && found.lang === 'en' ? 'both' : getLang() === 'en' ? 'both' : 'pt'
    const hidesMatch = found && ((chosen === 'pt' && found.lang === 'en') || (chosen === 'en' && found.lang === 'pt-BR'))
    show(hidesMatch ? 'both' : ['pt', 'en', 'both'].includes(chosen) ? chosen : first)
  } else if (hasPt) {
    show('pt')
    if (getLang() === 'en' && hymn.lang !== 'en') {
      const from = hymn.lang === 'es' ? 'es' : 'pt'
      const text = encodeURIComponent(hymn.pt.join('\n\n'))
      sheet.prepend(h('p', { class: 'small' }, t('hymn.noEnglish'), ' ',
        h('a', { href: `https://translate.google.com/?sl=${from}&tl=en&text=${text}`, target: '_blank', rel: 'noopener' }, t('hymn.machine'))))
    }
  } else if (hasEn) {
    show('en')
    sheet.prepend(h('p', { class: 'small' }, t('hymn.englishOnly')))
  } else {
    sheet.append(h('p', null, t(hymn.gone ? 'hymn.gone' : 'hymn.missing')))
  }

  const turn = (to, name, side) => {
    const next = data.hymns[to]
    if (!next) return h('span', { class: `turn turn-${side}` })
    return h('a', { class: `turn turn-${side}`, href: hymnLink(key, to), rel: side, 'aria-label': `${t(name)}: ${next.n}. ${hymnTitle(next.t, next.n)}` },
      side === 'prev' && icon('left'),
      h('span', { lang: 'pt-BR' }, h('small', null, next.n), hymnTitle(next.t, next.n)),
      side === 'next' && icon('right')
    )
  }

  const place = ([h2, i2, n, name]) => ({ to: app.index.hymnals[h2], link: hymnLink(app.index.hymnals[h2].k, i2), n, name })
  const order = inOrder(data)
  const here = order.indexOf(i)
  const before = order[here - 1]
  const after = here < 0 ? undefined : order[here + 1]
  const page = hymn.id && !hymn.gone ? `https://nossairmandade.com/hymn/${hymn.id}` : data.source
  const details = [
    hymn.lang && hasPt && hasEn && t('hymn.received.en'),
    hymn.form && t('hymn.form', hymn.form),
    hymn.to && (hymn.toWho ? h('a', { href: personLink(hymn.toWho) }, t('hymn.to', hymn.to)) : t('hymn.to', hymn.to))
  ].filter(Boolean).flatMap((x, k) => (k ? [' · ', x] : [x]))
  const author = hymn.by ? personName(hymn.who, hymn.by) : hymnal.p ? personName(data.who, hymnal.p) : null
  const turns = h('nav', { class: 'turns', 'aria-label': hymnal.t },
    turn(before, 'hymn.prev', 'prev'),
    here >= 0 && jumpButton(hymnal, data, i),
    turn(after, 'hymn.next', 'next'))
  const scroll = autoScroll(sheet, turns)

  return {
    title: `${title} · ${hymnal.t}`,
    attach () {
      store.set('aeterni-last', JSON.stringify({ key, i, n: hymn.n, title }))
      scroll.attach()
    },
    detach: scroll.detach,
    keys: { ArrowLeft: before !== undefined && hymnLink(key, before), ArrowRight: after !== undefined && hymnLink(key, after) },
    banner: h('div', { class: 'wrap banner banner-slim' },
      h('p', { class: 'crumbs' }, h('a', { href: hymnalLink(key), lang: 'pt-BR' }, icon('left', 18), typeset(hymnal.t)))),
    node: h('article', { class: 'wrap hymn' },
      h('header', { class: 'hymn-head' },
        h('p', { class: 'hymn-from' }, h('span', { class: 'paper' }, `${typeset(hymnal.t)}, `), hymn.n, author && [' · ', author]),
        h('h1', { lang: 'pt-BR', tabindex: '-1' }, title),
        details.length > 0 && h('p', { class: 'hymn-details' }, details),
        h('div', { class: 'row hymn-tools' },
          hasPt && hasEn && versions,
          (hasPt || hasEn) && h('div', { class: 'row tight' }, sizeButtons(sheet)),
          (hasPt || hasEn) && scroll.start,
          favouriteButton(app, hymnId(key, i)),
          shareButton(`${title} · ${hymnal.t}, ${whose(hymnal)}`),
          (hasPt || hasEn) && h('button', { class: 'icon-btn print', type: 'button', title: t('hymn.print'), 'aria-label': t('hymn.print'), onclick: () => window.print() }, icon('print'))
        )
      ),
      h('div', null, sheet,
        h('p', { class: 'small hymn-source' }, barsNote, page && h('a', { href: page, rel: 'noopener' }, t(hymn.audio ? 'hymn.listen' : 'hymnal.source'), icon('out', 16)))),
      turns,
      (hasPt || hasEn) && hymnStudy(app, hi, i),
      h('div', { class: 'pair after' },
        (hymn.same || hymn.related) && h('div', { class: 'stack' },
          hymn.same && h('section', null, h('h2', null, t('hymn.same')),
            h('ul', { class: 'near', role: 'list' }, hymn.same.map(place).map(x => h('li', null,
              h('a', { href: x.link, lang: 'pt-BR' }, h('b', null, `${typeset(x.to.t)}, ${x.n}`), h('span', null, whose(x.to))))))),
          hymn.related && h('section', null, h('h2', null, t('hymn.related')),
            h('ul', { class: 'near', role: 'list' }, hymn.related.map(r => [place(r), r[4]]).map(([x, shared]) => h('li', null,
              h('a', { href: x.link, lang: 'pt-BR' }, h('b', null, typeset(x.name)), h('span', null, `${typeset(x.to.t)}, ${x.n}`)),
              h('small', null, t('shared', shared.map(written).join(', '))))))
          )
        ),
        notes(app, hymnId(key, i))
      )
    )
  }
}
