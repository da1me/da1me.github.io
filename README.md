# Entre Folhas

[Entre Folhas](https://da1me.github.io/) is a project by the Æterni Anima collective
for reading, searching and exploring Santo Daime hymns.

The site has 64 hymnals with 2,944 different hymns, 587 of them translated into
English. The texts come from [Nossa Irmandade](https://nossairmandade.com/), and the
hymns belong to those who received them.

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
| `npm test` | Runs the tests. Some of them check the result of `npm run build` |
| `npx standard` | Checks the code style (`npm run fixme` corrects most of it) |

## Where things are

| Path | What it is |
| --- | --- |
| `hinos/td.json` | Every hymn, as copied from Nossa Irmandade (18 MB) |
| `hinos/sources.json` | The page of each hymnal on Nossa Irmandade |
| `scripts/buildCorpus.js`, `scripts/analysis.js` | Clean the texts, tell originals from translations, and compare hymns and hymnals. They write `hinos/site/` |
| `src/` | The site's code, one file per page in `src/views/`. It is bundled into `scripts/dist/` |
| `src/i18n.js` | Every sentence on the site, in Portuguese and English |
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
pip install -r requirements.txt
make scrape
cp "hinos/Individual Hinários.json" hinos/td.json
npm run build && npm test
```

The scrape reads several thousand pages, so it takes a while.

Saved favourites and notes point to a hymnal by its title and person, and to a hymn by
its position. If one of those changes at the source, what people saved there no longer
finds its hymn.

## Accounts

Reading, searching, favourites and notes all work without an account; favourites and
notes then stay in the visitor's browser. An account, through Firebase, keeps them on
all of that person's devices.

- `da1me.github.io` has to be listed in the Firebase console under Authentication →
  Settings → Authorized domains.
- `firestore.rules` lets each person reach only their own data. After changing it, run
  `firebase deploy --only firestore:rules`.
