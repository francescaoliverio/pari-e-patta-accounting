/** Optional sign, whole part with or without dots for the thousands, optional decimals after a comma. `0.500` is refused: no thousands start with zero. */
const ITALIAN_AMOUNT = /^(?<sign>[+-]?)(?<whole>[1-9]\d{0,2}(?:\.\d{3})+|\d+)(?:,(?<decimals>\d{1,2}))?$/

/** How far from a whole cent a number can be, in cents. It covers the rounding errors of decimals, not a real half cent. */
const CENT_TOLERANCE = 0.0001

/**
 * Reads an amount written the Italian way, such as `-58,39` or `+1.035,00`. Returns cents, or `null` if the text is anything else.
 * @param text - Amount, with a comma before the decimals.
 */
export function parseAmount(text: string): number | null {
  const { sign, whole, decimals = '' } = ITALIAN_AMOUNT.exec(text.trim())?.groups ?? {}
  if (whole === undefined) return null
  const cents = Number(whole.replaceAll('.', '') + decimals.padEnd(2, '0'))
  if (!Number.isSafeInteger(cents)) return null
  // `0 - 0` is `0`, while `-0` is a different value that would be written with a minus sign
  return sign === '-' ? 0 - cents : cents
}

/**
 * Reads an amount written by the user, such as `18.99` or `18,99`. Returns cents, or `null` if the text is anything else. Three decimals are refused: they could be thousands.
 * @param text - Amount without sign.
 */
export function parseTypedAmount(text: string): number | null {
  const { whole, decimals = '' } = /^(?<whole>\d+)(?:[.,](?<decimals>\d{1,2}))?$/.exec(text.trim())?.groups ?? {}
  const cents = Number(`${whole}${decimals.padEnd(2, '0')}`)
  return Number.isSafeInteger(cents) ? cents : null
}

/**
 * Converts an amount in euros to cents. Returns `null` if it is not close to a whole cent.
 * @param euros - Amount as saved in a spreadsheet, such as `-12.34`.
 */
export function amountFromNumber(euros: number): number | null {
  const cents = Math.round(euros * 100)
  if (!Number.isSafeInteger(cents) || Math.abs(euros * 100 - cents) > CENT_TOLERANCE) return null
  // Adding zero turns `-0` into `0`
  return cents + 0
}

/**
 * Writes cents the way the sheet expects them: `1035,00`, without dots for the thousands.
 * @param cents - Whole number of cents.
 */
export function formatAmount(cents: number): string {
  const digits = String(Math.abs(cents)).padStart(3, '0')
  return `${cents < 0 ? '-' : ''}${digits.slice(0, -2)},${digits.slice(-2)}`
}
