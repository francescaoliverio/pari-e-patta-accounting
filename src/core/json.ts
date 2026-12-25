import { FileError } from './file-error.ts'

/**
 * Reads a JSON text. What is inside is unknown until it is checked.
 * @param text - Content of the file.
 */
export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch (cause) {
    throw new FileError(`This file is not valid JSON: ${cause instanceof Error ? cause.message : 'unknown error'}`, { cause })
  }
}

/**
 * Checks that a value is an object with named entries.
 * @param value - Value to check.
 * @param path - Where the value is in the file, for the error.
 */
export function readObject(value: unknown, path: string): Record<string, unknown> {
  if (!isObject(value)) throw new FileError(`${path} should be an object`)
  return value
}

/**
 * Checks that a value is a list, and reads its items. The error lists all the wrong items, not only the first.
 * @param value - Value to check.
 * @param path - Where the value is in the file, for the error.
 * @param readItem - Checks one item.
 */
export function readList<Item>(value: unknown, path: string, readItem: (item: unknown, itemPath: string) => Item): Item[] {
  if (!Array.isArray(value)) throw new FileError(`${path} should be a list`)
  return readAll(
    value.map((item: unknown, index) => [`${path}[${index}]`, item]),
    readItem,
  )
}

/**
 * Reads all the entries, and throws one error with every problem found, one for each line.
 * @param entries - Values with their path.
 * @param readEntry - Checks one value.
 */
export function readAll<Item>(entries: readonly (readonly [path: string, value: unknown])[], readEntry: (value: unknown, path: string) => Item): Item[] {
  const items: Item[] = []
  const problems: string[] = []
  for (const [path, value] of entries) {
    try {
      items.push(readEntry(value, path))
    } catch (error) {
      if (!(error instanceof FileError)) throw error
      problems.push(error.message)
    }
  }
  if (problems.length > 0) throw new FileError(problems.join('\n'))
  return items
}

/**
 * Checks that a value is a text with something in it, and removes the spaces around it.
 * @param value - Value to check.
 * @param path - Where the value is in the file, for the error.
 */
export function readText(value: unknown, path: string): string {
  if (typeof value !== 'string' || value.trim() === '') throw new FileError(`${path} should be a text that is not empty`)
  return value.trim()
}

/**
 * Checks that a value is one of a few texts.
 * @param value - Value to check.
 * @param path - Where the value is in the file, for the error.
 * @param choices - Accepted texts.
 */
export function readChoice<Choice extends string>(value: unknown, path: string, choices: readonly Choice[]): Choice {
  const choice = choices.find((accepted) => accepted === value)
  if (choice === undefined) throw new FileError(`${path} should be one of ${choices.map((accepted) => `"${accepted}"`).join(', ')}`)
  return choice
}

/**
 * Reads a value that can be `null`. An empty text means the same.
 * @param value - Value to check.
 * @param path - Where the value is in the file, for the error.
 * @param read - Checks the value when there is one.
 */
export function readOptional<Value>(value: unknown, path: string, read: (value: unknown, path: string) => Value): Value | null {
  if (value === undefined) throw new FileError(`${path} is missing: write null to be asked every time`)
  return value === null || value === '' ? null : read(value, path)
}

/**
 * Checks that a value is `true` or `false`.
 * @param value - Value to check.
 * @param path - Where the value is in the file, for the error.
 */
export function readBoolean(value: unknown, path: string): boolean {
  if (typeof value !== 'boolean') throw new FileError(`${path} should be true or false`)
  return value
}

/**
 * Tells whether a value is an object and not a list or `null`.
 * @param value - Any value.
 */
function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
