import { FileError } from './file-error.ts'
import { readText } from './json.ts'
import type { Person } from './movement.ts'

/** Whose expense it is. How it is written in the column "For" of the sheet is in the settings. */
export type Owner = Person | 'both'

export const PEOPLE: readonly Person[] = ['A', 'B']

export const OWNERS: readonly Owner[] = [...PEOPLE, 'both']

/** What stands for each value of "For" in the sheet and in the files. */
export type Letters = Readonly<Record<Owner, string>>

/**
 * Prepares the reading of the values of "For".
 * @param letters - What stands for each value in the file.
 */
export function createOwnerReader(letters: Letters): (value: unknown, path: string) => Owner {
  return (value, path) => {
    const text = readText(value, path)
    const owner = OWNERS.find((candidate) => letters[candidate] === text)
    if (owner === undefined) throw new FileError(`${path} is “${text}”, but the people of the settings are ${OWNERS.map((candidate) => `“${letters[candidate]}”`).join(', ')}`)
    return owner
  }
}
