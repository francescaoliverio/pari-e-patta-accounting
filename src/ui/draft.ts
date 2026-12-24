import type { Answers, Row } from '../core/row.ts'

/** Answers that the user changed and did not save yet. */
export type Draft = Partial<Answers>

/**
 * Adds a change to a draft. A field that is back to the current answer is not a change, so saving does not touch it.
 * @param answers - Current answers.
 * @param draft - Changes made until now.
 * @param change - Field that the user has just changed.
 */
export function updateDraft(answers: Answers, draft: Draft, change: Draft): Draft {
  const next = { ...draft, ...change }
  if (next.name === answers.name) delete next.name
  if (next.category === answers.category) delete next.category
  if (next.owner === answers.owner) delete next.owner
  if (next.note === answers.note) delete next.note
  return next
}

/**
 * Finds the answers that are the same in all the movements. The others are shown empty.
 * @param rows - Movements of a group.
 */
export function findSharedAnswers(rows: readonly Pick<Row, 'answers'>[]): Answers {
  const [names, categories, owners] = [new Set(rows.map(({ answers }) => answers.name)), new Set(rows.map(({ answers }) => answers.category)), new Set(rows.map(({ answers }) => answers.owner))]
  return { name: findOnly(names) ?? '', category: findOnly(categories) ?? '', owner: findOnly(owners), note: '' }
}

/**
 * Gives the value of a set that has only one, or `null`.
 * @param values - Different values found.
 */
function findOnly<Value>(values: ReadonlySet<Value>): Value | null {
  const [first] = values
  return values.size === 1 && first !== undefined ? first : null
}
