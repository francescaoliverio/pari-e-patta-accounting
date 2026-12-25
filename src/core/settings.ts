import { FileError } from './file-error.ts'
import { readList, readObject, readText } from './json.ts'
import type { Person } from './movement.ts'
import { normalizeText } from './text.ts'

/** What depends on the two people, and so cannot be in the code. */
export type Settings = {
  /** Names of each person as the banks write them, to recognize the transfers between their accounts. */
  people: Record<Person, string[]>
  /** Movements with one of these texts are excluded. */
  excludedTexts: string[]
  /** Categories that go in the income tab: always, or only when money comes in. */
  incomeCategories: { always: string[]; onlyPositive: string[] }
  /** Categories of the menus, in the order the user wants. */
  categories: string[]
}

/**
 * Checks the settings loaded from a file.
 * @param value - Content of the JSON file.
 */
export function readSettings(value: unknown): Settings {
  const settings = readObject(value, 'The settings file')
  const people = readObject(settings['people'], 'people')
  const income = readObject(settings['incomeCategories'], 'incomeCategories')
  const always = readList(income['always'], 'incomeCategories.always', readText)
  const onlyPositive = readList(income['onlyPositive'], 'incomeCategories.onlyPositive', readText)
  const repeated = new Set(always.map(normalizeText)).intersection(new Set(onlyPositive.map(normalizeText)))
  if (repeated.size > 0) throw new FileError(`incomeCategories has the same category in both lists: ${[...repeated].join(', ')}`)
  return {
    people: { F: readNames(people['F'], 'people.F'), M: readNames(people['M'], 'people.M') },
    excludedTexts: readList(settings['excludedTexts'], 'excludedTexts', readText),
    incomeCategories: { always, onlyPositive },
    // The files made before the menus do not have it
    categories: readCategories(settings['categories'] ?? []),
  }
}

/**
 * Reads the names of a person. Without any, the transfers between the two would be counted as expenses.
 * @param value - List of names.
 * @param path - Where the list is in the file, for the error.
 */
function readNames(value: unknown, path: string): string[] {
  const names = readList(value, path, readText)
  if (names.length === 0) throw new FileError(`${path} should have at least one name`)
  return names
}

/**
 * Reads the categories of the menus. A repeated one would be twice in the menu.
 * @param value - List of categories.
 */
function readCategories(value: unknown): string[] {
  return [...new Set(readList(value, 'categories', readText))]
}
