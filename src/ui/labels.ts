import { formatDay } from '../core/day.ts'
import type { ExclusionReason } from '../core/exclusions.ts'
import type { Source } from '../core/movement.ts'
import type { SaveState } from './session-store.ts'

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
