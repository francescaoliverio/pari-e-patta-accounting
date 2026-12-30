<div align="center">

<img src="./assets/github-preview.png" alt="The name Pari e patta on a yellow card, with rows of round shapes around it. Each shape has an eye that looks at the card." width="360">

# Pari e patta

[🌐 Live on Cloudflare!](https://pari-e-patta.francesca-oliverio.workers.dev/)
</div>

Italian for _all square_. Turns bank exports into shared expenses for two people.

The app reads ING and Satispay exports, helps classify the movements, and copies them as rows ready for a Google Sheet.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./assets/movements-dark.png">
  <img src="./assets/movements-light.png" alt="The movements of an invented month, in groups by name. The group Market 24 is open and shows three rows with date, account, category, who they are for and amount. The other groups are closed, each with its state: ready, done, excluded or to review. Above them there are the search, the grouping and the button of the filters, at the bottom the buttons that copy expenses and income of each person.">
</picture>

<details>
<summary>More screenshots</summary>

**Filters**

<!-- The theme that the picture at the top does not show -->
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./assets/filters-light.png">
  <img src="./assets/filters-dark.png" alt="The movements with the filters open in a column beside the list: period, status, account of, for and source, each choice with its number of movements.">
</picture>

**Files**

<img src="./assets/files.png" alt="The first screen, with an area for the files of Alice and one for the files of Billie. Each one has an ING file and a Satispay file, with their days, how many movements they have and a label that says that the balance matches. Below there are the settings and rules and the session.">

<img src="./assets/files-dark.png" alt="The same screen in the dark theme.">

**Settings and rules**

<img src="./assets/settings-and-rules.png" alt="The settings, in four sections: people, categories, names from the bank and rules. The rules are open: each row has the name, the category with who it is for, and the text that the rule looks for. Some rules exclude the movements instead.">

<img src="./assets/settings-and-rules-dark.png" alt="The same settings in the dark theme.">

**Movements on a phone**

<p>
  <img src="./assets/movements-phone.png" alt="The movements on a narrow screen. The filters are behind a button, and each group takes two rows: the name above, its state and amount below." width="390">
  <img src="./assets/movements-phone-dark.png" alt="The same screen in the dark theme, with one filter on: its button shows the number." width="390">
</p>

</details>

## How it works

1. **Load** the bank files of each person, and the file with settings and rules if there is one.
2. **Check** the movements. The rules give them a name, a category and who they are for. The ones with a missing answer are in “To review”. The strip at the top says whether the balances match the ones of the bank.
3. **Lock** the ones that are right. They become “Done”, and only their name can still change.
4. **Copy** the rows and paste them in the sheet. There are four blocks: expenses and income of each person. Only the locked movements of the chosen period are copied, without the excluded ones.
5. **Download** settings and rules if they changed, to use them the next time.

## Privacy

Files are read in the browser and never uploaded: a Content Security Policy blocks connections to any server. The browser keeps the session in progress, so the work can go on another day. You can save it in a file, open it again and clear it.

This repo contains only invented data. A pre-commit hook stops real IBANs, bank exports or JSON data outside `tests/fixtures/`, and words that are not in English.

## Built with

React, TypeScript and Vite, with plain CSS. React and the font are the only packages that reach the browser: Excel files are read with the APIs of the browser itself. Tests with Vitest, Playwright and axe. Versions are in `package.json`.

## Browser support

The app needs Chrome or Edge 144, Firefox 139, Safari 27.3, or a newer version. An older browser shows a page that says it, and no file is read.

Starting from recent browsers is a choice, for two reasons.

**To learn.** With this project I wanted to study the JavaScript and CSS of today, not the ones of some years ago. It is a tool for my own use, so I could afford it. `Temporal`, the feature that sets the limit, has been in all the main browsers since December 2026, when Safari added it. I expect most people to have it within a year. [Baseline](https://web-platform-dx.github.io/web-features-explorer/features/temporal/) is more careful, and will call it widely available in June 2029.

**Because these features solve real problems here:**

| Feature | What it brings |
| --- | --- |
| `Temporal` | Days without a time or a time zone, so a movement can never slip to the day before. Comparing and counting days needs no library |
| `light-dark()` | Each color is written once, with its light and its dark value side by side |
| `@layer` | The order of the layers decides which style wins, so a single class is enough to change a base style |
| `<dialog>` | The browser keeps the focus inside, closes with Esc and gives the focus back |
| `field-sizing` and styled `<select>` | Fields as wide as their content, and menus with the colors of the app |
| `DecompressionStream` | Excel files are zip files, and the browser opens them without a library |
| `Map.groupBy` and the new methods of `Set` | Groups and selections in one line, without changing the original data |

Where only a smaller feature is missing, the app still works. For example, a browser that cannot style the menus shows its own.

## Lighthouse

| Category | Mobile | Desktop |
| --- | --- | --- |
| Performance | 100 | 96 |
| Accessibility | 100 | 100 |
| Best Practices | 100 | 100 |
| SEO | 91 | 91 |
| Agentic Browsing | 2 of 4 | 2 of 4 |

Measured on 26 December 2026 with Lighthouse 13.9.1, on the first page of the [live site](https://pari-e-patta.francesca-oliverio.workers.dev/), before any file is loaded, and before the app had invented data to try. Each column is the median of three runs.

SEO loses its points on `robots.txt`. The site has a valid one, but Lighthouse asks for it from inside the page, where the security policy blocks every connection.

The full reports are in [docs/lighthouse/mobile.html](./docs/lighthouse/mobile.html) and [docs/lighthouse/desktop.html](./docs/lighthouse/desktop.html). GitHub shows them as code: download them and open them in a browser.

## Getting started

You need Node 26 or newer.

```sh
npm install
npm run dev
```

## Files to load

Real files stay out of the repo. The first screen reads:

- ING exports (`.csv`) and Satispay exports (`.xlsx`), each in the area of the person who has the account
- one file with settings and rules
- a session that was downloaded

The (?) next to each person shows the columns of the bank files.

## Settings and rules

Write them in the app with “View and change”, or save a name while you check the movements. Then download them: the file is the copy to keep. For example:

```json
{
  "version": 3,
  "people": [
    { "letter": "A", "name": "Alice", "accountNames": ["Alice Black"] },
    { "letter": "B", "name": "Billie", "accountNames": ["Billie White"] }
  ],
  "both": "2",
  "categories": ["Groceries", "Bar", "Home", "Gifts", "Salary", "Extra"],
  "incomeCategories": { "always": ["Salary", "Extra"], "onlyPositive": ["Gifts"] },
  "nameCleaning": { "keepAfter": ["SumUp *"], "remove": ["Srl", "S.A."] },
  "rules": [
    { "name": "Bar Turin", "category": "Bar", "owner": "2", "exclude": false, "recognizedBy": [{ "match": "exact", "text": "bar turin" }] },
    { "name": "Shop Online", "category": null, "owner": null, "exclude": false, "recognizedBy": [{ "match": "contains", "text": "shop online" }] },
    { "name": "Rent", "category": null, "owner": null, "exclude": true, "recognizedBy": [{ "match": "contains", "in": "anywhere", "text": "house rent" }] }
  ]
}
```

- `letter` and `both` are the values of the column “For” in the sheet, and the rules use them in `owner`. `name` can be missing, and is only shown on the page.
- `accountNames` are the names of a person as the banks write them, with the words in any order. They are needed to recognize the transfers between the two people: without them nothing can be copied.
- `categories` are the choices of the menus, in this order. The ones in `always` go in the income tab of the sheet, and the ones in `onlyPositive` go there only when money comes in. All the others go in the expenses tab.
- `nameCleaning` shortens the names that no rule recognizes. `keepAfter` keeps only what comes after a text, so “SumUp *Bar Sunny” becomes “Bar Sunny”. `remove` takes a text off: “Srl” also takes off “S.r.l.”, while a text with dots, such as “S.A.”, needs its dots.
- In a rule, `null` means "ask every time", and `exclude` keeps the movements out of the sheet.
- `recognizedBy` says which movements a rule is for. The whole text must be the same with `exact`, or only a part of it with `contains`. The text is looked for in the name, or where `in` says: `type` is the type given by the bank, and `anywhere` is all the texts of the movement.
- If more than one rule recognizes a movement, `type` wins, then `anywhere`, then the name. In the same place `exact` wins over `contains`, and a longer text over a shorter one.

Without any rule, the app excludes only the copies of a movement, the payments that were not approved and the transfers between the two people. “Add the recommended rules” also excludes the top-ups, withdrawals, savings, investments and cashback of Satispay. It keeps the PayPal payments under one name, and adds the most common texts to take off the names. Without these rules the top-ups wait in “To review”.

Two older formats can be loaded too: settings and rules in two files, and rules written as an object with the texts of the bank as keys.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run check` | Run format, lint, type and unit test checks |
| `npm run test:browser` | Go through the built app in a real browser, in light and dark, and check accessibility and colors |
| `npm run build` | Build the app in `dist/` |
| `npm run format` | Format all files |
| `npm run spell` | Check that names, comments and docs are in English |
| `npm run unused` | List unused files, exports and dependencies |
| `npm run screenshots` | Take the screenshots of this page again, from the invented data of the app |

The browser tests are not in the CI. The first time, both they and the screenshots need `npx playwright install chromium`.

`npm install` also turns on the pre-commit hook in `.githooks/`.

## Structure

| Folder | Content |
| --- | --- |
| `src/core/` | Parsing, checks, rules, session and export, without DOM or React |
| `src/core/sources/` | Everything that depends on ING and Satispay, one file each, and the recommended rules |
| `src/files/` | From the bytes of a file to text or rows, with the browser APIs |
| `src/demo/` | The invented month that the first screen can load, with its settings and rules |
| `src/ui/` | React interface: `files/`, `config/` and `movements/` are the three screens, and `controls/` is shared |
| `src/styles/` | Palette, roles of the colors and base styles |
| `tests/` | Tests, invented files and the generator of movements. `tests/browser/` runs in a real browser |
| `public/` | Security policy, icons, image of the link preview, and the theme chosen before the page is drawn |
| `assets/` | Images of this page |
| `docs/` | Decisions behind the app, and Lighthouse reports |
| `scripts/` | Check for private data, that runs before a commit, and screenshots |

## Another bank or service

What the app knows about a bank or a service is in `src/core/sources/`. To add one:

1. Copy the file of the most similar one, and change how the rows are read, the types, the statuses, the transfers with the other account of the same person, the balance and the example of the (?).
2. Add its id to `Source` in `src/core/movement.ts`, and to both lists of `sources.ts`. The type check finds what is missing only in the first one.
3. Choose in `src/files/bank-file.ts` how to recognize its files. A zip is read as Satispay, and anything else as ING.
4. Write in `recommended.ts` the rules that are useful to everyone with that bank, and the texts to take off its names.

The rest of the app takes names, filters and help from there.

## Deployment

The app runs on Cloudflare Workers with static assets. Every push to `main` triggers a build and a deploy.

## How it was made

This app comes from a need of my own: copying hundreds of movements by hand, a few times a year, into the sheet of our shared expenses. It started in April 2026 as a Python script for the terminal. This web app is its upgrade, planned again from the start in December 2026.

I planned it and made its decisions: what it does, its architecture, how it treats the data, and how it looks. Claude helped me to research, compare solutions and question my ideas, and Claude Code wrote the code, under my supervision.

Most of the work came before the code. Requirements, data model, project rules and interface were discussed one by one and written in a plan, with the reason for each choice. Then every part became a detailed task, with its tests, automatic checks and reviews. Proposals and reviews went both ways, and the last word was always mine.

The main choices, with what I set aside and where each idea came from, are in [docs/decisions.md](./docs/decisions.md).
