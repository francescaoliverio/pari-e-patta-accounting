import { FileError } from './file-error.ts'
import { readList, readObject, readText } from './json.ts'
import type { Person } from './movement.ts'
import type { NameRule } from './names.ts'
import type { Letters } from './owner.ts'
import type { NameCleaning } from './suggested-name.ts'
import { normalizeText } from './text.ts'

/** One of the two people. */
type PersonSettings = {
  /** What stands for the person in the column "For" of the sheet. */
  letter: string
  /** Name to show on the page. Empty when the letter is enough. */
  name: string
  /** Names of the person as the banks write them, to recognize the transfers between the two accounts. */
  accountNames: string[]
}

/** What depends on the two people, and so cannot be in the code. */
export type Settings = {
  people: Record<Person, PersonSettings>
  /** What stands for both in the column "For" of the sheet. */
  both: string
  /** Categories of the menus, in the order the user wants. */
  categories: string[]
  /** Categories that go in the income tab: always, or only when money comes in. */
  incomeCategories: { always: string[]; onlyPositive: string[] }
  nameCleaning: NameCleaning
}

export const EMPTY_SETTINGS: Settings = {
  people: { A: { letter: 'A', name: '', accountNames: [] }, B: { letter: 'B', name: '', accountNames: [] } },
  both: '2',
  categories: [],
  incomeCategories: { always: [], onlyPositive: [] },
  nameCleaning: { keepAfter: [], remove: [] },
}

/**
 * Gives what stands for each value of "For".
 * @param settings - Settings of the user.
 */
export function listLetters(settings: Settings): Letters {
  return { A: settings.people.A.letter, B: settings.people.B.letter, both: settings.both }
}

/**
 * Tells whether the app knows how the banks call the two people. Without it, the transfers between them would be counted as expenses.
 * @param settings - Settings of the user.
 */
export function hasAccountNames(settings: Settings): boolean {
  const { people } = settings
  return people.A.accountNames.length > 0 && people.B.accountNames.length > 0
}

/**
 * Tells whether two settings are the same, or only a part of them.
 * @param first - Any settings.
 * @param second - Any settings.
 * @param take - Takes the part to compare.
 */
export function isSameSettings(first: Settings, second: Settings, take: (settings: Settings) => unknown = writeSettings): boolean {
  return JSON.stringify(take(first)) === JSON.stringify(take(second))
}

/**
 * Gives the settings the shape they have in a file.
 * @param settings - Settings of the user.
 */
export function writeSettings(settings: Settings): Record<string, unknown> {
  const { people, both, categories, incomeCategories, nameCleaning } = settings
  const { always, onlyPositive } = incomeCategories
  const { keepAfter, remove } = nameCleaning
  return {
    people: [people.A, people.B].map(({ letter, name, accountNames }) => ({ letter, name, accountNames })),
    both,
    categories,
    incomeCategories: { always, onlyPositive },
    nameCleaning: { keepAfter, remove },
  }
}

/**
 * Checks the settings of a file.
 * @param value - Part of the file with the settings.
 * @param current - Settings in use, to know who is who. `null` when the order is already the one of the app.
 */
export function readSettings(value: unknown, current: Settings | null): Settings {
  const settings = readObject(value, 'The file')
  const people = readList(settings['people'], 'people', (item, path): PersonSettings => {
    const person = readObject(item, path)
    const name = person['name'] ?? ''
    if (typeof name !== 'string') throw new FileError(`${path}.name should be a text`)
    return { letter: readText(person['letter'], `${path}.letter`), name: name.trim(), accountNames: readList(person['accountNames'], `${path}.accountNames`, readText) }
  })
  return checkSettings({ people: placePeople(people, current), both: readText(settings['both'], 'both'), ...readCategories(settings), nameCleaning: readNameCleaning(settings['nameCleaning']) })
}

/**
 * Changes a part of the settings, with the same checks of a file.
 * @param settings - Settings in use.
 * @param changes - What the user wrote.
 */
export function editSettings(settings: Settings, changes: Partial<Settings>): { settings: Settings } | { problem: string } {
  const next = { ...settings, ...changes }
  if (Object.values(listLetters(next)).some((letter) => letter.trim() === '')) return { problem: 'A letter cannot be empty.' }
  try {
    return { settings: readSettings(writeSettings(next), null) }
  } catch (error) {
    if (!(error instanceof FileError)) throw error
    return { problem: error.message }
  }
}

/**
 * Checks the settings of the files made before the people had a letter: there, the letters are the keys.
 * @param value - Content of the JSON file.
 * @param current - Settings in use, to know who is who. `null` when the order is already the one of the app.
 */
export function readOldSettings(value: unknown, current: Settings): Settings {
  const settings = readObject(value, 'The settings file')
  const people = Object.entries(readObject(settings['people'], 'people')).map(([letter, names]): PersonSettings => {
    const accountNames = readList(names, `people.${letter}`, readText)
    if (accountNames.length === 0) throw new FileError(`people.${letter} should have at least one name`)
    return { letter, name: '', accountNames }
  })
  return checkSettings({ people: placePeople(people, current), both: EMPTY_SETTINGS.both, ...readCategories(settings), nameCleaning: EMPTY_SETTINGS.nameCleaning })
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
 * Says who is who. A person that has the letter of one in use is that one, whatever the order in the file: the bank files already loaded are of that person.
 * @param people - The two people of the file.
 * @param current - Settings in use, or `null` to keep the order.
 */
function placePeople(people: readonly PersonSettings[], current: Settings | null): Settings['people'] {
  const [first, second, ...others] = people
  if (!first || !second || others.length > 0) throw new FileError('people should be two')
  const isSwapped = current !== null && (first.letter === current.people.B.letter || second.letter === current.people.A.letter)
  return isSwapped ? { A: second, B: first } : { A: first, B: second }
}

/**
 * Reads the categories, that have always been written in the same way.
 * @param settings - Part of the file with the settings.
 */
function readCategories(settings: Record<string, unknown>): Pick<Settings, 'categories' | 'incomeCategories'> {
  const income = readObject(settings['incomeCategories'], 'incomeCategories')
  return {
    // The files made before the menus do not have it. A repeated one would be twice in the menu
    categories: [...new Set(readList(settings['categories'] ?? [], 'categories', readText))],
    incomeCategories: { always: readList(income['always'], 'incomeCategories.always', readText), onlyPositive: readList(income['onlyPositive'], 'incomeCategories.onlyPositive', readText) },
  }
}

/**
 * Reads what to take off the names. A file can do without it.
 * @param value - Part of the file about it.
 */
function readNameCleaning(value: unknown): NameCleaning {
  if (value === undefined) return EMPTY_SETTINGS.nameCleaning
  const { keepAfter, remove } = readObject(value, 'nameCleaning')
  return { keepAfter: readList(keepAfter ?? [], 'nameCleaning.keepAfter', readText), remove: readList(remove ?? [], 'nameCleaning.remove', readText) }
}

/**
 * Checks that the settings can be used: two values of "For" with the same letter, or a category in both lists of the income, would have two meanings.
 * @param settings - Settings that were read or written by the user.
 */
function checkSettings(settings: Settings): Settings {
  const letters = Object.values(listLetters(settings))
  if (new Set(letters.map(normalizeText)).size < letters.length) throw new FileError(`The two people and both should have different letters: ${letters.join(', ')}`)
  const { always, onlyPositive } = settings.incomeCategories
  const repeated = new Set(always.map(normalizeText)).intersection(new Set(onlyPositive.map(normalizeText)))
  if (repeated.size > 0) throw new FileError(`The same category cannot be in both lists of the income: ${[...repeated].join(', ')}`)
  return settings
}
