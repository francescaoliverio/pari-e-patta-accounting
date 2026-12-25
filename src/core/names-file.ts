import { FileError } from './file-error.ts'
import { readAll, readBoolean, readChoice, readList, readObject, readOptional, readText } from './json.ts'
import { joinRecognitions, type NameRule, type Recognition } from './names.ts'
import type { Letters, Owner } from './owner.ts'
import { normalizeText } from './text.ts'

/** Names read from a file, and what the user should know about them. */
export type NamesFile = {
  rules: NameRule[]
  /** Names or texts that were there more than once with different answers. The user is asked about those answers. */
  conflicts: string[]
}

/** Checks a value of "For", that is written in more than one way. */
export type OwnerReader = (value: unknown, path: string) => Owner

/** The old program kept this at the end of some names. */
const CONTACTLESS_ENDING = /(?:^| )- transazione c-less$/

/**
 * Gives the rules the shape they have in a file.
 * @param rules - Saved rules.
 * @param letters - What stands for each value of "For".
 */
export function writeNames(rules: readonly NameRule[], letters: Letters): unknown[] {
  return rules.map((rule) => ({ ...rule, owner: rule.owner && letters[rule.owner] }))
}

/**
 * Checks a list of names.
 * @param value - List of a file.
 * @param path - Where it is in the file, for the error.
 * @param readOwner - Checks a value of "For".
 */
export function readNames(value: unknown, path: string, readOwner: OwnerReader): NamesFile {
  const file = joinSameNames(readList(value, path, (item, itemPath) => readRule(item, itemPath, readOwner)))
  const texts = file.rules.flatMap(({ recognizedBy }) => recognizedBy.map(({ match, in: place = 'name', text }) => `${match} “${text}” in ${place}`))
  const repeated = new Set(texts.filter((text, index) => texts.indexOf(text) !== index))
  if (repeated.size > 0) throw new FileError(`The same text cannot be of two names: ${[...repeated].join(', ')}`)
  return file
}

/**
 * Checks one name in the current format.
 * @param value - Item of the list.
 * @param path - Where it is in the file, for the error.
 * @param readOwner - Checks a value of "For".
 */
export function readRule(value: unknown, path: string, readOwner: OwnerReader): NameRule {
  const rule = readObject(value, path)
  return {
    name: readText(rule['name'], `${path}.name`),
    category: readOptional(rule['category'], `${path}.category`, readText),
    owner: readOptional(rule['owner'], `${path}.owner`, readOwner),
    exclude: readBoolean(rule['exclude'], `${path}.exclude`),
    recognizedBy: joinRecognitions(readList(rule['recognizedBy'], `${path}.recognizedBy`, readRecognition)),
  }
}

/**
 * Checks a text to recognize.
 * @param value - Item of the list.
 * @param path - Where it is in the file, for the error.
 */
function readRecognition(value: unknown, path: string): Recognition {
  const recognition = readObject(value, path)
  const place = readChoice(recognition['in'] ?? 'name', `${path}.in`, ['name', 'type', 'anywhere'])
  return {
    match: readChoice(recognition['match'], `${path}.match`, ['exact', 'contains']),
    ...(place !== 'name' && { in: place }),
    text: normalizeText(readText(recognition['text'], `${path}.text`)),
  }
}

/**
 * Converts the rules of the old program, an object with the texts of the bank as keys. Keys that start with `_` are comments.
 * @param content - Whole content of the file.
 * @param readOwner - Checks a value of "For".
 */
export function readOldNames(content: Record<string, unknown>, readOwner: OwnerReader): NamesFile {
  const entries = Object.entries(content).filter(([key]) => !key.startsWith('_'))
  // An entry with no answers meant "ask me everything", as if it was not there
  const rules = readAll(entries, (value, key) => readOldRule(value, key, readOwner)).filter(({ name, category, owner }) => name !== '' || category !== null || owner !== null)
  const disputed: string[] = []
  const named = [...Map.groupBy(rules, ({ recognizedBy }) => recognizedBy[0]?.text ?? '')].flatMap(([text, sameText]) => {
    const names = sameText.map(({ name }) => name).filter(Boolean)
    // The same text with two names: neither is surely right, so the text is of nobody
    const isDisputed = new Set(names.map(normalizeText)).size > 1
    if (isDisputed) disputed.push(text)
    return sameText.map((rule) => ({ ...rule, name: rule.name || (names[0] ?? text), recognizedBy: isDisputed ? [] : rule.recognizedBy }))
  })
  const { rules: joined, conflicts } = joinSameNames(named)
  return { rules: joined, conflicts: [...disputed, ...conflicts] }
}

/**
 * Converts one entry of the old program. The name is empty when the file does not say it.
 * @param value - Answers of the entry.
 * @param key - Text of the bank the entry is for.
 * @param readOwner - Checks a value of "For".
 */
function readOldRule(value: unknown, key: string, readOwner: OwnerReader): NameRule {
  const path = `"${key}"`
  const rule = readObject(value, path)
  const text = normalizeText(key).replace(CONTACTLESS_ENDING, '')
  if (text === '') throw new FileError(`${path} has no text to look for`)
  return {
    name: readOptional(rule['nome_contabile'], `${path}.nome_contabile`, readText) ?? '',
    category: readOptional(rule['causale'], `${path}.causale`, readText),
    owner: readOptional(rule['di'], `${path}.di`, readOwner),
    exclude: false,
    recognizedBy: [{ match: 'exact', text }],
  }
}

/**
 * Makes one name with more texts of the rules with the same name. Where they disagree the user is asked, because neither is surely right.
 * @param rules - Rules in the order of the file.
 */
function joinSameNames(rules: readonly NameRule[]): NamesFile {
  const conflicts: string[] = []
  const joined = [...Map.groupBy(rules, ({ name }) => normalizeText(name)).values()].map((sameName) =>
    sameName.reduce((first, second) => {
      const [category, owner] = [first.category === second.category, first.owner === second.owner]
      if (!(category && owner && first.exclude === second.exclude) && !conflicts.includes(first.name)) conflicts.push(first.name)
      return {
        name: first.name,
        category: category ? first.category : null,
        owner: owner ? first.owner : null,
        exclude: first.exclude && second.exclude,
        recognizedBy: joinRecognitions(first.recognizedBy, second.recognizedBy),
      }
    }),
  )
  return { rules: joined, conflicts }
}
