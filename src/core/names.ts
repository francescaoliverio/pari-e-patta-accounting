import type { Owner } from './owner.ts'
import { isSameText, normalizeText } from './text.ts'

/** A text that tells which name a movement has. It is kept already normalized. */
export type Recognition = { match: 'exact' | 'contains'; text: string }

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
 * Tells whether a text of a bank file is the one to recognize.
 * @param content - Text of the file, already normalized.
 * @param recognition - Text to look for, whole or as a part.
 */
export function isRecognized(content: string, recognition: Recognition): boolean {
  const { match, text } = recognition
  return match === 'exact' ? content === text : containsFromWordStart(content, text)
}

/**
 * Looks for a text that starts where a word starts: `emp` is in `emporium`, not in `tempo studio`. An empty text is never found.
 * @param content - Text of the file, already normalized.
 * @param text - Text to look for, already normalized.
 */
function containsFromWordStart(content: string, text: string): boolean {
  if (text === '') return false
  // A text such as `*77` starts with a sign, that is never in the middle of a word
  const startsWithSign = !LETTER_OR_DIGIT.test(text.charAt(0))
  for (let at = content.indexOf(text); at !== -1; at = content.indexOf(text, at + 1)) {
    if (startsWithSign || at === 0 || !LETTER_OR_DIGIT.test(content.charAt(at - 1))) return true
  }
  return false
}

/**
 * Prepares the search of the name for the texts of the bank files. The whole text wins, then the longest part. With the same length the first in alphabetical order wins, so the result never depends on the order of the names.
 * @param names - Names in use.
 */
export function createNameFinder(names: readonly NameEntry[]): (content: string) => NameEntry | null {
  const texts = names.flatMap((entry) => entry.recognizedBy.map((recognition) => ({ entry, recognition })))
  const whole = new Map(texts.filter(({ recognition }) => recognition.match === 'exact').map(({ entry, recognition }) => [recognition.text, entry]))
  const parts = texts
    .filter(({ recognition }) => recognition.match === 'contains')
    .toSorted(({ recognition: first }, { recognition: second }) => second.text.length - first.text.length || (first.text < second.text ? -1 : 1))
  return (content) => {
    const wanted = normalizeText(content)
    return whole.get(wanted) ?? parts.find(({ recognition }) => isRecognized(wanted, recognition))?.entry ?? null
  }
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
  return first.match === second.match && first.text === second.text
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
