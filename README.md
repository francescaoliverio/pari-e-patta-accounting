# Pari e patta

Italian for "all square". Turns bank exports into shared expenses for two people.

The app reads bank (ING) and Satispay exports, helps classify the movements, and copies them as rows ready for a Google Sheet.

Work in progress. The whole path works, with a bare page to try it: the final interface comes later.

## Privacy

Files are read in the browser and never uploaded: a Content Security Policy blocks connections to any server. The session is kept only while the page is open. You can save it in a file, open it again and clear it.

This repo contains only invented data. A pre-commit hook stops real IBANs, and bank exports or JSON data outside `tests/fixtures/`.

## Getting started

You need Node 26.

```sh
npm install
npm run dev
```

## Files to load

Real files stay out of the repo. The page reads:

- ING exports (`.csv`) and Satispay exports (`.xlsx`), one person at a time
- settings, needed to write the rows for the sheet
- rules, which fill name, category and "Di" (`owner`) of the shops you already know

Settings:

```json
{
  "people": { "F": ["Ada Neri"], "M": ["Bianca Rossi"] },
  "excludedTexts": ["affitto casa"],
  "incomeCategories": { "always": ["Stipendio", "Extra"], "onlyPositive": ["Regali"] }
}
```

Rules, where the first match wins and `null` means "ask every time":

```json
{
  "rules": [
    { "match": "exact", "text": "bar sport", "name": "Bar Sport", "category": "Bar", "owner": "2" },
    { "match": "contains", "text": "shop online", "name": "Shop Online", "category": null, "owner": null }
  ]
}
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run check` | Run format, lint, type and unit test checks |
| `npm run build` | Build the app in `dist/` |
| `npm run format` | Format all files |
| `npm run spell` | Check that names, comments and docs are in English |
| `npm run unused` | List unused files, exports and dependencies |

`npm install` also turns on the pre-commit hook in `.githooks/`.

## Structure

| Folder | Content |
| --- | --- |
| `src/core/` | Parsing, checks, rules, session and export, without DOM or React |
| `src/files/` | From the bytes of a file to text or rows, with the browser APIs |
| `src/ui/` | React interface |
| `tests/` | Tests, invented files and the generator of movements |
| `scripts/` | Checks that run before a commit |

## Deployment

The app runs on Cloudflare Workers with static assets. Every push to `main` triggers a build and a deploy.
