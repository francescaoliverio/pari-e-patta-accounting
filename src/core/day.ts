const ITALIAN_DAY = /^(?<day>\d{2})\/(?<month>\d{2})\/(?<year>\d{4})$/

/** Excel counts days from 1900, and this is the number it gives to 1970-01-01. */
const SERIAL_OF_1970 = 25_569

/** Below this number Excel counts a 29 February 1900 that never existed. The last one is 9999-12-31. */
const SERIAL_LIMITS = { min: 61, max: 2_958_465 }

/**
 * Reads a day such as `31/12/2025`. Returns `null` for other formats and for days that do not exist.
 * @param text - Day, month and year.
 */
export function parseDay(text: string): Temporal.PlainDate | null {
  const { day, month, year } = ITALIAN_DAY.exec(text.trim())?.groups ?? {}
  try {
    // By default `31/02` would become the last day of February
    return Temporal.PlainDate.from({ day: Number(day), month: Number(month), year: Number(year) }, { overflow: 'reject' })
  } catch (error) {
    if (error instanceof RangeError) return null
    throw error
  }
}

/**
 * Converts a spreadsheet date to a day. The decimals are the time, which is left out.
 * @param serial - Days counted the way Excel does.
 */
export function dayFromSerial(serial: number): Temporal.PlainDate | null {
  const days = Math.floor(serial)
  if (!(days >= SERIAL_LIMITS.min && days <= SERIAL_LIMITS.max)) return null
  return new Temporal.PlainDate(1970, 1, 1).add({ days: days - SERIAL_OF_1970 })
}

/**
 * Writes a day the way the sheet expects it, such as `31/12/2025`.
 * @param date - Day to write.
 */
export function formatDay(date: Temporal.PlainDate): string {
  const [year, month, day] = date.toString().split('-')
  return `${day}/${month}/${year}`
}
