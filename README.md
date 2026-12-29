# Entre Folhas

[Entre Folhas](https://da1me.github.io/) is a project by the Æterni Anima collective
for reading, searching and exploring Santo Daime hymns.

The site has 64 hymnals with 2,951 different hymns, 589 of them translated into
English. The texts come from [Nossa Irmandade](https://nossairmandade.com/) and
[O Livro da Floresta](https://www.livrodafloresta.com/en/), and the hymns belong to those
who received them.

It is a static site in plain JavaScript, with no framework and no server of its own.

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
| `npx standard` | Checks the code style (`npm run fixme` corrects most of it) |

## Where things are

| Path | What it is |
| --- | --- |
| `hinos/livro.json` | The texts, with repetition bars, dedications and authors. Written by `npm run update` |
| `hinos/td.json` | A copy of Nossa Irmandade from 2024 (18 MB). The translations come from it, and so do a few hymnals |
| `hinos/sources.json` | The page of each hymnal on Nossa Irmandade |
| `scripts/updateHymns.js`, `scripts/livro.js` | The update: read a newer file and give each hymn its place |
| `scripts/buildCorpus.js`, `scripts/freshen.js`, `scripts/analysis.js` | Join the two sources, clean the texts, tell originals from translations, and compare hymns and hymnals. They write `hinos/site/` |
| `src/` | The site's code, one file per page in `src/views/`. It is bundled into `scripts/dist/` |
| `src/i18n.js` | Every sentence on the site, in Portuguese and English |
| `src/bars.js`, `src/lvr.js` | The repetition bars, and hymnals as [.lvr files](https://github.com/livrodafloresta/lvr) |
| `src/topics.js` | The expressions behind each topic and name, such as friendship or the orishas |
| `src/lexicon.js` | The words of each theme, their meanings in English, and the linking words left out of the counts |
| `sw.js`, `src/offline.js` | Reading without internet |

`hinos/site/` and `scripts/dist/` are generated and stay out of git.

The site loads a short list first (`hinos/site/index.json`), then each hymnal when
someone opens it, and the search only when someone searches.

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

The update lists every hymn that is new, changed or gone. Read the list before publishing:

- **"On the site but not in the file"** are hymnals that the update cannot reach. They stay
  as they were.
- **"In the file but not on the site"** are hymnals nobody has added here. Ask whoever looks
  after a hymnal before adding it. It then needs an entry in `hinos/td.json` (person and
  title, with no hymns) and its page in `hinos/sources.json`.

Saved favourites and notes point to a hymnal by its original title and person, and to a
hymn by its position. The update keeps both, even when a hymnal is renamed or its hymns
change order.

The translations were read by `scripts/getHymns.py`
in 2024. Do not replace `hinos/td.json` with a new reading: the positions come from it.

## Accounts

Reading, searching, favourites and notes all work without an account; favourites and
notes then stay in the visitor's browser. An account, through Firebase, keeps them on
all of that person's devices.

- `da1me.github.io` has to be listed in the Firebase console under Authentication →
  Settings → Authorized domains.
- `firestore.rules` lets each person reach only their own data. After changing it, run
  `firebase deploy --only firestore:rules`.
