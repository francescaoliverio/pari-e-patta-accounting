import { formatDay } from '../core/day.ts'
import type { ExclusionReason } from '../core/exclusions.ts'
import type { Source } from '../core/movement.ts'
import type { SaveState } from './session-store.ts'
import type { Row, RowState } from '../core/row.ts'
import type { Group, View } from '../core/view.ts'

export const SOURCE_LABELS: Record<Source, string> = { ing: 'ING', satispay: 'Satispay' }

export const REASON_LABELS: Record<ExclusionReason, string> = {
  duplicate: 'Already in another file',
  'not-approved': 'Waiting or cancelled',
  internal: 'Transfer between bank and Satispay, savings, investments, cashback or points',
  'between-us': 'Transfer between your accounts',
  'excluded-text': 'Contains a text chosen in the settings',
  'by-default': 'Always excluded, by its name',
  'by-hand': 'Excluded by you',
}

export const SAVE_LABELS: Record<SaveState, string> = {
  saved: 'Saved in this browser',
  full: 'Not saved: the browser has no more room. Download the session before closing the page.',
  blocked: 'Not saved: this browser does not let the page save. Download the session before closing the page.',
  other: 'Not saved: another tab has another version of the app. Download the session, then reload this page.',
}

export const STATE_LABELS: Record<RowState, string> = { review: 'To review', ready: 'Ready', done: 'Done', excluded: 'Excluded' }

/** Shown in the place of the answers of an excluded movement. */
export const SHORT_REASONS: Record<ExclusionReason, string> = {
  duplicate: 'already in another file',
  'not-approved': 'waiting or cancelled',
  internal: 'transfer or savings',
  'between-us': 'between your accounts',
  'excluded-text': 'text in the settings',
  'by-default': 'always, by its name',
  'by-hand': 'by you',
}

const WHOLE_EUROS = new Intl.NumberFormat('en-US')

/**
 * Writes an amount to read on the page, such as `−€1,234.50`.
 * @param cents - Whole number of cents.
 */
export function showAmount(cents: number): string {
  const digits = Math.abs(cents)
  return `${cents < 0 ? '−' : ''}€${WHOLE_EUROS.format(Math.trunc(digits / 100))}.${String(digits % 100).padStart(2, '0')}`
}

/**
 * Writes a day in short, such as `31/12`.
 * @param date - Day to write.
 */
export function showDay(date: Temporal.PlainDate): string {
  return formatDay(date).slice(0, 5)
}

/**
 * Writes how many things there are.
 * @param count - Any whole number.
 * @param singular - Word for one thing. The plural adds an “s”.
 */
export function showCount(count: number, singular: string): string {
  return `${count} ${singular}${count === 1 ? '' : 's'}`
}

/** Something said to the user. The number makes a repeated text new, or a screen reader would not say it again. */
export type Message = { number: number; text: string }

/**
 * Describes a movement in a few words, for the names of its controls.
 * @param row - Movement, or a part of it.
 */
export function describeRow(row: Row): string {
  const { movement, part, parts } = row
  const text = `${movement.name || movement.description || 'movement without a name'}, ${showDay(movement.date)}`
  return parts > 1 ? `${text}, part ${part}` : text
}

/** Headings of the movements that do not have the value they are grouped by. */
const NO_VALUE_LABELS: Partial<Record<View['groupBy'], string>> = { none: 'All movements', name: 'Without a name', category: 'No category', owner: 'For nobody yet' }

/**
 * Writes the heading of a group.
 * @param group - Movements that are together.
 * @param groupBy - What they have in common.
 */
export function describeGroup(group: Group, groupBy: View['groupBy']): string {
  const { value, isExcluded } = group
  if (isExcluded) return 'Excluded'
  if (value === null) return NO_VALUE_LABELS[groupBy] ?? ''
  if (groupBy === 'state') return Object.entries(STATE_LABELS).find(([state]) => state === value)?.[1] ?? ''
  if (groupBy === 'holder') return `Account of ${value}`
  return groupBy === 'owner' ? `For ${value}` : value
}
