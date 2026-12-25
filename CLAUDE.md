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
- Test files go in `tests/fixtures/`, with invented data that keeps the structure of the real exports.
- Invented people always have women's names, such as Alice Black and Billie White, in tests, docs and examples. Men are already overrepresented in tech.

## Architecture

- `src/core/`: pure TypeScript, no DOM, no React. Parsing, rules, balances, export. `src/files/`: reads the bytes of a file with the browser APIs (zip, XML, text) and gives plain rows to the core. `src/ui/`: React. The UI imports the other two, never the opposite.
- Amounts are integer cents. Dates use Temporal.
- File content enters as `unknown` and is validated right away. A row that cannot be read becomes an entry in the import report: it never stops the import and never disappears.
- Session state lives in one reducer (`src/core/session.ts`) and is replaced, never mutated, so undo restores the previous state. Answers, status, reasons and groups are worked out from it (`src/core/session-rows.ts`), never stored. `data-*` attributes are never a source of state.
- Nothing is sent to a server: the policy in `public/_headers` blocks every connection. Never loosen it without asking. `localStorage` holds only the theme and the session in progress, so work can continue on another day. Saved data is validated when it is read back, like any external data. The user can clear the session.

## Code

`npm run check` enforces formatting, lint and types: the config files are the reference, do not repeat them here. The rules below are not automated:

- Everything in English, invented data included. Italian appears only as data to recognize, such as `Pagamento Carta`.
- JSDoc says what the code does now, not its history. Comments are impersonal, never "we".
- Every fixed bug gets a test.
- Native HTML elements first. Keep the focus in place after an edit, announce changes, never show a state only with color.
- UI copy is plain: no uppercase labels with wide letter spacing, no punchlines.
