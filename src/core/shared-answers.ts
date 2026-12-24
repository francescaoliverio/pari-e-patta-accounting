import type { Answers, Row } from './row.ts'

/** The answers that some movements have in common. `undefined` means that they are different. */
export type SharedAnswers = { [Key in keyof Answers]: Answers[Key] | undefined }

/**
 * Finds the answers that are the same in all the movements.
 * @param rows - Movements to compare. Without any there is nothing in common.
 */
export function findSharedAnswers(rows: readonly Row[]): SharedAnswers {
  /** Gives the value of the first movement, if all the others have it too. */
  const share = <Key extends keyof Answers>(key: Key): Answers[Key] | undefined => {
    const value = rows[0]?.answers[key]
    return rows.every(({ answers }) => answers[key] === value) ? value : undefined
  }
  return { name: share('name'), category: share('category'), owner: share('owner'), note: share('note') }
}
