import type { SourceFile } from './movement.ts'

/** Days to show and to copy, both included. `null` means as far as the files go. */
export type Period = { from: Temporal.PlainDate | null; to: Temporal.PlainDate | null }

export const WHOLE_PERIOD: Period = { from: null, to: null }

/**
 * Tells whether a day is in the period.
 * @param date - Day of a movement.
 * @param period - Chosen days.
 */
export function isInPeriod(date: Temporal.PlainDate, period: Period): boolean {
  const { from, to } = period
  return (from === null || Temporal.PlainDate.compare(date, from) >= 0) && (to === null || Temporal.PlainDate.compare(date, to) <= 0)
}

/**
 * Finds the days that some files cover, from the first movement to the last. Without movements both are `null`.
 * @param files - Any files.
 */
export function findCoverage(files: readonly Pick<SourceFile, 'movements'>[]): Period {
  const days = files.flatMap(({ movements }) => movements.map(({ date }) => date)).toSorted((first, second) => Temporal.PlainDate.compare(first, second))
  return { from: days[0] ?? null, to: days.at(-1) ?? null }
}

/**
 * Puts the days of the files where no day is chosen.
 * @param period - Chosen days.
 * @param coverage - Days of the files.
 */
export function fillPeriod(period: Period, coverage: Period): Period {
  return { from: period.from ?? coverage.from, to: period.to ?? coverage.to }
}

/**
 * Tells whether the first day is not after the last one.
 * @param period - Any days.
 */
export function isInOrder(period: Period): boolean {
  const { from, to } = period
  return from === null || to === null || Temporal.PlainDate.compare(from, to) <= 0
}
