import { formatDay } from '../core/day.ts'
import type { ExclusionReason } from '../core/exclusions.ts'
import { findEntry, type Default, type Recognition } from '../core/names.ts'
import { OWNERS, type Letters } from '../core/owner.ts'
import type { Session } from '../core/session.ts'
import { SOURCE_IDS, SOURCES } from '../core/sources/sources.ts'
import type { SaveState } from './session-store.ts'
import type { Row, RowState } from '../core/row.ts'
import type { Group, View } from '../core/view.ts'

/** All the sources in one text, such as `ING and Satispay`. */
export const SOURCE_NAMES = new Intl.ListFormat('en').format(SOURCE_IDS.map((source) => SOURCES[source].label))

export const SAVE_LABELS: Record<SaveState, string> = {
  saved: 'Saved in this browser',
  full: 'Not saved: the browser has no more room. Download the session before closing the page.',
  blocked: 'Not saved: this browser does not let the page save. Download the session before closing the page.',
  other: 'Not saved: another tab has another version of the app. Download the session, then reload this page.',
}

export const STATE_LABELS: Record<RowState, string> = { review: 'To review', ready: 'Ready', done: 'Done', excluded: 'Excluded' }

/** Shown in the place of the answers of an excluded movement. */
export const REASON_LABELS: Record<ExclusionReason, string> = {
  duplicate: 'already in another file',
  'not-approved': 'waiting or cancelled',
  'between-us': 'between your accounts',
  'by-default': 'by a rule',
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
  const text = `${movement.name || movement.description || movement.type}, ${showDay(movement.date)}`
  return parts > 1 ? `${text}, part ${part}` : text
}

/** Headings of the movements that do not have the value they are grouped by. */
const NO_VALUE_LABELS: Partial<Record<View['groupBy'], string>> = { none: 'All movements', name: 'Without a name', category: 'No category', owner: 'For nobody yet' }

/**
 * Writes the heading of a group.
 * @param group - Movements that are together.
 * @param groupBy - What they have in common.
 * @param letters - What stands for each person.
 */
export function describeGroup(group: Group, groupBy: View['groupBy'], letters: Letters): string {
  const { value, isExcluded } = group
  if (isExcluded) return 'Excluded'
  if (value === null) return NO_VALUE_LABELS[groupBy] ?? ''
  if (groupBy === 'state') return Object.entries(STATE_LABELS).find(([state]) => state === value)?.[1] ?? ''
  if (groupBy === 'holder') return `Account of ${findLetter(value, letters)}`
  return groupBy === 'owner' ? `For ${findLetter(value, letters)}` : value
}

/**
 * Finds what stands for a person, or for both.
 * @param value - One of the values of "For".
 * @param letters - What stands for each person.
 */
function findLetter(value: string, letters: Letters): string {
  const owner = OWNERS.find((candidate) => candidate === value)
  return owner ? letters[owner] : value
}

/**
 * Says what a text looks for, such as `contains “rent” anywhere`.
 * @param recognition - Text with its kind.
 */
export function describeRecognition(recognition: Recognition): string {
  const { match, in: place, text } = recognition
  const where = { name: '', type: ' in the type', anywhere: ' anywhere' }[place ?? 'name']
  return `${match === 'exact' ? 'is' : 'contains'} “${text}”${where}`
}

/**
 * Says what a rule does with its movements.
 * @param rule - Default of a name.
 * @param letters - What stands for each person.
 */
export function describeDefault(rule: Default, letters: Letters): string {
  const { category, owner, exclude } = rule
  if (exclude) return 'Excluded'
  return [category ?? 'Ask the category', owner ? `for ${letters[owner]}` : 'ask who it is for'].join(', ')
}

/**
 * Says that two names are one, and if the default of the one that stays excludes the movements of the other.
 * @param session - Session before the change.
 * @param from - Name that goes away.
 * @param name - Name that stays.
 */
export function describeJoin(session: Session, from: string, name: string): string {
  const isExcluding = findEntry(session.names, name)?.exclude && !findEntry(session.names, from)?.exclude
  return `${from} joined to ${name}.${isExcluding ? ' Its movements are now excluded.' : ''}`
}
