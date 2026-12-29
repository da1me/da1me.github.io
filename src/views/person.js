// The people who received the hymns: the list, and what the hymns of each one show.
import { h, fill, icon, typeset } from '../dom.js'
import { t, num, getLang } from '../i18n.js'
import { loadPeople } from '../data.js'
import { fold } from '../text.js'
import { MEASURES } from '../stats.js'
import { written } from '../lexicon.js'
import { hymnLink, hymnalLink, personLink, compareLink, peopleLink, personId } from '../links.js'
import { notes } from './notes.js'
import { hymnTitle, missing, showMore, themeMeters, wordChip } from './parts.js'
import { showMeasure } from './study.js'

/** Everyone, those with the most hymns first, or in alphabetical order. */
export async function peopleView (app) {
  const { people } = await loadPeople()
  const all = people.filter(p => p.n)
  const orders = {
    hymns: (a, b) => b.n - a.n || a.t.localeCompare(b.t, 'pt-BR'),
    alpha: (a, b) => a.t.localeCompare(b.t, 'pt-BR')
  }
  const holder = h('div')
  const title = h('h2', { 'aria-live': 'polite' })
  const filter = h('input', { type: 'search', placeholder: t('people.filter'), 'aria-label': t('people.filter'), oninput: draw })
  const sort = h('select', { 'aria-label': t('people.order'), onchange: draw },
    Object.keys(orders).map(name => h('option', { value: name }, t(`people.order.${name}`))))
  const row = p => h('li', null, h('a', { class: 'person', href: personLink(p.k) },
    h('b', { lang: 'pt-BR' }, p.t),
    h('span', null, t('count.hymns', p.n)),
    p.h && h('small', { lang: 'pt-BR' }, p.h.map(at => typeset(app.index.hymnals[at].t)).join(' · ')),
    p.w && h('em', { lang: 'pt-BR' }, p.w.slice(0, 3).map(([w]) => written(w)).join(' · '))))

  function draw () {
    const typed = fold(filter.value).split(' ').filter(Boolean)
    const found = all.filter(p => typed.every(w => ` ${fold(p.t)}`.includes(` ${w}`))).sort(orders[sort.value])
    title.textContent = t('count.people', found.length)
    fill(holder, showMore(found, 36, 200, row, t('hymnals.all', found.length)))
    holder.firstChild.className = 'people'
  }
  draw()
  return {
    title: t('people.title'),
    banner: h('div', { class: 'wrap banner' },
      h('h1', { tabindex: '-1' }, t('people.title')),
      h('p', { class: 'banner-who' }, t('people.lead')),
      h('div', { class: 'row' }, h('a', { class: 'btn btn-moon', href: compareLink() }, t('find.compare')))),
    node: h('section', { class: 'band' }, h('div', { class: 'wrap' },
      h('div', { class: 'head' }, title, h('div', { class: 'directory-tools' }, filter, sort)), holder))
  }
}

const card = (title, note, ...content) => h('section', { class: 'card' }, h('h2', null, title), note && h('p', { class: 'small' }, note), content)

export async function personView (app, { id }) {
  const { people } = await loadPeople()
  const at = people.findIndex(p => p.k === id)
  const person = people[at]
  if (!person || !(person.n || person.h)) return missing()
  const { hymnals } = app.index
  const measured = people.filter(p => p.m && p.n >= 10)
  const middle = name => {
    const list = measured.map(p => p.m[MEASURES.indexOf(name)]).sort((a, b) => a - b)
    return list[Math.floor(list.length / 2)]
  }
  const m = person.m && Object.fromEntries(MEASURES.map((name, k) => [name, person.m[k]]))

  /** A hymn, with the hymnal it is in or the person at the other end of a dedication. */
  const hymn = other => ([hi, i, n, title, who]) => h('li', null, h('a', { href: hymnLink(hymnals[hi].k, i) },
    h('b', { lang: 'pt-BR' }, hymnTitle(title, n)),
    h('span', { lang: 'pt-BR' }, [other && who >= 0 && t(other, people[who].t), `${typeset(hymnals[hi].t)}, ${n}`].filter(Boolean).join(' · '))))
  const hymnsCard = (title, note, list, other) => {
    if (!list) return null
    const [items, more] = showMore(list, 6, 200, hymn(other), t('hymnals.all', list.length))
    items.className = 'near'
    return card(title, note, items, more)
  }

  return {
    title: person.t,
    banner: h('div', { class: 'wrap banner' },
      h('p', { class: 'crumbs' }, h('a', { href: peopleLink }, icon('left', 18), t('nav.people'))),
      h('h1', { lang: 'pt-BR', tabindex: '-1' }, person.t),
      h('p', { class: 'banner-facts' }, [t('person.received', person.n), person.h && t('count.hymnals', person.h.length)].filter(Boolean).join(' · ')),
      person.n > 2 && h('div', { class: 'row' }, h('a', { class: 'btn btn-moon', href: compareLink(`p.${person.k}`) }, t('person.compare')))),
    node: h('div', null,
      person.h && h('section', { class: 'band' }, h('div', { class: 'wrap' },
        h('div', { class: 'head' }, h('h2', null, t('nav.hymnals'))),
        h('ul', { class: 'found-hymnals', role: 'list' }, person.h.map(hi => h('li', null,
          h('a', { href: hymnalLink(hymnals[hi].k), lang: 'pt-BR' }, h('b', null, typeset(hymnals[hi].t)), h('span', null, t('count.hymns', hymnals[hi].n)))))))),
      h('section', { class: 'band band-soft' }, h('div', { class: 'wrap split person-split' },
        h('div', { class: 'stack' },
          person.w && card(t('person.words'), t('person.wordsNote'),
            h('p', { class: 'chips' }, person.w.map(([w, n]) => wordChip(w, num(n), t('count.hymns', n))))),
          m && h('section', { class: 'card' }, themeMeters(app.index.average.themes, m, 'h2')),
          m && card(t('numbers.title'), t('person.numbersNote', measured.length),
            h('dl', { class: 'numbers' }, ['length', 'variety', 'eu', 'nos', 'vos', 'shared'].map(name =>
              h('div', null, h('dt', null, t(`measure.${name}`)), h('dd', null, h('b', null, showMeasure(name, m[name])), ' ',
                h('small', null, t('person.middle', showMeasure(name, middle(name))))))))),
          hymnsCard(t('person.elsewhere'), person.h && t('person.elsewhereNote'), person.o)),
        h('div', { class: 'stack' },
          person.near && card(t('near.title'), null, h('ul', { class: 'near', role: 'list' }, person.near.map(([i, shared]) => h('li', null,
            h('a', { href: personLink(people[i].k), lang: 'pt-BR' }, h('b', null, people[i].t)),
            h('small', null, t('shared', shared.map(written).join(', ')), ' ',
              h('a', { class: 'link', href: compareLink(`p.${person.k}`, `p.${people[i].k}`) }, t('near.compare'))))))),
          hymnsCard(t('person.given'), null, person.given, 'person.givenTo'),
          hymnsCard(t('person.to'), null, person.to, 'person.toBy'))
      )),
      h('section', { class: 'band' }, h('div', { class: 'wrap' }, notes(app, personId(person.k)))),
      getLang() === 'en' && person.w && h('p', { class: 'wrap small lang-note' }, t('person.language')))
  }
}
