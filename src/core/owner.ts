import { readChoice } from './json.ts'
import type { Person } from './movement.ts'

/** Whose expense it is, with the values of the column "For" in the sheet. `2` means both. */
export type Owner = Person | '2'

export const OWNERS: readonly Owner[] = ['F', 'M', '2']

/**
 * Checks a value of the column "For".
 * @param value - Value to check.
 * @param path - Where the value is in the file, for the error.
 */
export function readOwner(value: unknown, path: string): Owner {
  return readChoice(value, path, OWNERS)
}
