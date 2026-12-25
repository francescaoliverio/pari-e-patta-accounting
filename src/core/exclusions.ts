import { isInternal, isKnownKind, isWaitingOrCancelled, isPersonTransfer } from './kinds.ts'
import type { FileRow } from './movement.ts'
import { normalizeText } from './text.ts'

/** Why a movement is left out of the shared expenses. `by-default` comes from the default of its name. */
export type ExclusionReason = (typeof EXCLUSION_REASONS)[number]

export const EXCLUSION_REASONS = ['duplicate', 'not-approved', 'internal', 'between-us', 'excluded-text', 'by-default', 'by-hand'] as const

/** What the user wants to leave out. */
export type ExclusionOptions = {
  /** Names of the two people, as banks write them. */
  names: readonly string[]
  /** Pieces of text, such as the one that identifies the rent. */
  texts: readonly string[]
}

/**
 * Says why a movement is excluded by default, or `null` if it is not. The first reason that applies wins.
 * @param row - Movement to check.
 * @param options - What the user wants to leave out.
 */
export function findExclusion(row: FileRow, options: ExclusionOptions): Exclude<ExclusionReason, 'duplicate' | 'by-default' | 'by-hand'> | null {
  if (isWaitingOrCancelled(row)) return 'not-approved'
  // Something never seen before is for the user to judge
  if (!isKnownKind(row)) return null
  if (isInternal(row)) return 'internal'
  if (isPersonTransfer(row) && options.names.some((name) => isSameName(name, row.movement.name))) return 'between-us'
  const { name, note, description } = row.movement
  const contents = [name, note, description].map(normalizeText)
  return options.texts.some((text) => contents.some((content) => containsText(content, text))) ? 'excluded-text' : null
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

/**
 * Looks for a text chosen by the user. An empty one would be found everywhere, so it never matches.
 * @param content - Text that is already normalized.
 * @param text - Text to look for.
 */
function containsText(content: string, text: string): boolean {
  const wanted = normalizeText(text)
  return wanted !== '' && content.includes(wanted)
}
