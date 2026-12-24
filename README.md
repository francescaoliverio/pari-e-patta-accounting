# Pari e patta

Italian for "all square". Turns bank exports into shared expenses for two people.

The app reads bank (ING) and Satispay exports, helps classify the movements, and copies them as rows ready for a Google Sheet.

Work in progress.

## Privacy

Files are read in the browser and never uploaded: a Content Security Policy blocks connections to any server. The session in progress is saved only in your browser, and you can clear it.

This repo contains only invented data. A pre-commit hook stops real IBANs, and bank exports or JSON data outside `tests/fixtures/`.

## Getting started

You need Node 26.

```sh
npm install
npm run dev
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
| `src/ui/` | React interface |
| `scripts/` | Checks that run before a commit |

## Deployment

The app runs on Cloudflare Workers with static assets. Every push to `main` triggers a build and a deploy.
