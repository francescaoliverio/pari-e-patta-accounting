import { FileError } from './file-error.ts'
import { readAll, readChoice, readList, readObject, readText } from './json.ts'
import type { Person } from './movement.ts'
import { normalizeText } from './text.ts'

/** Whose expense it is, with the values of the column "For" in the sheet. `2` means both. */
export type Owner = Person | '2'

export const OWNERS: readonly Owner[] = ['F', 'M', '2']

/** What to write for the movements of a shop or a person. `null` means that the user is asked every time. */
export type Rule = {
  match: 'exact' | 'contains'
  /** Name to look for, already normalized. */
  text: string
  name: string | null
  category: string | null
  owner: Owner | null
}

/** Rules read from a file, and the entries of an old file that turned out to be about the same name. */
export type RuleSet = { rules: Rule[]; collisions: string[] }

/** The old program kept this at the end of some names. */
const CONTACTLESS_ENDING = /(?:^| )- transazione c-less$/

/**
 * Checks the rules loaded from a file, in the current format or in the one of the old program.
 * @param value - Content of the JSON file.
 */
export function readRules(value: unknown): RuleSet {
  const content = readObject(value, 'The rules file')
  const keys = Object.keys(content).filter((key) => !key.startsWith('_'))
  if (keys.length === 0) throw new FileError('The rules file is empty')
  if (!('rules' in content)) return readOldRules(content)
  const others = keys.filter((key) => key !== 'rules')
  if (others.length > 0) throw new FileError(`Next to rules there should be nothing else, but there is ${others.map((key) => `"${key}"`).join(', ')}`)
  return { rules: readList(content['rules'], 'rules', readRule), collisions: [] }
}

/**
 * Finds the first rule for a name, or `null` if there is none.
 * @param name - Shop or person, as the file writes it.
 * @param rules - Rules in order of importance.
 */
export function findRule(name: string, rules: readonly Rule[]): Rule | null {
  const wanted = normalizeText(name)
  return rules.find(({ match, text }) => (match === 'exact' ? wanted === text : wanted.includes(text))) ?? null
}

/**
 * Checks a rule in the current format.
 * @param value - Item of the list.
 * @param path - Where the rule is in the file, for the error.
 */
export function readRule(value: unknown, path: string): Rule {
  const rule = readObject(value, path)
  return {
    match: readChoice(rule['match'], `${path}.match`, ['exact', 'contains']),
    text: normalizeText(readText(rule['text'], `${path}.text`)),
    name: readOptional(rule['name'], `${path}.name`, readText),
    category: readOptional(rule['category'], `${path}.category`, readText),
    owner: readOptional(rule['owner'], `${path}.owner`, readOwner),
  }
}

/**
 * Converts the rules of the old program, an object with the names as keys. Keys that start with `_` are comments.
 * @param content - Whole content of the file.
 */
function readOldRules(content: Record<string, unknown>): RuleSet {
  const entries = Object.entries(content).filter(([key]) => !key.startsWith('_'))
  const rules = readAll(entries, readOldRule)
  const collisions: string[] = []
  const merged = [...Map.groupBy(rules, ({ text }) => text).values()].flatMap((sameName) => {
    const [first] = sameName
    if (first && sameName.length > 1) collisions.push(first.text)
    return first ? [sameName.reduce(mergeRules)] : []
  })
  return { rules: merged, collisions }
}

/**
 * Converts one rule of the old program.
 * @param value - Answers of the rule.
 * @param key - Name the rule is for.
 */
function readOldRule(value: unknown, key: string): Rule {
  const path = `"${key}"`
  const rule = readObject(value, path)
  const text = normalizeText(key).replace(CONTACTLESS_ENDING, '')
  if (text === '') throw new FileError(`${path} has no name to look for`)
  return {
    match: 'exact',
    text,
    name: readOptional(rule['nome_contabile'], `${path}.nome_contabile`, readText),
    category: readOptional(rule['causale'], `${path}.causale`, readText),
    owner: readOptional(rule['di'], `${path}.di`, readOwner),
  }
}

/**
 * Joins two old rules for the same name. Where they disagree the user is asked, because neither is surely right.
 * @param first - Rule that comes first in the file.
 * @param second - Rule for the same name.
 */
function mergeRules(first: Rule, second: Rule): Rule {
  return {
    ...first,
    name: first.name === second.name ? first.name : null,
    category: first.category === second.category ? first.category : null,
    owner: first.owner === second.owner ? first.owner : null,
  }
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
 * Checks a value of the column "For".
 * @param value - Value to check.
 * @param path - Where the value is in the file, for the error.
 */
export function readOwner(value: unknown, path: string): Owner {
  return readChoice(value, path, OWNERS)
}
