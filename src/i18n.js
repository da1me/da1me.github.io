// Every sentence the site shows, in Portuguese and English. Entries that depend
// on a number or a name are functions. tests/i18n.test.js checks both sides match.

const plural = (n, one, many) => `${num(n)} ${n === 1 ? one : many}`

// How a hymn is danced or sung, as the hymnals write it.
const FORMS = {
  valsa: 'waltz',
  marcha: 'march',
  'marcha lenta': 'slow march',
  mazurca: 'mazurka',
  perfilado: 'standing in rows',
  confissão: 'confession',
  'não baila': 'no dancing',
  'sem instrumento': 'without instruments',
  'sem instrumentos': 'without instruments',
  'sem maracás e sem bailado': 'without maracas or dancing'
}

export const STRINGS = {
  pt: {
    title: 'Hinos do Santo Daime',
    skip: 'Ir para o conteúdo',
    'nav.label': 'Seções',
    'nav.hymnals': 'Hinários',
    'nav.topics': 'Assuntos',
    'nav.words': 'Palavras',
    'nav.sky': 'Constelação',
    'nav.about': 'Sobre',
    'nav.saved': 'Favoritos',
    'nav.top': 'Voltar ao topo',
    'nav.search': 'Buscar',
    'lang.short': 'EN',
    'lang.switch': 'Read this site in English',
    'theme.dark': 'Usar fundo escuro',
    'theme.light': 'Usar fundo claro',

    'hero.sub': ({ hymns, hymnals, translated }) =>
      [`${num(hymns)} hinos`, `${num(hymnals)} hinários`, `${num(translated)} traduções em inglês`],
    'search.label': 'Buscar nos hinos',
    'search.placeholder': 'Verso, palavra ou título',
    'search.button': 'Buscar',
    'search.try': 'Experimente',
    'search.examples': ['beija-flor', 'eu pisei na terra fria', 'cruzeiro 29'],

    'daily.today': 'Hino do dia',
    'daily.random': 'Hino sorteado',
    'daily.read': 'Ler hino',
    'daily.another': 'Sortear outro',
    'daily.back': 'Voltar ao hino do dia',
    'daily.pt': 'Ver em português',
    'daily.en': 'Ver em inglês',

    'shelf.resume': 'Continuar de onde parou',

    'hymnals.title': n => plural(n, 'hinário', 'hinários'),
    'hymnals.sub': 'As três palavras em cada hinário mostram o que o distingue dos demais.',
    'hymnals.filter': 'Filtrar por título ou pessoa',
    'hymnals.all': n => `Mostrar todos os ${num(n)}`,
    'hymnals.none': 'Nenhum hinário com esse nome.',
    'hymnals.order': 'Ordenar hinários',
    'hymnals.original': 'Ordem da coleção',
    'hymnals.alpha': 'Título de A a Z',
    'hymnals.size': 'Mais hinos',
    'hymnals.translated': 'Mais traduções',

    'offline.title': 'Para ler sem internet',
    'offline.note': size =>
      `Vai cantar onde não há sinal? Guarde todos os hinos neste aparelho antes de ir. São\u00a0${size}\u00a0MB.`,
    'offline.save': 'Guardar os hinos',
    'offline.saving': p => `Guardando… ${p}%`,
    'offline.done': 'Todos os hinos estão guardados neste aparelho. Dá para ler e buscar sem internet.',
    'offline.weekly': 'Este navegador apaga a cópia se você passar uma semana sem abrir o site.',
    'offline.failed': 'Não foi possível guardar todos os hinos. Verifique a conexão.',
    'offline.remove': 'Remover do aparelho',

    'count.hymns': n => plural(n, 'hino', 'hinos'),
    'count.words': n => plural(n, 'palavra', 'palavras'),
    'count.translated': n => plural(n, 'com tradução', 'com tradução'),
    'count.allTranslated': 'todos com tradução',

    'topics.title': 'Do que falam os hinos',
    'topics.sub': 'Escolha um assunto ou um nome para ver os hinos, cada um com a estrofe que fala dele.',
    'topics.life': 'Assuntos da vida',
    'topics.names': 'Quem é lembrado',
    'topics.all': 'Todos os assuntos',
    'topic.aprender': 'Aprender e estudar',
    'topic.amizade': 'Amizade',
    'topic.familia': 'Família e crianças',
    'topic.envelhecer': 'Juventude e velhice',
    'topic.dor': 'Dor e sofrimento',
    'topic.conflito': 'Conflito e reconciliação',
    'topic.cura': 'Saúde e cura',
    'topic.morte': 'Morte e passagem',
    'topic.deus': 'Deus',
    'topic.so-deus': 'Só Deus',
    'topic.trindade': 'Santíssima Trindade',
    'topic.jesus': 'Jesus Cristo',
    'topic.maria': 'Virgem Maria',
    'topic.santos': 'Santos',
    'topic.anjos': 'Anjos e arcanjos',
    'topic.mestre': 'Mestre Irineu e Juramidam',
    'topic.profetas': 'Figuras do Antigo Testamento',
    'topic.orixas': 'Orixás e Umbanda',
    'topic.caboclos': 'Caboclos e povos indígenas',
    'topic.encantados': 'Outros seres encantados',
    'topic.oriente': 'Buda, Krishna e Shiva',
    'topic.count': ({ n, m }) => `${plural(n, 'hino', 'hinos')}, em ${plural(m, 'hinário', 'hinários')}.`,
    'topic.countIn': ({ n, title }) => `${plural(n, 'hino', 'hinos')} em ${title}.`,
    'topic.only': 'Falam de Deus e de nenhum dos outros nomes da lista.',
    'topic.note':
      'Os hinos são encontrados por expressões [escolhidas à mão](https://github.com/da1me/da1me.github.io/blob/main/src/topics.js). Pode faltar algum, ou haver um fora do lugar. [Conte para nós](https://github.com/da1me/da1me.github.io/issues).',

    'words.title': p => `“Amor” aparece em ${p}% dos hinos`,
    'words.sub':
      'As palavras mais presentes, por tema, e em quantos hinos cada uma aparece. Toque em uma para ler esses hinos.',
    'theme.names': 'Nomes sagrados',
    'theme.nature': 'Natureza',
    'theme.virtues': 'Virtudes e dons',
    'theme.work': 'O caminho',
    'theme.other': 'Outras palavras',

    'sky.title': 'Hinários que cantam parecido',
    'sky.sub':
      'Cada estrela é um hinário. As linhas ligam os que mais recorrem às mesmas palavras, comparados com a média de todos.',
    'sky.links': 'Ligações por estrela',
    'sky.near': 'Canta parecido com',
    'sky.few': 'Tem poucos hinos para comparar com os outros.',
    'sky.open': 'Abrir o hinário',
    'sky.map': 'Mapa dos hinários. Use as setas para passar de uma estrela a outra.',
    shared: list => `Em comum: ${list}`,
    fullscreen: 'Tela cheia',

    'hymnal.start': 'Ler desde o início',
    'hymnal.source': 'Ver no Nossa Irmandade',
    'hymnal.hymns': 'Hinos',
    'hymnal.filter': 'Número ou título',
    'hymnal.translated': 'Só com tradução',
    'hymnal.clear': 'Limpar filtros',
    'hymnal.lyrics': 'Buscar nas letras deste hinário',
    'hymnal.none': 'Nenhum hino com esse número ou título.',
    'hymnal.noText': 'sem letra',
    'hymnal.words': 'Palavras deste hinário',
    'hymnal.lvr': 'Baixar em .lvr',
    'hymnal.lvrNote': 'Para abrir no aplicativo [O Livro da Floresta](https://www.livrodafloresta.com/), que funciona sem internet, ou no [editor de hinários](https://www.livrodafloresta.com/pt/editor/).',
    'cloud.apart': 'O que o distingue',
    'cloud.common': 'As mais presentes',
    'cloud.apartNote': 'Aparecem aqui bem mais do que nos outros hinários.',
    'cloud.commonNote': 'Aparecem no maior número de hinos deste hinário.',
    'cloud.options': 'Opções',
    'cloud.count': 'Quantas palavras',
    'cloud.stop': 'Incluir “de”, “que”, “eu” e outras palavras de ligação',
    'cloud.image': 'Baixar imagem',
    'cloud.table': 'Baixar tabela (CSV)',
    'cloud.columns': ['palavra', 'vezes', 'hinos', 'tema', 'palavra de ligação'],
    'cloud.yes': 'sim',
    'cloud.word': ({ word, n }) => `${word}, em ${plural(n, 'hino', 'hinos')}`,
    'themes.more.names': 'Mais nomes sagrados que a média',
    'themes.more.nature': 'Mais natureza que a média',
    'themes.more.virtues': 'Mais virtudes e dons que a média',
    'themes.more.work': 'Fala mais do caminho que a média',
    'themes.same': 'Temas perto da média',
    'themes.note':
      'Quantas palavras de cada tema há em cada 100, sem contar as de ligação. O traço marca a média de todos os hinários.',
    'themes.value': ({ here, average }) => `${here} em cada 100 (média ${average})`,
    'near.title': 'Canta parecido com',
    'numbers.title': 'Em números',
    'numbers.words': 'Palavras cantadas',
    'numbers.distinct': 'Palavras diferentes',
    'numbers.variety': 'Variedade',
    'numbers.varietyNote': average =>
      `Palavras diferentes em cada 500 cantadas. A média dos hinários é ${average}.`,
    'numbers.longest': 'Hino mais longo',
    'numbers.shortest': 'Hino mais curto',

    'hymn.untitled': n => `Hino ${n}`,
    'hymn.missing': 'A letra deste hino não está disponível aqui.',
    'hymn.gone': 'Este hino não faz mais parte deste hinário no Nossa Irmandade.',
    'hymn.listen': 'Ouvir no Nossa Irmandade',
    'hymn.repeats': 'Repete',
    'hymn.barsNote': 'Os traços marcam os versos que se repetem.',
    'hymn.form': form => form.replace(/ - /g, ' · ').replace(/(\d)x/g, '$1×'),
    'hymn.to': to => `ofertado ${/^(aos|à) /.test(to) ? to : `a ${to}`}`,
    'hymn.englishOnly': 'Só há a versão em inglês deste hino.',
    'hymn.noEnglish': 'Este hino ainda não tem tradução aqui.',
    'hymn.machine': 'Tradução automática do Google',
    'hymn.pt': 'Português',
    'hymn.en': 'Inglês',
    'hymn.both': 'Os dois',
    'hymn.version': 'Idioma da letra',
    'hymn.smaller': 'Letra menor',
    'hymn.larger': 'Letra maior',
    'hymn.same': 'Também em',
    'hymn.related': 'Hinos parecidos',
    'hymn.prev': 'Hino anterior',
    'hymn.next': 'Próximo hino',
    'hymn.jump': 'Ir para um hino',
    'hymn.of': ({ at, total }) => `${at} de ${total}`,
    'hymn.print': 'Imprimir',
    'scroll.start': 'Rolar letra',
    'scroll.pause': 'Pausar',
    'scroll.resume': 'Retomar',
    'scroll.slower': 'Mais devagar',
    'scroll.faster': 'Mais rápido',
    'scroll.stop': 'Parar rolagem',

    favourite: 'Favoritar',
    favourited: 'Favorito',
    share: 'Compartilhar',
    'share.copied': 'Link copiado',
    'share.failed': 'Não foi possível copiar o link',

    'notes.title': 'Suas notas',
    'notes.placeholder': 'Escreva aqui…',
    'notes.saving': 'Salvando…',
    'notes.local': 'Salvo neste navegador',
    'notes.account': 'Salvo na sua conta',
    'notes.failed': 'Não foi possível salvar. Verifique a conexão.',
    'notes.hint': 'Notas e favoritos ficam neste navegador. Entre para tê-los em outros aparelhos.',
    'notes.hintWeekly':
      'Notas e favoritos ficam neste navegador, que os apaga se você passar uma semana sem abrir o site. Entre para não perdê-los.',

    'saved.title': 'Favoritos e notas',
    'saved.filter': 'Buscar nos favoritos e nas notas',
    'saved.count': n => plural(n, 'item guardado', 'itens guardados'),
    'saved.empty': 'Nada guardado ainda. Toque na estrela de um hino ou hinário para encontrá-lo aqui.',
    'saved.hymnals': 'Hinários',
    'saved.hymns': 'Hinos',

    'results.count': ({ n, q, m }) =>
      `${plural(n, 'hino', 'hinos')} com “${q}”${m > 1 ? `, em ${num(m)} hinários` : ''}`,
    'results.countIn': ({ n, q, title }) => `${plural(n, 'hino', 'hinos')} com “${q}” em ${title}`,
    'results.none': q => `Nenhum hino com “${q}”`,
    'results.tip': 'Tente menos palavras ou outra grafia.',
    'results.corrected': q => `Buscando por “${q}”, a palavra mais próxima que aparece nos hinos.`,
    'results.meaning': ({ word, gloss }) => `“${word}”: ${gloss}`,
    'results.topic': 'Hinos sobre este assunto:',
    'results.maybe': 'Talvez seja um destes',
    'results.more': 'Mostrar mais',
    'results.where': 'Filtrar por hinário',
    'results.any': 'Todos os hinários',
    'results.scoped': 'Busque neste hinário por número, título ou verso.',
    'results.hymnals': 'Hinários',
    'results.number': 'Pelo número',
    'results.english': 'Na tradução em inglês',
    'results.start': 'Escreva um verso, uma palavra ou um título. Para achar um hino pelo número, escreva “cruzeiro 29”.',

    'account.signIn': 'Entrar',
    'account.signOut': 'Sair',
    'account.create': 'Criar conta',
    'account.menu': name => `Conta de ${name}`,
    'account.intro':
      'A conta guarda seus favoritos e notas em todos os seus aparelhos. Para ler e buscar, não é preciso ter uma.',
    'account.google': 'Continuar com o Google',
    'account.or': 'ou com e-mail',
    'account.email': 'E-mail',
    'account.password': 'Senha',
    'account.forgot': 'Esqueci a senha',
    'account.working': 'Um momento…',
    'account.close': 'Fechar',
    'account.resetSent': email => `Enviamos um link para ${email}. Abra-o para criar uma senha nova.`,
    'account.synced': 'Favoritos e notas agora ficam na sua conta',
    'account.syncFailed': 'Não foi possível abrir seus favoritos e notas. Verifique a conexão.',
    'account.error.default': 'Algo deu errado. Tente de novo.',
    'account.error.invalid-email': 'Confira o endereço de e-mail.',
    'account.error.missing-email': 'Escreva seu e-mail.',
    'account.error.missing-password': 'Escreva sua senha.',
    'account.error.weak-password': 'A senha precisa ter pelo menos 6 caracteres.',
    'account.error.email-already-in-use': 'Já existe uma conta com esse e-mail. Tente entrar.',
    'account.error.wrong': 'E-mail ou senha incorretos.',
    'account.error.user-disabled': 'Essa conta foi desativada.',
    'account.error.too-many-requests': 'Muitas tentativas seguidas. Espere um pouco e tente de novo.',
    'account.error.network-request-failed': 'Sem conexão. Verifique a internet e tente de novo.',
    'account.error.popup-closed-by-user': 'A janela do Google foi fechada antes de terminar.',
    'account.error.unavailable': 'Essa forma de entrar não está disponível agora.',

    'load.hymns': p => `Carregando os hinos… ${p}%`,
    'load.wait': 'Carregando…',
    'load.failed': 'Não foi possível carregar',
    'load.failedNote': 'Verifique a conexão e tente de novo.',
    'load.offlineNote': 'Você está sem internet, e esta página ainda não foi guardada neste aparelho.',
    'load.retry': 'Tentar de novo',
    'missing.title': 'Página não encontrada',
    'missing.note': 'Este endereço não leva a nenhum hino ou hinário.',
    'missing.home': 'Ir para o início',

    'foot.project': 'Um projeto do coletivo Æterni Anima',
    'foot.credit': 'Letras do Nossa Irmandade e de O Livro da Floresta. Os hinos pertencem a quem os recebeu.',
    'foot.about': 'Sobre este site',
    'foot.code': 'Código no GitHub',

    'about.title': 'Sobre este site',
    'about.body': ({ hymns, hymnals, people }) => [
      ['', [
        '**Entre Folhas** é um projeto do coletivo Æterni Anima. O nome lembra as folhas da floresta e as páginas de um hinário.',
        `Aqui você encontra ${num(hymns)} hinos do Santo Daime em ${num(hymnals)} hinários de ${num(people)} pessoas. Busque um hino por um verso que ficou na memória ou descubra quais palavras aproximam um hinário de outro.`
      ]],
      ['De onde vêm as letras', [
        'As letras vêm do [Nossa Irmandade](https://nossairmandade.com/) e de [O Livro da Floresta](https://www.livrodafloresta.com/). As traduções são de uma cópia do Nossa Irmandade feita em 2024.',
        'Cada página leva ao Nossa Irmandade, que tem gravações de muitos hinos.',
        'Os hinos pertencem a quem os recebeu e às suas irmandades. Você cuida de um hinário e quer corrigi-lo ou retirá-lo daqui? [Fale conosco](https://github.com/da1me/da1me.github.io/issues).'
      ]],
      ['Como ler', [
        'Os traços ao lado dos versos marcam o que se repete, como nos hinários impressos. Um traço dentro de outro é uma repetição dentro da repetição.'
      ]],
      ['Como os números são feitos', [
        '**Contagem.** Quando um hino está em mais de um hinário, ele conta uma vez só no total. As traduções não entram na contagem de palavras.',
        '**O que distingue um hinário.** Comparamos em quantos hinos cada palavra aparece ali e nos demais. Ficam em destaque as que passam bem do esperado.',
        '**Hinários parecidos.** Dois hinários ficam próximos quando recorrem mais, e menos, às mesmas palavras. Hinos que estão nos dois não contam, para que a semelhança venha do modo de cantar.',
        '**Temas.** São listas de palavras escolhidas à mão. Elas [estão no código](https://github.com/da1me/da1me.github.io/blob/main/src/lexicon.js) e podem ser corrigidas.',
        '**Assuntos e nomes.** Cada um é uma lista de expressões, como “falar do meu irmão” para conflito. O site mostra a estrofe em que elas aparecem mais.'
      ]],
      ['Achou um erro?', [
        'Pode ser uma letra, uma tradução ou um número. [Conte para nós no GitHub](https://github.com/da1me/da1me.github.io/issues).'
      ]],
      ['Seus dados', [
        'O site não usa cookies de rastreamento nem anúncios. Favoritos e notas ficam no seu navegador. No Safari e no iPhone, eles são apagados se você passar uma semana sem abrir o site.',
        'Se você criar uma conta, eles ficam também no Firebase, do Google, e nenhum outro visitante pode vê-los.'
      ]],
      ['Sem internet', [
        'Os hinários que você já abriu continuam abrindo sem conexão. Para levar todos, use o botão [no fim da lista de hinários](#/hinarios).'
      ]],
      ['Para pesquisa', [
        'Em cada hinário há uma tabela com todas as palavras. O conjunto completo está em [um arquivo JSON de 2,5 MB](https://da1me.github.io/hinos/td.json), e o código que faz as contas está [no GitHub](https://github.com/da1me/da1me.github.io).',
        'Cada hinário também pode ser baixado em .lvr, o [formato aberto](https://github.com/livrodafloresta/lvr) de O Livro da Floresta.'
      ]]
    ]
  },

  en: {
    title: 'Santo Daime hymns',
    skip: 'Skip to content',
    'nav.label': 'Sections',
    'nav.hymnals': 'Hymnals',
    'nav.topics': 'Topics',
    'nav.words': 'Words',
    'nav.sky': 'Constellation',
    'nav.about': 'About',
    'nav.saved': 'Favourites',
    'nav.top': 'Back to top',
    'nav.search': 'Search',
    'lang.short': 'PT',
    'lang.switch': 'Ler este site em português',
    'theme.dark': 'Use a dark background',
    'theme.light': 'Use a light background',

    'hero.sub': ({ hymns, hymnals, translated }) =>
      [`${num(hymns)} hymns`, `${num(hymnals)} hymnals`, `${num(translated)} English translations`],
    'search.label': 'Search the hymns',
    'search.placeholder': 'A line, a word or a title',
    'search.button': 'Search',
    'search.try': 'Try',
    'search.examples': ['hummingbird', 'force of the forest', 'cruzeiro 29'],

    'daily.today': 'Hymn of the day',
    'daily.random': 'A hymn at random',
    'daily.read': 'Read hymn',
    'daily.another': 'Shuffle',
    'daily.back': 'Back to today’s hymn',
    'daily.pt': 'Show Portuguese',
    'daily.en': 'Show English',

    'shelf.resume': 'Pick up where you left off',

    'hymnals.title': n => plural(n, 'hymnal', 'hymnals'),
    'hymnals.sub': 'The three words under each title show what sets that hymnal apart.',
    'hymnals.filter': 'Filter by title or person',
    'hymnals.all': n => `Show all ${num(n)}`,
    'hymnals.none': 'No hymnal by that name.',
    'hymnals.order': 'Sort hymnals',
    'hymnals.original': 'Collection order',
    'hymnals.alpha': 'Title A to Z',
    'hymnals.size': 'Most hymns',
    'hymnals.translated': 'Most translations',

    'offline.title': 'To read without internet',
    'offline.note': size =>
      `Going to sing where there is no signal? Keep all the hymns on this device before you go. It takes ${size}\u00a0MB.`,
    'offline.save': 'Keep the hymns',
    'offline.saving': p => `Saving… ${p}%`,
    'offline.done': 'All the hymns are kept on this device. You can read and search them without internet.',
    'offline.weekly': 'This browser deletes the copy if you go a week without opening the site.',
    'offline.failed': 'Could not keep all the hymns. Check your connection.',
    'offline.remove': 'Remove from this device',

    'count.hymns': n => plural(n, 'hymn', 'hymns'),
    'count.words': n => plural(n, 'word', 'words'),
    'count.translated': n => plural(n, 'translated', 'translated'),
    'count.allTranslated': 'all translated',

    'topics.title': 'What the hymns are about',
    'topics.sub': 'Pick a topic or a name to see its hymns, each with the stanza that speaks of it.',
    'topics.life': 'Topics in life',
    'topics.names': 'Who is named',
    'topics.all': 'All topics',
    'topic.aprender': 'Learning',
    'topic.amizade': 'Friendship',
    'topic.familia': 'Family and children',
    'topic.envelhecer': 'Youth and old age',
    'topic.dor': 'Pain and suffering',
    'topic.conflito': 'Conflict and reconciliation',
    'topic.cura': 'Health and healing',
    'topic.morte': 'Death and passing',
    'topic.deus': 'God',
    'topic.so-deus': 'Only God',
    'topic.trindade': 'Holy Trinity',
    'topic.jesus': 'Jesus Christ',
    'topic.maria': 'Virgin Mary',
    'topic.santos': 'Saints',
    'topic.anjos': 'Angels and archangels',
    'topic.mestre': 'Mestre Irineu and Juramidam',
    'topic.profetas': 'Old Testament figures',
    'topic.orixas': 'Orishas and Umbanda',
    'topic.caboclos': 'Caboclos and Indigenous peoples',
    'topic.encantados': 'Other enchanted beings',
    'topic.oriente': 'Buddha, Krishna and Shiva',
    'topic.count': ({ n, m }) => `${plural(n, 'hymn', 'hymns')}, in ${plural(m, 'hymnal', 'hymnals')}.`,
    'topic.countIn': ({ n, title }) => `${plural(n, 'hymn', 'hymns')} in ${title}.`,
    'topic.only': 'They name God and none of the others on the list.',
    'topic.note':
      'The hymns are found by expressions [chosen by hand](https://github.com/da1me/da1me.github.io/blob/main/src/topics.js). Some may be missing or out of place. [Tell us](https://github.com/da1me/da1me.github.io/issues).',

    'words.title': p => `“Amor”, love, appears in ${p}% of the hymns`,
    'words.sub':
      'The most common words by theme, and how many hymns each appears in. Tap one to read those hymns.',
    'theme.names': 'Sacred names',
    'theme.nature': 'Nature',
    'theme.virtues': 'Virtues and gifts',
    'theme.work': 'The path',
    'theme.other': 'Other words',

    'sky.title': 'Hymnals that sing alike',
    'sky.sub':
      'Each star is a hymnal. Lines join those that lean most on the same words, compared with the average of all.',
    'sky.links': 'Links per star',
    'sky.near': 'Sings most like',
    'sky.few': 'Has too few hymns to compare with the others.',
    'sky.open': 'Open the hymnal',
    'sky.map': 'Map of the hymnals. Use the arrow keys to move from star to star.',
    shared: list => `In common: ${list}`,
    fullscreen: 'Full screen',

    'hymnal.start': 'Read from the start',
    'hymnal.source': 'See it on Nossa Irmandade',
    'hymnal.hymns': 'Hymns',
    'hymnal.filter': 'Number or title',
    'hymnal.translated': 'Translated only',
    'hymnal.clear': 'Clear filters',
    'hymnal.lyrics': 'Search the lyrics in this hymnal',
    'hymnal.none': 'No hymn with that number or title.',
    'hymnal.noText': 'no text',
    'hymnal.words': 'Words of this hymnal',
    'hymnal.lvr': 'Download as .lvr',
    'hymnal.lvrNote': 'To open in the app [O Livro da Floresta](https://www.livrodafloresta.com/en/), which works offline, or in the [hymnal editor](https://www.livrodafloresta.com/en/editor/).',
    'cloud.apart': 'What sets it apart',
    'cloud.common': 'Most present',
    'cloud.apartNote': 'These appear here far more than in the other hymnals.',
    'cloud.commonNote': 'These appear in the most hymns of this hymnal.',
    'cloud.options': 'Options',
    'cloud.count': 'How many words',
    'cloud.stop': 'Include “de”, “que”, “eu” and other linking words',
    'cloud.image': 'Download image',
    'cloud.table': 'Download table (CSV)',
    'cloud.columns': ['word', 'times', 'hymns', 'theme', 'linking word'],
    'cloud.yes': 'yes',
    'cloud.word': ({ word, n }) => `${word}, in ${plural(n, 'hymn', 'hymns')}`,
    'themes.more.names': 'More sacred names than average',
    'themes.more.nature': 'More nature than average',
    'themes.more.virtues': 'More virtues and gifts than average',
    'themes.more.work': 'More about the path than average',
    'themes.same': 'Themes close to average',
    'themes.note':
      'Words of each theme in every 100, leaving out linking words. The mark shows the average of all hymnals.',
    'themes.value': ({ here, average }) => `${here} in every 100 (average ${average})`,
    'near.title': 'Sings most like',
    'numbers.title': 'In numbers',
    'numbers.words': 'Words sung',
    'numbers.distinct': 'Different words',
    'numbers.variety': 'Variety',
    'numbers.varietyNote': average =>
      `Different words in every 500 sung. The average hymnal has ${average}.`,
    'numbers.longest': 'Longest hymn',
    'numbers.shortest': 'Shortest hymn',

    'hymn.untitled': n => `Hymn ${n}`,
    'hymn.missing': 'The text of this hymn is not available here.',
    'hymn.gone': 'This hymn is no longer in this hymnal on Nossa Irmandade.',
    'hymn.listen': 'Listen on Nossa Irmandade',
    'hymn.repeats': 'Repeat',
    'hymn.barsNote': 'The bars mark the lines that are repeated.',
    'hymn.form': form => form.split(' - ').map(x => FORMS[x] || x).join(' · ').replace(/(\d)x/g, '$1×'),
    'hymn.to': to => `offered to ${to.replace(/^aos /, '').replace(/^à memória de /, 'the memory of ')}`,
    'hymn.englishOnly': 'Only the English version of this hymn is available.',
    'hymn.noEnglish': 'This hymn has no translation here yet.',
    'hymn.machine': 'Google’s machine translation',
    'hymn.pt': 'Portuguese',
    'hymn.en': 'English',
    'hymn.both': 'Both',
    'hymn.version': 'Language of the text',
    'hymn.smaller': 'Smaller text',
    'hymn.larger': 'Larger text',
    'hymn.same': 'Also in',
    'hymn.related': 'Similar hymns',
    'hymn.prev': 'Previous hymn',
    'hymn.next': 'Next hymn',
    'hymn.jump': 'Go to a hymn',
    'hymn.of': ({ at, total }) => `${at} of ${total}`,
    'hymn.print': 'Print',
    'scroll.start': 'Auto-scroll',
    'scroll.pause': 'Pause',
    'scroll.resume': 'Resume',
    'scroll.slower': 'Slower',
    'scroll.faster': 'Faster',
    'scroll.stop': 'Stop scrolling',

    favourite: 'Favourite',
    favourited: 'Favourite',
    share: 'Share',
    'share.copied': 'Link copied',
    'share.failed': 'Could not copy the link',

    'notes.title': 'Your notes',
    'notes.placeholder': 'Write here…',
    'notes.saving': 'Saving…',
    'notes.local': 'Saved in this browser',
    'notes.account': 'Saved to your account',
    'notes.failed': 'Could not save. Check your connection.',
    'notes.hint': 'Notes and favourites stay in this browser. Sign in to have them on your other devices.',
    'notes.hintWeekly':
      'Notes and favourites stay in this browser, which deletes them if you go a week without opening the site. Sign in so you do not lose them.',

    'saved.title': 'Favourites and notes',
    'saved.filter': 'Search favourites and notes',
    'saved.count': n => plural(n, 'saved item', 'saved items'),
    'saved.empty': 'Nothing saved yet. Tap the star on a hymn or hymnal to find it here.',
    'saved.hymnals': 'Hymnals',
    'saved.hymns': 'Hymns',

    'results.count': ({ n, q, m }) =>
      `${plural(n, 'hymn', 'hymns')} with “${q}”${m > 1 ? `, in ${num(m)} hymnals` : ''}`,
    'results.countIn': ({ n, q, title }) => `${plural(n, 'hymn', 'hymns')} with “${q}” in ${title}`,
    'results.none': q => `No hymn with “${q}”`,
    'results.tip': 'Try fewer words or another spelling.',
    'results.corrected': q => `Searching for “${q}”, the closest word found in the hymns.`,
    'results.meaning': ({ word, gloss }) => `“${word}”: ${gloss}`,
    'results.topic': 'Hymns on this topic:',
    'results.maybe': 'Perhaps one of these',
    'results.more': 'Show more',
    'results.where': 'Filter by hymnal',
    'results.any': 'All hymnals',
    'results.scoped': 'Search this hymnal by number, title or line.',
    'results.hymnals': 'Hymnals',
    'results.number': 'By number',
    'results.english': 'In the English translations',
    'results.start': 'Type a line, a word or a title, in Portuguese or English. To find a hymn by number, type “cruzeiro 29”.',

    'account.signIn': 'Sign in',
    'account.signOut': 'Sign out',
    'account.create': 'Create account',
    'account.menu': name => `Account of ${name}`,
    'account.intro':
      'An account keeps your favourites and notes on all your devices. You do not need one to read and search.',
    'account.google': 'Continue with Google',
    'account.or': 'or with email',
    'account.email': 'Email',
    'account.password': 'Password',
    'account.forgot': 'I forgot my password',
    'account.working': 'One moment…',
    'account.close': 'Close',
    'account.resetSent': email => `We sent a link to ${email}. Open it to set a new password.`,
    'account.synced': 'Your favourites and notes are now kept in your account',
    'account.syncFailed': 'Could not open your favourites and notes. Check your connection.',
    'account.error.default': 'Something went wrong. Please try again.',
    'account.error.invalid-email': 'Please check the email address.',
    'account.error.missing-email': 'Please enter your email.',
    'account.error.missing-password': 'Please enter your password.',
    'account.error.weak-password': 'The password needs at least 6 characters.',
    'account.error.email-already-in-use': 'There is already an account with that email. Try signing in.',
    'account.error.wrong': 'Wrong email or password.',
    'account.error.user-disabled': 'That account has been disabled.',
    'account.error.too-many-requests': 'Too many attempts in a row. Wait a little and try again.',
    'account.error.network-request-failed': 'No connection. Check the internet and try again.',
    'account.error.popup-closed-by-user': 'The Google window was closed before finishing.',
    'account.error.unavailable': 'That way of signing in is not available right now.',

    'load.hymns': p => `Loading the hymns… ${p}%`,
    'load.wait': 'Loading…',
    'load.failed': 'Could not load',
    'load.failedNote': 'Check your connection and try again.',
    'load.offlineNote': 'You are offline, and this page is not kept on this device yet.',
    'load.retry': 'Try again',
    'missing.title': 'Page not found',
    'missing.note': 'This address does not lead to any hymn or hymnal.',
    'missing.home': 'Go to the start',

    'foot.project': 'A project by the Æterni Anima collective',
    'foot.credit': 'Texts from Nossa Irmandade and O Livro da Floresta. The hymns belong to those who received them.',
    'foot.about': 'About this site',
    'foot.code': 'Code on GitHub',

    'about.title': 'About this site',
    'about.body': ({ hymns, hymnals, people }) => [
      ['', [
        '**Entre Folhas** is a project by the Æterni Anima collective. The name means “among the leaves” in Portuguese, where the same word can refer to the leaves of a forest and the pages of a hymnal.',
        `The collection brings together ${num(hymns)} Santo Daime hymns from ${num(hymnals)} hymnals by ${num(people)} people. Search for a line you remember or discover which words connect one hymnal to another.`
      ]],
      ['Where the texts come from', [
        'The texts come from [Nossa Irmandade](https://nossairmandade.com/) and [O Livro da Floresta](https://www.livrodafloresta.com/en/). The translations are from a copy of Nossa Irmandade made in 2024.',
        'Every page links to Nossa Irmandade, which has recordings of many hymns.',
        'The hymns belong to those who received them and to their communities. Do you look after a hymnal, and want it corrected or taken down? [Write to us](https://github.com/da1me/da1me.github.io/issues).'
      ]],
      ['How to read', [
        'The bars beside the lines mark what is repeated, as in printed hymnals. A bar inside another is a repeat within the repeat.'
      ]],
      ['How the numbers are made', [
        '**Counting.** When a hymn is in more than one hymnal, it counts only once in the total. Translations are left out of the word counts.',
        '**What sets a hymnal apart.** We compare how many of its hymns use each word with how many do elsewhere. The words well above what you would expect stand out.',
        '**Similar hymnals.** Two hymnals sit close when they lean on, and avoid, the same words. Hymns found in both are left out, so the likeness comes from the way of singing.',
        '**Themes.** These are lists of words chosen by hand. They [are in the code](https://github.com/da1me/da1me.github.io/blob/main/src/lexicon.js) and can be corrected.',
        '**Topics and names.** Each is a list of expressions, such as “falar do meu irmão” (speaking ill of my brother) for conflict. The site shows the stanza where they appear most.'
      ]],
      ['Found a mistake?', [
        'It may be a text, a translation or a number. [Tell us on GitHub](https://github.com/da1me/da1me.github.io/issues).'
      ]],
      ['Your data', [
        'The site has no tracking cookies and no ads. Favourites and notes stay in your browser. In Safari and on iPhones, they are deleted if you go a week without opening the site.',
        'If you create an account, they are also kept in Google’s Firebase, where no other visitor can see them.'
      ]],
      ['Without internet', [
        'The hymnals you have already opened still open without a connection. To take them all with you, use the button [at the end of the list of hymnals](#/hinarios).'
      ]],
      ['For research', [
        'Each hymnal has a table of all its words. The full collection is [a 2.5 MB JSON file](https://da1me.github.io/hinos/td.json), and the code behind the numbers is [on GitHub](https://github.com/da1me/da1me.github.io).',
        'Each hymnal can also be downloaded as .lvr, the [open format](https://github.com/livrodafloresta/lvr) of O Livro da Floresta.'
      ]]
    ]
  }
}

let lang = 'pt'

export const getLang = () => lang

/** Switch language. `remember` keeps the choice for the next visit. */
export function setLang (next, remember = false) {
  lang = next === 'en' ? 'en' : 'pt'
  if (typeof document === 'undefined') return
  document.documentElement.lang = lang === 'en' ? 'en' : 'pt-BR'
  if (!remember) return
  try {
    window.localStorage.setItem('aeterni-lang', lang)
  } catch (err) { /* storage is blocked: the choice lasts for this visit */ }
}

/** The text for `key` in the current language. */
export function t (key, value) {
  const entry = STRINGS[lang][key]
  if (entry === undefined) throw new Error(`Missing text: ${key}`)
  return typeof entry === 'function' ? entry(value) : entry
}

/** A number written the local way: 2.944 or 2,944. */
export function num (n, digits = 0) {
  return new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'pt-BR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  }).format(n)
}
