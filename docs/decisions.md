# Decisions

This app comes from a real need. A few times a year I had to copy hundreds of bank movements by hand into the sheet where two of us keep our shared expenses. In April 2026 that became a Python script for the terminal. It worked, and it showed me what was missing. This web app in TypeScript is its upgrade, planned again from the start in December 2026.

These are the choices that shaped it, taken from the plan I kept while working. “Idea” says where each one started: from me, or from Claude, which I used to research, compare solutions and question my own. Every choice was mine to make.

## A web app that stays in the browser

- **Choice:** TypeScript, no server, no account and no database.
- **Why:** bank movements are private, and what is never uploaded cannot leak. The types help too: the Python script once kept a cancelled payment, because it only listed what to throw away.
- **Set aside:** translating the Python code line by line. I kept what it had taught me about the bank files, and nothing of how it was written.
- **Idea:** the web app and TypeScript were mine. Claude pointed out how much was worth keeping of the script, and what was not.

## Separate layers

- **Choice:** reading files, rules, session and interface are separate, and the core knows nothing about the page.
- **Why:** another bank should mean one new file, not changes everywhere.
- **How it changed:** my first draft had income and expenses as basic data. Discussing it, we saw that the basic data is a movement with a sign, and the rules decide where it goes. What I decide in a session also became separate from the rules that stay, so it can be undone.
- **Idea:** mine, corrected with Claude.

## Nothing gets lost

- **Choice:** a movement that does not count stays on the page with its reason, and can be recovered. A row that cannot be read is listed too.
- **Why:** I must be able to check at the end, and take back something useful.
- **Set aside:** dropping cancelled payments and internal transfers while reading the file.
- **Idea:** mine, already in the Python version.

## The balances must match

- **Choice:** for each file, the opening balance plus every movement must give the closing one.
- **Why:** it is the only way to be sure that no movement is missing between one export and the next.
- **Idea:** mine.

## A default for the group, an answer for each row

- **Choice:** the heading of a shop holds a default. It fills only the rows without an answer of their own, and never changes the others.
- **Why:** the same online shop sells me groceries, clothes and gifts, sometimes for one of us and sometimes for both.
- **Set aside:** one answer for the whole shop, and a panel that asked what to overwrite.
- **Idea:** mine. Claude had started from one answer for each group.

## Ready is not the same as checked

- **Choice:** the rules can complete a movement, but only the ones I lock are copied.
- **Why:** I look at all of them anyway, add notes and correct things. If I change view or come back after two days, I must see where I was.
- **Idea:** mine.

## Names recognized by a text

- **Choice:** search for a text, select what comes out and give it a name. From then on the app knows it.
- **Why:** the script compared whole names, so the same supermarket needed one rule for each of its shops.
- **How it changed:** trying the prototype, `emp` also took a studio with those letters in the middle of its name. Now a rule for a name looks only at the start of a word.
- **Idea:** mine.

## Few dependencies

- **Choice:** only React and the font reach the browser. Checking the data and reading Excel files is code of the project.
- **Why:** each package is something to trust and to keep updated, in an app that reads bank data.
- **Set aside:** a validation library and a spreadsheet library. Before giving up the second one, the small reader was compared with a known library on a real export, and every row was the same.
- **The price:** more code to test.
- **Idea:** mine. The reader was a proposal of Claude, tried before deciding.

## One place for the state

- **Choice:** every change is an action, and one function makes the next state.
- **Why:** I asked for the same example written in four ways, undo included. With this one, undo is a single step whatever the number of fields that change.
- **Set aside:** events, proxies and signals.
- **Idea:** I asked for the comparison and chose.

## React, after thinking of doing without

- **Choice:** React with Vite.
- **How it changed:** at first I wanted plain TypeScript, because the screens are few. Then I described the table I had in mind, with groups, filters and menus in the cells, like GitHub Projects. At that point React was the simpler way.
- **Idea:** mine, both times.

## Data that cannot leave

- **Choice:** a Content Security Policy blocks every connection, and a check before each commit stops exports, JSON data and IBANs.
- **Why:** “nothing is uploaded” should be something the browser enforces, not a promise.
- **Idea:** no real data in the repo was my rule from the first day. The policy came from Claude, after I asked for a security review.

## The session stays in the browser

- **Choice:** the work in progress is kept in the browser, can be downloaded, and is checked when it is read back.
- **How it changed:** at first I wanted to keep nothing there. But I do my accounting in short sessions over several days, so losing the page would mean losing the work.
- **Idea:** mine.

## Copy and paste, not an integration

- **Choice:** four buttons copy rows with only the columns of the sheet, divided by who paid.
- **Why:** the sheet already does the math, and I need each person's rows in their own block.
- **Set aside:** writing in the sheet through its API. It needs an account, permissions and a connection that the policy blocks.
- **Idea:** mine.

## Recent browsers only

The reasons are in the [README](../README.md#browser-support).

## A look with a reason

- **Choice:** shapes are straight on the left and round on the right, like a P. The logo is two of them that share a square, one for each person and one for what they share.
- **Why:** I did not want the usual dashboard. Colors have a meaning and always come with an icon or a word.
- **Idea:** palette, font and shape were mine, and so were the first sketches of the logo. We drew many versions and I chose.
