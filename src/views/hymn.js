import { h, fill, icon, store, typeset, marked } from '../dom.js'
import { t, getLang } from '../i18n.js'
import { loadHymnal } from '../data.js'
import { highlight } from '../search.js'
import { hymnalLink, hymnLink, hymnId } from '../links.js'
import { favouriteButton, shareButton, notes, missing, hymnTitle } from './parts.js'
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
  const found = app.found && app.found.id === hymnId(key, i) ? app.found.result : null
  const verse = (text, lang) => h('p', { class: 'stanza', lang },
    found && found.lang === lang ? marked(highlight(typeset(text), found)) : typeset(text))

  const sheet = h('div', { class: 'sheet' })
  const versions = h('div', { class: 'seg', role: 'group', 'aria-label': t('hymn.version') })

  function show (mode) {
    sheet.dataset.mode = mode
    versions.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)))
    if (mode !== 'both') {
      const list = mode === 'en' ? hymn.en : hymn.pt
      fill(sheet, list.map(s => verse(s, mode === 'en' ? 'en' : 'pt-BR')))
    } else if (paired) {
      fill(sheet, hymn.pt.map((s, k) => h('div', { class: 'pairing' }, verse(s, 'pt-BR'), verse(hymn.en[k], 'en'))))
    } else {
      // The two versions break their stanzas differently, so set them whole.
      fill(sheet, h('div', { class: 'pairing' },
        h('div', null, hymn.pt.map(s => verse(s, 'pt-BR'))),
        h('div', null, hymn.en.map(s => verse(s, 'en')))))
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
    if (getLang() === 'en') {
      const text = encodeURIComponent(hymn.pt.join('\n\n'))
      sheet.prepend(h('p', { class: 'small' }, t('hymn.noEnglish'), ' ',
        h('a', { href: `https://translate.google.com/?sl=pt&tl=en&text=${text}`, target: '_blank', rel: 'noopener' }, t('hymn.machine'))))
    }
  } else if (hasEn) {
    show('en')
    sheet.prepend(h('p', { class: 'small' }, t('hymn.englishOnly')))
  } else {
    sheet.append(h('p', null, t('hymn.missing'), ' ',
      data.source && h('a', { href: data.source, rel: 'noopener' }, t('hymnal.source'))))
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
  const turns = h('nav', { class: 'turns', 'aria-label': hymnal.t },
    turn(i - 1, 'hymn.prev', 'prev'),
    jumpButton(hymnal, data.hymns, i),
    turn(i + 1, 'hymn.next', 'next'))
  const scroll = autoScroll(sheet, turns)

  return {
    title: `${title} · ${hymnal.t}`,
    attach () {
      store.set('aeterni-last', JSON.stringify({ key, i, n: hymn.n, title }))
      scroll.attach()
    },
    detach: scroll.detach,
    keys: { ArrowLeft: i > 0 && hymnLink(key, i - 1), ArrowRight: i + 1 < data.hymns.length && hymnLink(key, i + 1) },
    banner: h('div', { class: 'wrap banner banner-slim' },
      h('p', { class: 'crumbs' }, h('a', { href: hymnalLink(key), lang: 'pt-BR' }, icon('left', 18), typeset(hymnal.t)))),
    node: h('article', { class: 'wrap hymn' },
      h('header', { class: 'hymn-head' },
        h('p', { class: 'hymn-from' }, h('span', { class: 'paper' }, `${typeset(hymnal.t)}, `), `${hymn.n} · ${hymnal.p}`),
        h('h1', { lang: 'pt-BR', tabindex: '-1' }, title),
        h('div', { class: 'row hymn-tools' },
          hasPt && hasEn && versions,
          (hasPt || hasEn) && h('div', { class: 'row tight' }, sizeButtons(sheet)),
          (hasPt || hasEn) && scroll.start,
          favouriteButton(app, hymnId(key, i)),
          shareButton(`${title} · ${hymnal.t}, ${hymnal.p}`),
          (hasPt || hasEn) && h('button', { class: 'icon-btn print', type: 'button', title: t('hymn.print'), 'aria-label': t('hymn.print'), onclick: () => window.print() }, icon('print'))
        )
      ),
      sheet, turns,
      h('div', { class: 'pair after' },
        (hymn.same || hymn.related) && h('div', { class: 'stack' },
          hymn.same && h('section', null, h('h2', null, t('hymn.same')),
            h('ul', { class: 'near', role: 'list' }, hymn.same.map(place).map(x => h('li', null,
              h('a', { href: x.link, lang: 'pt-BR' }, h('b', null, `${typeset(x.to.t)}, ${x.n}`), h('span', null, x.to.p)))))),
          hymn.related && h('section', null, h('h2', null, t('hymn.related')),
            h('ul', { class: 'near', role: 'list' }, hymn.related.map(r => [place(r), r[4]]).map(([x, shared]) => h('li', null,
              h('a', { href: x.link, lang: 'pt-BR' }, h('b', null, typeset(x.name)), h('span', null, `${typeset(x.to.t)}, ${x.n}`)),
              h('small', null, t('shared', shared.join(', '))))))
          )
        ),
        notes(app, hymnId(key, i))
      )
    )
  }
}
