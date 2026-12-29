// Word lists behind the statistics. Edit them freely: `npm run build` recounts.

// Portuguese function words. They fill every hymn without saying what it is about.
const STOP = `
a à ao aos aquela aquelas aquele aqueles aquilo as às até com como da das de dela
delas dele deles depois do dos e é ela elas ele eles em entre era eram éramos essa
essas esse esses esta está estamos estão estar estas estava estavam estávamos este
esteja estejam estejamos estes esteve estive estivemos estiver estivera estiveram
estiverem estivermos estivesse estivessem estou eu foi fomos for fora foram forem
formos fosse fossem fui há haja hajam hão havemos haver hei houve houver houvera
houverá houverão houverei houveria isso isto já lhe lhes mais mas me mesmo meu meus
minha minhas muito na não nas nem no nos nós nossa nossas nosso nossos num numa o os
ou para pela pelas pelo pelos por qual quando que quem são se seja sejam sejamos sem
ser será serão serei seremos seria seriam seu seus só somos sou sua suas também te
tem tém temos tenha tenham tenhamos tenho terá terão terei teremos teria teriam teu
teus teve tinha tinham tínhamos tive tivemos tiver tiveram tiverem tivermos tivesse
tivessem tu tua tuas um uma você vocês vos

pra pro pras pros prá oh ó ô ah ai eh ê ei mim ti si lá cá aí ali aqui neste nesta
nestes nestas nesse nessa nesses nessas nisso nisto deste desta destes destas desse
dessa desses dessas disso disto daqui dali daí daquele daquela naquele naquela onde
aonde pois porque porquê assim agora então tudo todo toda todos todas cada tão tanto
tanta tantos tantas quanto quanta quantos quantas outro outra outros outras uns umas
algum alguma alguns algumas nele nela neles nelas consigo comigo contigo conosco
sobre sob até desde sempre nunca jamais ainda logo bem dentro perto eis
vós vosso vossa vossos vossas sois és
vou vai vais vão ir vá vamos ia iam vem vêm vens vir venha vim veio vinha
ter tens têm tendo tá estás estais estando sendo seres foste fostes era eras
dá dás dê deu dei deram dou dão dar dando der dado
faz fazer fazem fazendo fez faço faça façam fiz feito feita
quer quero queres querem queira queiram quiser quiserem quis queria querendo
pode podem podemos posso possa poder pude puder podermos
devo deve devem devemos dever
sei sabe saber ver vi vejo veja vê diz digo dizer disse dizendo dito dizem dizia
so sao nao voce b c d f g m p s u i x abc
`

const STOP_WORDS = new Set(STOP.split(/\s+/).filter(Boolean))

/** "poder" (power) and "seres" (beings) are also nouns the hymns sing about. */
;['poder', 'seres'].forEach(w => STOP_WORDS.delete(w))

export const isStopWord = word => STOP_WORDS.has(word)

// The translations are searched too. None of these is a word in Portuguese.
const STOP_ENGLISH = `
the and of to in on at is are was were be been have has had will would shall i you
he she it we they my your his her our their this that these those with from by who
which what when where there here all not or an
`

// What to leave out when counting the words of hymns received in English.
const ENGLISH = new Set(`${STOP_ENGLISH}
a me us him them am do does did don t s so as for but if no nor can may let mine yours
who whom its it's into up out o oh ve re ll m d just like could should must than then too
very one ones each every any some i'm i've i'll you're we're we'll it'll he's she's that's
there's don't can't won't isn't about upon through throughout within without while until
because how why also only ever am've having being doing done again more most much many
other others own same such both few off over under before after between during against
la na oh ah hey yeah gonna wanna gotta
`.split(/\s+/).filter(Boolean))

export const isEnglishStopWord = word => ENGLISH.has(word)

const strip = word => word.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const STOP_FOLDED = new Set([...STOP_WORDS, ...STOP_ENGLISH.split(/\s+/).filter(Boolean)].map(strip))

/** The same test for words that already lost their accents, as in a search. */
export const isFoldedStopWord = word => STOP_FOLDED.has(word)

// The same name, written in another way in some hymnals.
export const VARIANTS = { yemanjá: 'iemanjá', yemanja: 'iemanjá', xango: 'xangô', oxossí: 'oxossi' }

// Words people sing about, grouped by theme, with an English gloss for readers
// who do not know Portuguese. Plurals are matched automatically (see `forms`).
export const THEMES = {
  names: {
    mestre: 'master',
    pai: 'father',
    mãe: 'mother',
    deus: 'God',
    jesus: 'Jesus',
    cristo: 'Christ',
    virgem: 'Virgin',
    maria: 'Mary',
    joão: 'John',
    senhor: 'Lord',
    senhora: 'Lady',
    rainha: 'queen',
    rei: 'king',
    juramidam: 'Juramidam',
    conceição: 'Conception',
    mamãe: 'mama',
    papai: 'papa',
    padrinho: 'godfather',
    madrinha: 'godmother',
    criador: 'creator',
    redentor: 'redeemer',
    salvador: 'saviour',
    josé: 'Joseph',
    miguel: 'Michael',
    irineu: 'Irineu',
    sebastião: 'Sebastian',
    salomão: 'Solomon',
    isabel: 'Elizabeth',
    pedro: 'Peter',
    gabriel: 'Gabriel',
    davi: 'David',
    noé: 'Noah',
    anjo: 'angel',
    arcanjo: 'archangel',
    querubim: 'cherub',
    querubins: 'cherubim',
    príncipe: 'prince',
    princesa: 'princess',
    patriarca: 'patriarch',
    caboclo: 'caboclo',
    orixá: 'orisha',
    ogum: 'Ogum',
    iemanjá: 'Iemanjá',
    oxum: 'Oxum',
    oxalá: 'Oxalá',
    oxossi: 'Oxóssi',
    xangô: 'Xangô',
    iansã: 'Iansã',
    nanã: 'Nanã',
    jurema: 'Jurema',
    tucum: 'Tucum',
    soloína: 'Soloína',
    marachimbé: 'Marachimbé',
    currupipipiraguá: 'Currupipipiraguá'
  },
  nature: {
    terra: 'earth',
    céu: 'sky, heaven',
    sol: 'sun',
    lua: 'moon',
    estrela: 'star',
    floresta: 'forest',
    mar: 'sea',
    flor: 'flower',
    jardim: 'garden',
    vento: 'wind',
    natureza: 'nature',
    firmamento: 'firmament',
    água: 'water',
    'beija-flor': 'hummingbird',
    universo: 'universe',
    astro: 'heavenly body',
    mata: 'forest',
    rio: 'river',
    luar: 'moonlight',
    onda: 'wave',
    montanha: 'mountain',
    serra: 'mountain range',
    pedra: 'stone',
    chuva: 'rain',
    trovão: 'thunder',
    raio: 'ray, lightning',
    nuvem: 'cloud',
    nuvens: 'clouds',
    folha: 'leaf',
    rosa: 'rose',
    jasmim: 'jasmine',
    semente: 'seed',
    árvore: 'tree',
    cachoeira: 'waterfall',
    'arco-íris': 'rainbow',
    tempestade: 'storm',
    oceano: 'ocean',
    fogo: 'fire',
    passarinho: 'little bird',
    'beira-mar': 'seashore',
    planeta: 'planet',
    deserto: 'desert',
    luzeiro: 'lantern of the sky',
    areia: 'sand',
    raiz: 'root',
    cipó: 'vine',
    jagube: 'jagube vine',
    planta: 'plant',
    tucunacá: 'jagube vine',
    águia: 'eagle',
    leão: 'lion',
    cobra: 'snake',
    serpente: 'serpent'
  },
  virtues: {
    amor: 'love',
    luz: 'light',
    força: 'strength',
    verdade: 'truth',
    alegria: 'joy',
    firmeza: 'firmness',
    fé: 'faith',
    paz: 'peace',
    perdão: 'forgiveness',
    união: 'union',
    conforto: 'comfort',
    saúde: 'health',
    esperança: 'hope',
    harmonia: 'harmony',
    justiça: 'justice',
    caridade: 'charity',
    coragem: 'courage',
    beleza: 'beauty',
    calma: 'calm',
    carinho: 'tenderness',
    pureza: 'purity',
    compaixão: 'compassion',
    lealdade: 'loyalty',
    obediência: 'obedience',
    piedade: 'mercy',
    humildade: 'humility',
    paciência: 'patience',
    respeito: 'respect',
    sabedoria: 'wisdom',
    nobreza: 'nobility',
    bondade: 'goodness',
    misericórdia: 'mercy',
    perfeição: 'perfection',
    graça: 'grace',
    liberdade: 'freedom',
    felicidade: 'happiness',
    confiança: 'trust',
    gratidão: 'gratitude',
    proteção: 'protection',
    disciplina: 'discipline',
    consciência: 'awareness',
    equilíbrio: 'balance',
    retidão: 'uprightness',
    simplicidade: 'simplicity',
    irmandade: 'brotherhood',
    glória: 'glory',
    salvação: 'salvation',
    virtude: 'virtue'
  },
  work: {
    caminho: 'path',
    doutrina: 'doctrine',
    daime: 'Daime',
    trabalhar: 'to work',
    cantar: 'to sing',
    missão: 'mission',
    seguir: 'to follow',
    ensinar: 'to teach',
    estrada: 'road',
    salão: 'hall',
    ensino: 'teaching',
    linha: 'line',
    batalha: 'battle',
    curar: 'to heal',
    cura: 'healing',
    hino: 'hymn',
    cruz: 'cross',
    cruzeiro: 'the Cross',
    bandeira: 'flag',
    trabalho: 'work',
    sessão: 'session',
    bailar: 'to dance',
    concentração: 'concentration',
    miração: 'vision',
    estudo: 'study',
    hinário: 'hymnal',
    império: 'empire',
    trono: 'throne',
    reino: 'kingdom',
    espada: 'sword',
    chave: 'key',
    guerreiro: 'warrior',
    viagem: 'journey',
    louvor: 'praise',
    louvar: 'to praise',
    rezar: 'to pray',
    oração: 'prayer',
    prece: 'prayer',
    batalhão: 'battalion',
    comando: 'command',
    instrução: 'instruction',
    escola: 'school',
    terreiro: 'yard',
    corrente: 'current',
    consagrar: 'to consecrate',
    maracá: 'rattle',
    farda: 'uniform'
  }
}

/**
 * A word and its regular plurals: "flor" also covers "flores". Function words
 * have none, or "deu" (gave) would also find "deus" (God).
 */
export function forms (word) {
  if (word.length < 3 || isFoldedStopWord(strip(word))) return [word]
  return [word, `${word}s`, `${word}es`]
}

const THEME_OF = new Map()
Object.entries(THEMES).forEach(([theme, list]) => {
  Object.keys(list).forEach(word => {
    forms(word).forEach(form => {
      if (!THEME_OF.has(form)) THEME_OF.set(form, { theme, word })
    })
  })
})

/** The theme a word belongs to ("names", "nature", "virtues", "work"), or "". */
export const themeOf = word => (THEME_OF.get(word) || { theme: '' }).theme

const FOLDED = new Map([...THEME_OF].map(([form, hit]) => [strip(form), hit]))

/** English gloss for a themed word, typed with or without accents, or "". */
export function glossOf (word) {
  const hit = THEME_OF.get(word) || FOLDED.get(word)
  return hit ? THEMES[hit.theme][hit.word] : ''
}

/* The same themes in hymns received in English, read from the glosses. */
const ENGLISH_THEME = new Map()
Object.entries(THEMES).forEach(([theme, list]) => Object.values(list).forEach(gloss => {
  gloss.toLowerCase().split(', ').map(x => x.replace(/^(to|the) /, '')).filter(x => !x.includes(' '))
    .forEach(word => { if (!ENGLISH_THEME.has(word)) ENGLISH_THEME.set(word, theme) })
}))

export const themeOfEnglish = word =>
  ENGLISH_THEME.get(word) || ENGLISH_THEME.get(word.replace(/s$/, '')) || ENGLISH_THEME.get(word.replace(/es$/, '')) || ''

// Written with a capital wherever they appear.
const PROPER = new Set((
  'deus jesus cristo maria joão conceição juramidam josé miguel irineu sebastião salomão isabel pedro gabriel davi ' +
  'noé ogum iemanjá oxum oxalá oxossi xangô iansã nanã jurema tucum soloína marachimbé currupipipiraguá daime aruanda ' +
  'raimundo alfredo rafael ricardo rita madalena antônio luiz francisco nazaré belém brasil jerusalém'
).split(' '))

/** A word from the counts, which are in lower case, as it should be shown. */
export const written = word => (PROPER.has(word) ? word[0].toUpperCase() + word.slice(1) : word)
