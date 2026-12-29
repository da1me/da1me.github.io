# AGENT Instructions

`README.md` explains how the site is put together.

## Generated files

`scripts/dist/` (from `src/`) and `hinos/site/` (from `hinos/td.json`) are generated and
git-ignored. Never edit them by hand. Run `make b` to rebuild both after changing
anything in `src/`, `scripts/` or `hinos/td.json`.

## Rules that are easy to break

- `hymnalKey` in `src/text.js` and the position of a hymn in its hymnal identify
  people's saved favourites and notes. Do not change how either is made.
- `src/text.js`, `src/lexicon.js`, `src/search.js` and `src/topics.js` run both in the
  build and in the browser, so the numbers on the site match the lists they open. Keep
  them free of browser and Node APIs.
- Every sentence shown on the site is in `src/i18n.js`, in both languages.
- A new file that the browser loads must also be copied in the "Stage site" step of
  `.github/workflows/pages.yml`, and match `isOurs` in `sw.js` to work offline.

## Checks

Run `npm run build`, `npx standard` and `npm test` before committing, in that order: some
tests check the build. CI runs the three and does not publish if one fails.
