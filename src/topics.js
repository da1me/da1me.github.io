// What the hymns are about, and who they name. Each topic is a list of expressions,
// one per line, without accents. Edit them freely: `npm run build` recounts.
//
//   yes    what people sing when they are on the topic. "amig*" is any word that
//          starts with "amig"; several words match only in that order.
//   not    look-alikes. A match that touches one of these does not count.
//   asked  what someone may type in the search box when they want this topic.
//   only   hymns on that topic which name nobody else under `names`.
//
// Like search.js, this runs in the build and in the browser, so the number shown for
// a topic is the number of hymns its page lists.
import { fold, tokens } from './text.js'

const lines = text => text.split('\n').map(x => x.trim()).filter(Boolean)

export const TOPICS = {
  life: {
    aprender: {
      yes: `
        aprend*
        escola*
        estud*
        professor*
        licao
        licoes
        abc
        educa*
        alun*
        lendo e que se aprende`,
      asked: 'aprender, aprendizado, educacao, ensino, estudo, estudar, escola, education, learning, teaching, school, study'
    },
    amizade: {
      yes: `
        amig*
        amizade*
        meu companheiro
        meus companheiros
        nosso companheiro
        nossos companheiros
        bom companheiro
        grande companheiro
        grandes companheiros
        um companheiro
        irmao e companheiro
        amigo e companheiro`,
      not: `
        seu amigo velho
        nosso amigo velho
        amigo velho das bandas
        amigo de ogum`,
      asked: 'amizade, amigo, amigos, companheirismo, friendship, friend, friends'
    },
    familia: {
      yes: `
        familia*
        crianca*
        criancinha*
        pais de familia
        maes de familia
        as maes em agonia
        lar feliz`,
      not: `
        familia de juramidam
        familia real
        familia sagrada
        sagrada familia
        familia de jesus
        familia de nazare
        alma crianca`,
      asked: 'familia, filhos, criancas, crianca, maternidade, paternidade, family, parenting, parents, children, child'
    },
    envelhecer: {
      yes: `
        velhice
        envelhec*
        idoso*
        maturidade
        juventude
        mocidade
        me aumenta a idade
        vida dos velhos
        corpos velhos
        quem vai velho
        uma ancia`,
      asked: 'envelhecer, envelhecimento, velhice, idade, idosos, juventude, aging, ageing, old age, growing old, youth'
    },
    dor: {
      yes: `
        sofriment*
        sofrendo
        sofrer
        sofri
        dor
        dores
        angusti*
        aflic*
        aflit*
        magoa*
        ferida*
        desilus*
        desespero
        solidao
        triste
        tristes
        tristeza*
        chorar
        chorei
        chorando`,
      not: `
        senhora das dores
        sofrimento de jesus
        sofrimentos de jesus cristo
        seu sofrimento na cruz
        chorar de alegria
        chorando de gratidao
        chorei de emocao`,
      asked: 'dor, sofrimento, trauma, traumas, tristeza, luto, angustia, depressao, ansiedade, pain, suffering, grief, sadness, depression, anxiety'
    },
    conflito: {
      yes: `
        briga
        brigas
        brigar
        brigam
        brigando
        discordia
        intriga*
        desuni*
        odio
        rancor
        vinganca
        reconcili*
        correio da ma noticia
        caluni*
        falar do meu irmao
        falar do seu irmao
        fala do seu irmao
        falar do teu irmao
        falar do outro
        falar um do outro
        perdoar meus irmaos
        perdoar os meus irmaos
        perdoa os teus irmaos
        perdoar uns aos outros
        os inimigos perdoou
        faco dos meus inimigos
        nao ter inimigos
        paz e nao de guerra
        nao precisamos de guerra
        nao precisa* de guerra
        nao ter guerra
        nao existe guerra
        guerra entre os meus irmaos
        deus fez a guerra
        nunca quis a guerra
        tanta guerra
        mundo em guerra
        viver na guerra
        pouca paz e muita guerra
        acalmando a guerra
        acalmando toda a guerra
        para a guerra acalmar
        abrandar esta guerra
        com a guerra nao se pode trabalhar`,
      not: `
        me reconcilio a meu pai
        se reconciliar ao nosso pai`,
      asked: 'conflito, conflitos, briga, brigas, reconciliacao, guerra, conflict, conflicts, conflict resolution, reconciliation, war'
    },
    cura: {
      yes: `
        cura
        curas
        curar
        curai
        curou
        cure
        curo
        curado
        curada
        curados
        curando
        curador*
        remedio*
        medicina*
        saude
        doenca*
        doente*
        enferm*`,
      asked: 'cura, curar, saude, doenca, healing, health, illness, sickness'
    },
    morte: {
      yes: `
        morte
        morrer
        desencarn*
        sepultura
        finado*
        sono da eternidade
        despedida
        se despediu um irmao
        se despediu com saudade
        fazer essa passagem
        dia da passagem
        sua passagem
        saudade fica
        minha mae que ja se foi
        padrinho que se foi`,
      not: `
        morte cruel
        morte tao cruel
        sua passagem aqui
        hora de sua morte
        recompensaram a morte
        sofreu ate morrer
        deus nao pode morrer
        sob pena de morrer
        sujeito a morrer
        morrer ou matar
        nao e despedida`,
      asked: 'morte, morrer, falecimento, passagem, despedida, luto, death, dying, grief, mourning'
    }
  },

  names: {
    deus: {
      yes: `
        deus
        pai eterno
        eterno pai
        pai criador
        rei criador
        criador
        divino pai
        pai divino
        pai celest*
        pai onipotente
        onipotente
        pai universal
        pai do ceu
        papai do ceu`,
      asked: 'deus, god'
    },
    'so-deus': { only: 'deus', asked: 'deus, so deus, god, only god' },
    trindade: {
      yes: `
        trindade
        tres pessoas
        pai filho e espirito santo
        pai filho espirito santo
        pai e filho espirito santo
        pai e filho e espirito santo
        pai filho do divino espirito santo
        filho espirito santo`,
      asked: 'trindade, santissima trindade, trinity, holy trinity'
    },
    jesus: {
      yes: `
        jesus
        cristo
        redentor
        salvador
        nazareno
        messias
        emanuel`,
      asked: 'jesus, cristo, jesus cristo, christ, jesus christ'
    },
    maria: {
      yes: `
        maria
        virgem
        nossa senhora
        conceicao
        imaculada
        mae divina
        divina mae
        mae santissima
        mae soberana
        mae de deus
        mae do redentor
        mae do salvador
        mae do criador
        rainha da floresta
        rainha do ceu`,
      not: `
        maria madalena
        maria damiao
        maria marques
        maria isabel
        maria brilhante
        mata virgem
        floresta virgem`,
      asked: 'maria, virgem, virgem maria, nossa senhora, mary, virgin mary, our lady'
    },
    santos: {
      yes: `
        sao joao
        joao batista
        sao jose
        sao pedro
        sao paulo
        sao francisco
        sao sebastiao
        sao jorge
        sao lazaro
        sao zacarias
        sao vicente
        sao cosme
        sao mateus
        sao lucas
        sao marcos
        sao luis
        sao benedito
        sao macario
        santo antonio
        santo antao
        santo ignacio
        santa isabel
        santa clara
        santa madalena
        maria madalena
        santa barbara
        santa luzia
        santa terezinha
        santa teresa
        santa rita
        santana
        santa ana`,
      asked: 'santos, santo, santas, saints, saint'
    },
    anjos: {
      yes: `
        anjo*
        anjinho*
        arcanj*
        querubi*
        serafi*
        sao miguel
        sao gabriel
        sao rafael`,
      asked: 'anjos, anjo, arcanjos, angels, angel, archangels'
    },
    mestre: {
      yes: `
        juramida*
        irineu
        mestre imperio
        mestre raimundo`,
      asked: 'irineu, mestre irineu, juramidam, mestre imperio'
    },
    profetas: {
      yes: `
        salomao
        salamao
        davi
        noe
        moises
        abraao
        jaco
        isaias
        elias`,
      asked: 'profetas, salomao, davi, moises, noe, antigo testamento, prophets, solomon, david, moses, noah, old testament'
    },
    orixas: {
      yes: `
        orixa*
        ogum
        iemanja
        yemanja
        oxum
        oxala
        oxossi
        xango
        iansa
        yansa
        nana
        nanan
        obaluae
        obaluaie
        obalue
        omulu
        ossae
        ossain
        exu*
        tranca rua*
        preto velho
        pretos velhos
        nego veio
        umbanda
        aruanda`,
      not: 'nana nono',
      asked: 'orixas, orixa, umbanda, pretos velhos, orishas, orisha'
    },
    caboclos: {
      yes: `
        caboclo*
        cabocla*
        caboclinh*
        indio*
        tupi
        tupinamba
        tupiraci
        tupiraguara
        cacique*
        paje*
        aldeia*
        cocar
        cherokee
        cheyene
        jurema
        sete flechas
        pena verde
        pena branca`,
      not: `
        jacutinga
        os caboclos fazem aquele`,
      asked: 'caboclos, caboclo, indigenas, indigena, indios, povos indigenas, indigenous'
    },
    encantados: {
      yes: `
        soloina
        janaina
        tucum
        tuperci
        equior
        barum
        marum
        titango
        agarrube
        tintuma
        marachimbe
        currupipipiragua
        papai paxa
        ripi`,
      asked: 'encantados, princesa soloina, princesa janaina, tucum, enchanted beings'
    },
    oriente: {
      yes: `
        buda
        krishna
        shiva
        om namah`,
      asked: 'buda, krishna, shiva, hinduismo, budismo, buddha, hinduism, buddhism'
    }
  }
}

const ALL = Object.assign({}, ...Object.values(TOPICS))
export const TOPIC_IDS = Object.keys(ALL)
export const isTopic = id => TOPIC_IDS.includes(id)

/**
 * One pattern for a list of expressions, tried on " folded words with a space at each
 * end ". The space after a match is left for the next one. (No lookbehind: Safari
 * learned it only in 16.4.)
 */
function pattern (text) {
  const list = lines(text || '').sort((a, b) => b.length - a.length)
  return list.length ? new RegExp(` (?:${list.map(x => x.replace(/\*/g, '[a-z0-9]*')).join('|')})(?= )`, 'g') : null
}

const compiled = new Map()
function patterns (id) {
  if (!compiled.has(id)) compiled.set(id, { yes: pattern(ALL[id].yes), not: pattern(ALL[id].not) })
  return compiled.get(id)
}

function ranges (text, re) {
  return re ? [...text.matchAll(re)].map(m => [m.index + 1, m.index + m[0].length]) : []
}

/** Where a folded text is on the topic: [start, end] pairs. */
function hits (folded, id) {
  const { yes, not } = patterns(id)
  const found = ranges(folded, yes)
  if (!found.length || !not) return found
  const barred = ranges(folded, not)
  return found.filter(([a, b]) => !barred.some(([c, d]) => a < d && c < b))
}

/** What a hymn has to say on a topic: { stanza, times }, or null. `doc` is from createSearch. */
function onTopic (doc, id) {
  const { only } = ALL[id]
  const says = other => hits(doc.folded, other).length > 0
  if (!says(only || id)) return null
  if (only && Object.keys(TOPICS.names).some(x => x !== only && x !== id && says(x))) return null
  let stanza = 0
  let most = 0
  let times = 0
  doc.folded.split('|').forEach((text, k) => {
    const n = hits(text, only || id).length
    times += n
    if (n > most) {
      most = n
      stanza = k
    }
  })
  return { stanza, times }
}

/**
 * The hymns on a topic, those that dwell on it first. `docs` comes from createSearch.
 * `hymnal` limits them to one hymnal; otherwise a repeated hymn is listed once.
 */
export function findTopic (docs, id, { hymnal = -1 } = {}) {
  const matches = []
  const counts = new Map()
  docs.forEach(doc => {
    if (hymnal >= 0 && doc.h !== hymnal) return
    const found = onTopic(doc, id)
    if (!found) return
    counts.set(doc.h, (counts.get(doc.h) || 0) + 1)
    if (hymnal < 0 && doc.sameAs) return
    // A long hymn mentions everything once: what counts is how much of it is on topic.
    const score = found.times / Math.sqrt(doc.stanzas.length)
    matches.push({ h: doc.h, i: doc.i, n: doc.n, title: doc.title, text: doc.stanzas[found.stanza], score })
  })
  matches.sort((a, b) => b.score - a.score || a.h - b.h || a.i - b.i)
  return { matches, byHymnal: [...counts].sort((a, b) => b[1] - a[1] || a[0] - b[0]) }
}

/** Split `text` into [piece, isMatch] pairs, like `highlight` does for a search. */
export function markTopic (text, id) {
  const words = tokens(text)
  const folded = ` ${words.map(w => w.word).join(' ')} `
  const wordAt = at => folded.slice(0, at).split(' ').length - 2
  const out = []
  let done = 0
  hits(folded, ALL[id].only || id).forEach(([a, b]) => {
    const { start } = words[wordAt(a)]
    const { end } = words[wordAt(b)]
    if (start > done) out.push([text.slice(done, start), false])
    out.push([text.slice(start, end), true])
    done = end
  })
  if (done < text.length) out.push([text.slice(done), false])
  return out
}

/** The topics someone may have in mind when they type `query`. */
export function topicsFor (query) {
  const typed = fold(query)
  return TOPIC_IDS.filter(id => ALL[id].asked.split(', ').includes(typed))
}

/** All the topics and names a hymn is on. `doc` is from createSearch. */
export const topicsOf = doc => TOPIC_IDS.filter(id => onTopic(doc, id))

/** Whether a folded text, with a space at each end, is on a topic. */
export const speaksOf = (folded, id) => hits(folded, ALL[id].only || id).length > 0
