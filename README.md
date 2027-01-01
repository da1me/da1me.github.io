# Entre Folhas

[Entre Folhas](https://da1me.github.io/) is a project by the Æterni Anima collective
to study the Santo Daime hymns through text mining, statistics and exegesis: what brings
hymnals, people and words together, and what sets each one apart.

It covers 123 hymnals with 4,039 different hymns received by 229 people. 581 of the hymns
are translated into English. The texts come from [Nossa Irmandade](https://nossairmandade.com/) and
[O Livro da Floresta](https://www.livrodafloresta.com/en/), and the hymns belong to those
who received them.

It is a static site in plain JavaScript, with no framework and no server of its own.

## Bring a hymnal

If you look after a hymnal, received or composed hymns, or publish them, you are invited
to [send them](https://github.com/da1me/da1me.github.io/issues/new), and to ask for
anything of yours to be corrected or taken down.

## What the study does

| Page | What it shows |
| --- | --- |
| Constellation | Hymnals, people or words joined by what they have in common, by the criterion you choose: way of singing, words, turn of phrase, line endings, shared verses, topics or hymns offered |
| A search or a topic | Where and by whom it is sung, what else is in those hymns, who speaks in them and in what part of the hymn it comes. The hymns come after |
| Study | Verses that pass from one person to another, rhymes, who the hymns speak as and to, the vocabulary, a test of the criteria of the constellation, and a map of hymnals and people on any two measures |
| A word | Who sings it most, what it goes with and rhymes with, how it was translated, and every verse that has it |
| A person | The hymns they received in every hymnal, their own words and who sings like them |
| Side by side | The words and measures that tell two hymnals or people apart, and their closest hymns |
| A hymnal | Its own words, its themes, where along it each word is sung, and which hymnals are near |
| A hymn | The verses it shares with others, its rarest words, its rhymes and its topics |

The site explains how each number is made, in [About](https://da1me.github.io/#/sobre).

## Take part

On [Participe](https://da1me.github.io/#/participe), anyone can ask for a study, an
analysis or anything else, and vote requests up or down. Hymns, hymnals and people have
notes: they are private, and whoever wants to can share theirs for others to read and vote
on. Reading needs no account; publishing and voting need one with a confirmed email.

## Support

The site is free and has no ads. [Apoie o Entre Folhas](https://da1me.github.io/#/apoie)
shows how to help keep it going.

## Run it on your computer

You need Node 22 or newer.

```bash
npm ci
npm run dev
```

Open <http://localhost:8092/>. The first start takes a few seconds longer, because it
prepares the hymns. After you change a file in `src/`, reload the page.

Reading without internet is off at `localhost`, so you always see your latest changes.
To try it, open <http://127.0.0.1:8092/> instead.

| Command | What it does |
| --- | --- |
| `npm run dev` | Serves the site and rebuilds the code each time a page loads |
| `npm run build` | Prepares the hymns and the code, as the published site has them |
| `npm run update` | Brings the hymns up to date, for whoever has the address of the file or a copy of it |
| `npm test` | Runs the tests. Some of them check the result of `npm run build` |
| `npm run test:rules` | Tests `firestore.rules` on your computer. It needs Java 21 or newer and the [Firebase CLI](https://firebase.google.com/docs/cli) |
| `npx standard` | Checks the code style (`npm run fixme` corrects most of it) |

## Where things are

| Path | What it is |
| --- | --- |
| `hinos/livro.json` | The texts, with repetition bars, dedications and authors. Written by `npm run update` |
| `hinos/td.json` | A copy of Nossa Irmandade from 2024 (18 MB). The translations come from it, and so do a few hymnals |
| `hinos/sources.json` | The page of each hymnal on Nossa Irmandade |
| `scripts/updateHymns.js`, `scripts/livro.js` | The update: read a newer file and give each hymn its place |
| `scripts/corpus.js`, `scripts/freshen.js` | Join the two sources, clean the texts, and tell originals from translations |
| `scripts/people.js` | Who received each hymn, with the different spellings of a name brought together |
| `scripts/analysis.js`, `scripts/study.js` | The comparisons: distinctive words, themes, similarity, shared verses, rhymes, voices, and the dictionary learned from the translations |
| `scripts/criteria.js` | The criteria of the constellation, and the test of how well each one knows a hymnal by half of it |
| `scripts/buildCorpus.js` | Runs all of the above and writes `hinos/site/` |
| `src/stats.js` | The statistics used both by the build and by the pages |
| `src/portrait.js` | The study of the hymns found by a search: what sets them apart from the others |
| `src/charts.js`, `src/constellation.js`, `src/cloud.js` | The charts, the constellations and the word clouds |
| `src/` | The site's code, one file per page in `src/views/`. It is bundled into `scripts/dist/` |
| `src/i18n.js` | Every sentence on the site, in Portuguese and English |
| `src/bars.js`, `src/lvr.js` | The repetition bars, and hymnals as [.lvr files](https://github.com/livrodafloresta/lvr) |
| `src/topics.js` | The expressions behind each topic and name, such as friendship or the orishas |
| `src/lexicon.js` | The words of each theme, their meanings in English, and the linking words left out of the counts |
| `src/account.js`, `src/auth.js`, `src/saved.js` | Accounts, favourites and private notes |
| `src/community.js`, `src/commons.js`, `src/posts.js` | Shared notes, requests and votes |
| `sw.js`, `src/offline.js` | Reading without internet |

`hinos/site/` and `scripts/dist/` are generated and stay out of git.

The site loads a short list first (`hinos/site/index.json`), then each hymnal when
someone opens it. The search, and the files behind the study (`sky.json`, `skies.json`, `people.json`,
`study.json`, `words.json`), come only when a page needs them.

## Publish

Every push to `main` runs `.github/workflows/pages.yml`, which builds, checks and
publishes the site.

**The source has to be GitHub Actions.** Check it in the repository's Settings → Pages →
Build and deployment → Source. With "Deploy from a branch", GitHub also publishes the
branch as it is, without the generated files. Whichever finishes last wins, so the site
can go blank.

## Update the hymns

```bash
npm run update              # download a newer version, if there is one
npm run update -- a.json    # or read a copy already on this computer
npm run build && npm test
```

The address to download from is not public. On a computer it goes in
`hinos/source.local.json`, which git ignores. On GitHub it is in the secrets
`HYMNS_MANIFEST` and `HYMNS_FILE`, which the workflow "Update the hymns" reads. Started by
hand, in Actions or with `gh workflow run update.yml`, it brings in a newer file, tests the
site and publishes it.

A hymnal that is new in the file enters the site by itself, and one that leaves the file
leaves the site. Those with no lyrics stay hidden until they have some.

The update lists every hymn that is new, changed or gone. Read the list before publishing.
Hymnals that are only in the 2024 copy stay as they were, except those in `NOT_SHOWN`
(`scripts/corpus.js`), which the site leaves out.

Saved favourites and notes point to a hymnal by its original title and person, and to a
hymn by its position. The update keeps both, even when a hymnal is renamed or its hymns
change order.

The translations were read by `scripts/getHymns.py`
in 2024. Do not replace `hinos/td.json` with a new reading: the positions come from it.

## Accounts

Everything on the site works without an account; favourites and notes then stay in the
visitor's browser. An account, through Firebase, keeps them on all of that person's
devices.

- `da1me.github.io` has to be listed in the Firebase console under Authentication →
  Settings → Authorized domains.
- `firestore.rules` decides who may read and write what. After changing it, run
  `npm run test:rules` and then `firebase deploy --only firestore:rules`. Publishing the
  site does not publish the rules.

| Collection | What it has | Who reads it |
| --- | --- | --- |
| `users/{uid}` | Favourites and private notes | That person |
| `notes`, `asks` | Shared notes and requests, with the count of their votes | Everyone |
| `authors/{post}` | Whose each text is. It is apart so that an unsigned text says nothing about who wrote it | That person |
| `votes/{uid}_{post}` | One person's vote on one text | That person |
| `writers/{uid}` | When someone last published. They wait 15 seconds between texts | Nobody |
| `admins/{uid}` | Who looks after the site | That person |

### Look after what people publish

Whoever has a document in `admins` can delete any note or request, and answer requests, on
the site itself. To add someone:

1. In the Firebase console, copy their User UID from Authentication → Users.
2. In Firestore Database, start a collection called `admins`, if there is none, and add a
   document with that UID as its ID. It needs no fields.

A text that reaches three more votes against than in favour is shown closed, and can still
be opened. Nothing tells you about a new request: look at the page now and then.
