import type { Movement } from './movement.ts'
import type { Owner } from './owner.ts'
import { isSameText, normalizeText } from './text.ts'

/** A text that tells which name a movement has. It is kept already normalized. */
export type Recognition = {
  match: 'exact' | 'contains'
  /** Where to look for it: in the name when it is missing, in the type given by the bank, or in all the texts of the movement. */
  in?: 'type' | 'anywhere'
  text: string
}

/** The texts of a movement in the bank file. */
export type FileTexts = Pick<Movement, 'name' | 'type' | 'note' | 'description'>

/** What fills the movements of a name. `null` means that the user is asked every time. */
export type Default = { category: string | null; owner: Owner | null; exclude: boolean }

/** A name of the sheet, with its default and the texts of the bank files it is recognized by. */
export type NameRule = Default & { name: string; recognizedBy: readonly Recognition[] }

/** A name in use, with what is saved about it for the next times. After two names are joined it can have two saved rules, until it is saved again. */
export type NameEntry = NameRule & { saved: readonly NameRule[] }

/** Whether a name is saved for the next times, and is still the same. */
export type SavedState = 'none' | 'same' | 'changed'

const LETTER_OR_DIGIT = /[\p{L}\p{M}\p{N}]/u

/**
 * Tells whether a movement has the text to recognize. In all its texts a part can also start inside a word, because it can be a piece of a long code.
 * @param texts - Texts of the file, already normalized.
 * @param recognition - Text to look for, whole or as a part.
 */
export function isRecognized(texts: FileTexts, recognition: Recognition): boolean {
  const { match, in: place = 'name', text } = recognition
  const contents = place === 'anywhere' ? [texts.name, texts.type, texts.note, texts.description] : [texts[place]]
  if (text === '') return false
  return contents.some((content) => {
    if (match === 'exact') return content === text
    return place === 'anywhere' ? content.includes(text) : containsFromWordStart(content, text)
  })
}

/**
 * Prepares the texts of a movement to be compared.
 * @param texts - Movement of a file.
 */
export function normalizeTexts(texts: FileTexts): FileTexts {
  const { name, type, note, description } = texts
  return { name: normalizeText(name), type: normalizeText(type), note: normalizeText(note), description: normalizeText(description) }
}

/**
 * Looks for a text that starts where a word starts: `emp` is in `emporium`, not in `tempo studio`.
 * @param content - Text of the file, already normalized.
 * @param text - Text to look for, already normalized and not empty.
 */
function containsFromWordStart(content: string, text: string): boolean {
  // A text such as `*77` starts with a sign, that is never in the middle of a word
  const startsWithSign = !LETTER_OR_DIGIT.test(text.charAt(0))
  for (let at = content.indexOf(text); at !== -1; at = content.indexOf(text, at + 1)) {
    if (startsWithSign || at === 0 || !LETTER_OR_DIGIT.test(content.charAt(at - 1))) return true
  }
  return false
}

/**
 * Prepares the search of the name of a movement. The rules for the type come first, then the ones for all the texts: they are there to tell apart what the name alone cannot. Then come the whole name, the whole name as it is proposed for the sheet, and the longest part. With the same length the first in alphabetical order wins, so the result never depends on the order of the names.
 * @param names - Names in use.
 * @param suggestName - Proposes a name from the text of the file.
 */
export function createNameFinder(names: readonly NameEntry[], suggestName: (text: string) => string): (movement: FileTexts) => NameEntry | null {
  const texts = names.flatMap((entry) => entry.recognizedBy.map((recognition) => ({ entry, recognition })))
  const whole = new Map(texts.filter(({ recognition }) => isWholeName(recognition)).map(({ entry, recognition }) => [recognition.text, entry]))
  const others = Map.groupBy(
    texts.filter(({ recognition }) => !isWholeName(recognition)).toSorted((first, second) => compareRecognitions(first.recognition, second.recognition)),
    ({ recognition }) => recognition.in ?? 'name',
  )
  return (movement) => {
    const wanted = normalizeTexts(movement)
    /** Finds the first rule for a place that recognizes the movement. */
    const find = (place: 'type' | 'anywhere' | 'name') => others.get(place)?.find(({ recognition }) => isRecognized(wanted, recognition))?.entry
    return find('type') ?? find('anywhere') ?? whole.get(wanted.name) ?? whole.get(normalizeText(suggestName(movement.name))) ?? find('name') ?? null
  }
}

/**
 * Tells whether a text is a whole name.
 * @param recognition - Any text with its kind.
 */
function isWholeName(recognition: Recognition): boolean {
  return recognition.match === 'exact' && recognition.in === undefined
}

/**
 * Puts first the text that wins: a whole one, then the longest.
 * @param first - Any text with its kind.
 * @param second - Any text with its kind.
 */
function compareRecognitions(first: Recognition, second: Recognition): number {
  if (first.match !== second.match) return first.match === 'exact' ? -1 : 1
  if (first.text.length !== second.text.length) return second.text.length - first.text.length
  return first.text < second.text ? -1 : 1
}

/**
 * Finds a name, whatever its capitals.
 * @param names - Names in use.
 * @param name - Name to find.
 */
export function findEntry(names: readonly NameEntry[], name: string): NameEntry | null {
  return names.find((entry) => isSameText(entry.name, name)) ?? null
}

/**
 * Compares a name with what is saved about it.
 * @param entry - Name in use, or `null` if nothing is known about it.
 */
export function findSavedState(entry: NameEntry | null): SavedState {
  if (!entry || entry.saved.length === 0) return 'none'
  const [saved] = entry.saved
  return saved && entry.saved.length === 1 && isSameRule(saved, entry) ? 'same' : 'changed'
}

/**
 * Lists the rules saved for the next times, in alphabetical order.
 * @param names - Names in use.
 */
export function listSavedRules(names: readonly NameEntry[]): NameRule[] {
  return names.flatMap(({ saved }) => saved).toSorted((first, second) => (normalizeText(first.name) < normalizeText(second.name) ? -1 : 1))
}

/**
 * Tells whether two lists have the same rules, in any order.
 * @param first - Rules with different names.
 * @param second - Rules to compare them with.
 */
export function areSameRules(first: readonly NameRule[], second: readonly NameRule[]): boolean {
  return first.length === second.length && first.every((rule) => second.some((other) => isSameRule(rule, other)))
}

/**
 * Finds the names that are different in two lists: changed, added or removed. They are normalized.
 * @param first - Rules with different names.
 * @param second - Rules to compare them with.
 */
export function findDifferences(first: readonly NameRule[], second: readonly NameRule[]): Set<string> {
  /** Lists the names with a rule that the other list does not have. */
  const findOwn = (rules: readonly NameRule[], others: readonly NameRule[]) => rules.filter((rule) => !others.some((other) => isSameRule(rule, other))).map(({ name }) => normalizeText(name))
  return new Set([...findOwn(first, second), ...findOwn(second, first)])
}

/**
 * Compares the values of two rules, and not their order or how they are written in a file.
 * @param first - Any rule.
 * @param second - Any rule.
 */
function isSameRule(first: NameRule, second: NameRule): boolean {
  return (
    first.name === second.name &&
    first.category === second.category &&
    first.owner === second.owner &&
    first.exclude === second.exclude &&
    first.recognizedBy.length === second.recognizedBy.length &&
    first.recognizedBy.every((recognition) => second.recognizedBy.some((other) => isSameRecognition(recognition, other)))
  )
}

/**
 * Compares two texts to recognize.
 * @param first - Any text with its kind.
 * @param second - Any text with its kind.
 */
export function isSameRecognition(first: Recognition, second: Recognition): boolean {
  return first.match === second.match && first.in === second.in && first.text === second.text
}

/**
 * Joins lists of texts to recognize, each one once.
 * @param lists - Texts with their kind.
 */
export function joinRecognitions(...lists: (readonly Recognition[])[]): Recognition[] {
  const all = lists.flat()
  return all.filter((recognition, index) => all.findIndex((other) => isSameRecognition(recognition, other)) === index)
}

/**
 * Leaves out some texts from a rule or from a name in use.
 * @param rule - Rule to change.
 * @param texts - Texts that now belong to another name.
 */
export function withoutTexts<Rule extends NameRule>(rule: Rule, texts: readonly Recognition[]): Rule {
  return { ...rule, recognizedBy: rule.recognizedBy.filter((recognition) => !texts.some((text) => isSameRecognition(recognition, text))) }
}

/**
 * Takes from a name in use only what goes in the file.
 * @param entry - Name in use.
 */
export function toRule(entry: NameEntry): NameRule {
  const { name, category, owner, exclude, recognizedBy } = entry
  return { name, category, owner, exclude, recognizedBy }
}
