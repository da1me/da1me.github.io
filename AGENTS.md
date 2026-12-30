# AGENT Instructions

`README.md` explains how the site is put together.

## Generated files

`scripts/dist/` (from `src/`), and `hinos/site/` and `hinos/full.json` (from
`hinos/livro.json` and `hinos/td.json`), are generated and git-ignored. Never edit them by
hand. Run `make b` to rebuild them after changing anything in `src/`, `scripts/` or
`hinos/`. `hinos/livro.json` is written by `npm run update`: do not edit it either.

## Rules that are easy to break

- `hymnalKey` in `src/text.js` and the position of a hymn in its hymnal identify
  people's saved favourites and notes. Do not change how either is made. A new hymn goes
  after the others in `hinos/livro.json`, one that left keeps its place, and `order` says
  how to show them.
- A person's key (`k` in `hinos/site/people.json`) identifies the notes about them.
- Leave the hymnals in `hinos/td.json` as they are. It has the only copy of the
  translations, and the first positions come from it.
- `src/text.js`, `src/lexicon.js`, `src/search.js`, `src/stats.js` and `src/topics.js` run
  both in the build and in the browser, so the numbers on the site match the lists they open. Keep
  them free of browser and Node APIs.
- The site is for studying the hymns through text mining and exegesis. Reading and
  searching serve that: do not describe it as a site for reading and searching.
- Credit the sources by name and link, and nothing more. What someone told us in private
  (where a file is, how or when it is made, what it lacks, who said what) stays out of the
  site, the code, the README and the commit messages. Addresses go in `hinos/*.local.json`
  and in the repository's secrets.
- Say only what the numbers support, and explain in "About" how a new one is made.
- Every sentence shown on the site is in `src/i18n.js`, in both languages.
- A new file that the browser loads must also be copied in the "Stage site" step of
  `.github/workflows/pages.yml`, and match `isOurs` in `sw.js` to work offline.

## Checks

Run `npm run build`, `npx standard` and `npm test` before committing, in that order: some
tests check the build. CI runs the three and does not publish if one fails.

After changing `firestore.rules`, also run `npm run test:rules` (Java 21 or newer). CI does
not run it, and does not publish the rules: `firebase deploy --only firestore:rules` does.
