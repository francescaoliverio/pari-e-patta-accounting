---
name: write-pr
description: Write the title and body of a pull request for the current branch.
disable-model-invocation: true
---

Read the commits and the diff against `main`, then write the PR text for the user to paste. Do not open the PR.

Give the title and the body in two separate code blocks.

Title: `Feat/<Description>` or `Fix/<Description>`, for example `Feat/Read ING exports`.

Body:

- `## What`: one short sentence on what the PR does, then bold group titles with bullets under each.
- `## How to test`: bullets. Each one says where to go and what to do, then "Check that…" with the expected result.
- A blank line after each heading.

Content:

- Order from general to specific: shared changes first, then each area in the order of the app. Inside a group, main behavior first, then edge cases. The tests follow the same order.
- Describe what changes for who uses the app, in imperative mood. No file names or implementation details, unless a reviewer needs them.
- One idea per bullet. Merge related points and test only the main paths: the body must take a minute to read.
- Mention known limits only if they affect the test or the merge.
- No roles, no attribution, no praise, no closing summary, no em dashes, semicolons or emoji.
