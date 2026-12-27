# Pari e patta

Client-side React and TypeScript web app for two people who share expenses. It reads ING and Satispay exports, helps classify the movements, and copies them as rows for a Google Sheet. The sheet does the final math.

## Workflow

- Do only what the task asks. No extra features, files, dependencies or visual styles. If something is unclear or a choice is open, stop and ask.
- Plan first: list what can go wrong, then write the tests for those cases before the code.
- Report problems you notice outside the task, without fixing them.
- End with what you did and what to try in the app, step by step. Say what you could not verify.
- Stop the dev servers you started, and only those.

## Git

- You can commit. Never push, and never write on GitHub (PRs, issues, comments).
- Before each commit run `npm run check`. Stage files by name, never `git add -A` or `git add .`. Never skip the pre-commit hook.
- Conventional Commits with the most specific scope, imperative mood, short title. If there is more than one point, add a bulleted body, one line per bullet. `style` is only for code formatting, never for CSS changes.
- No attribution: no `Co-Authored-By`, no "Generated with", no session links.

## Private data

- Never copy real bank data (names, IBANs, movements, rules) into code, tests, docs or commits.
- The pre-commit hook blocks data files, JSON included. Never add a data file to its list of allowed settings files.
- Data files for the tests go in `tests/fixtures/`, and the code that invents movements in `tests/support/`. Both keep the structure of the real exports.
- Invented people always have women's names, such as Alice Black and Billie White, in tests, docs and examples. Men are already overrepresented in tech.

## Architecture

- `src/core/`: pure TypeScript, no DOM, no React. Parsing, rules, balances, export. `src/files/`: reads the bytes of a file with the browser APIs (zip, XML, text) and gives plain rows to the core. `src/ui/`: React, with `controls/` shared by the three screens, `files/`, `config/` (settings and rules) and `movements/`. The UI imports the other two, never the opposite.
- `src/demo/`: the invented month of “Try it with invented data”. It writes data in the format of the banks, read by the same parsers as the files of the user, and the browser downloads it only on click. In the session, `demo` says that the data is invented and keeps what was there before.
- Amounts are integer cents. Dates use Temporal.
- File content enters as `unknown` and is validated right away. A row that cannot be read is listed under its file with the reason: it never stops the import and never disappears.
- Session state lives in one reducer (`src/core/session.ts`) and is replaced, never mutated, so undo restores the previous state. Answers, status and reasons (`src/core/session-rows.ts`) and groups (`src/core/view.ts`) are worked out from it, never stored. Filters, search and order are only on the page (`useView.ts`), and a change of the period is not an undo step. `data-*` attributes are never a source of state.
- The code knows how to apply the rules, not which ones: people, letters, categories, exclusions and what to take off the names come from the file of the user. Without rules it excludes only copies, payments that were not approved and transfers between the two people. The rules useful to everyone are in `src/core/sources/recommended.ts`, and the user chooses whether to add them.
- What depends on a bank or a service is only in `src/core/sources/` and in `src/files/bank-file.ts`: the rest asks `SOURCES`.
- Nothing is sent to a server: the policy in `public/_headers` blocks every connection. Never loosen it without asking. `localStorage` holds only the theme, the session in progress, so work can continue on another day, and a session that could not be read, until the user deletes it. Saved data is validated when it is read back, like any external data. Two open tabs follow each other: test any change to `useSession.ts` with `npm run test:browser`. The user can clear the session.

## Code

`npm run check` enforces formatting, lint and types, and runs the unit tests: the config files are the reference, do not repeat them here. The rules below are not automated:

- Everything in English, invented data included. Italian appears only as data to recognize, such as `Pagamento Carta`.
- JSDoc says what the code does now, not its history. Comments are impersonal, never "we".
- Every fixed bug gets a test.
- Native HTML elements first. Keep the focus in place after an edit, announce changes, never show a state only with color.
- Colors: components use the roles of `src/styles/tokens.css`, never the palette or a new color. A color of the browser counts as a new one.
- After a change of the interface run `npm run test:browser`: it checks the whole path, accessibility and colors, and is not in the CI.
- UI copy is plain: no uppercase labels with wide letter spacing, no punchlines.
