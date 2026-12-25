import type { ExclusionReason } from '../core/exclusions.ts'
import { formatAmount } from '../core/money.ts'
import type { Source } from '../core/movement.ts'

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

/**
 * Writes an amount to read on the page.
 * @param cents - Whole number of cents.
 */
export function showAmount(cents: number): string {
  return `${formatAmount(cents)} €`
}

/**
 * Writes how many things there are.
 * @param count - Any whole number.
 * @param singular - Word for one thing. The plural adds an “s”.
 */
export function showCount(count: number, singular: string): string {
  return `${count} ${singular}${count === 1 ? '' : 's'}`
}
