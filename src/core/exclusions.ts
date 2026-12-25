import { findStatus, isKnownKind, isPersonTransfer } from './kinds.ts'
import type { FileRow } from './movement.ts'
import { normalizeText } from './text.ts'

/** Why a movement is left out of the shared expenses. `by-default` comes from the rule of its name. */
export type ExclusionReason = (typeof EXCLUSION_REASONS)[number]

export const EXCLUSION_REASONS = ['duplicate', 'not-approved', 'between-us', 'by-default', 'by-hand'] as const

/**
 * Says why a movement is excluded without any rule, or `null` if it is not.
 * @param row - Movement to check.
 * @param people - Names of the two people, as the banks write them.
 */
export function findExclusion(row: FileRow, people: readonly string[]): Extract<ExclusionReason, 'not-approved' | 'between-us'> | null {
  const status = findStatus(row)
  if (status === 'waiting' || status === 'cancelled') return 'not-approved'
  // Something never seen before is for the user to judge
  if (!isKnownKind(row) || !isPersonTransfer(row)) return null
  return people.some((name) => isSameName(name, row.movement.name)) ? 'between-us' : null
}

/**
 * Compares two names of people, with the words in any order: `Alice Black` is `BLACK ALICE`.
 * @param first - Name of a person.
 * @param second - Name to compare it with.
 */
function isSameName(first: string, second: string): boolean {
  const [firstWords, secondWords] = [first, second].map((name) => normalizeText(name).split(' ').toSorted().join(' '))
  return firstWords !== '' && firstWords === secondWords
}
