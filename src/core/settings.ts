import { FileError } from './file-error.ts'
import { readList, readObject, readText } from './json.ts'
import type { Person } from './movement.ts'
import type { NameRule } from './names.ts'
import { normalizeText } from './text.ts'

/** What depends on the two people, and so cannot be in the code. */
export type Settings = {
  /** Names of each person as the banks write them, to recognize the transfers between their accounts. */
  people: Record<Person, string[]>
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
    incomeCategories: { always, onlyPositive },
    // The files made before the menus do not have it
    categories: readCategories(settings['categories'] ?? []),
  }
}

/**
 * Makes rules of the texts to exclude, that before were in the settings. Their names are unlike any other, so a rule of the user with the same name cannot take their place.
 * @param value - Content of the JSON file.
 */
export function readOldExclusions(value: unknown): NameRule[] {
  const texts = readList(readObject(value, 'The settings file')['excludedTexts'] ?? [], 'excludedTexts', readText)
  return [...new Set(texts.map(normalizeText))].map((text) => ({
    name: `Excluded, ${text}`,
    category: null,
    owner: null,
    exclude: true,
    recognizedBy: [{ match: 'contains', in: 'anywhere', text }],
  }))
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
