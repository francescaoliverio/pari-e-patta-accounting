/** What to take off the texts of the bank files to propose a name for the sheet. */
export type NameCleaning = {
  /** Texts before the name, such as the one of a card reader: only what comes after them stays. */
  keepAfter: string[]
  /** Texts around or after the name, such as the kind of company. */
  remove: string[]
}

const LETTER_OR_DIGIT = /[\p{L}\p{M}\p{N}]/u

/**
 * Prepares the choice of a name for the sheet from the text of a bank file, for the movements that no rule recognizes.
 * @param cleaning - What to take off.
 */
export function createNameCleaner(cleaning: NameCleaning): (text: string) => string {
  const before = cleaning.keepAfter.map(toLoosePattern)
  const extra = cleaning.remove.filter((text) => LETTER_OR_DIGIT.test(text)).map(toDottedPattern)
  const keepAfter = before.length > 0 ? new RegExp(String.raw`^.*(?:${before.join('|')})\s*`, 'iu') : null
  // After a `&` it is a word of the name, like in `Hotel & Spa`
  const remove = extra.length > 0 ? new RegExp(String.raw`[\s,-]+(?<!&\s*)(?:${extra.join('|')})(?![\p{L}\p{M}\p{N}])`, 'giu') : null
  return (text) => {
    const shorter = keepAfter ? text.replace(keepAfter, '') : text
    // Without anything left, the text of the file is better than no name
    const name = (remove ? shorter.replaceAll(remove, '') : shorter).trim() || text
    return name === name.toUpperCase() ? capitalizeWords(name) : name
  }
}

/**
 * Makes a pattern that finds a text whatever the spaces around its signs: `SumUp *` is also in `SUMUP*`. A word is never found inside a longer one.
 * @param text - Text written by the user.
 */
function toLoosePattern(text: string): string {
  const words = text.match(/[\p{L}\p{M}\p{N}]+|[^\p{L}\p{M}\p{N}\s]/gu) ?? []
  const pattern = words.map((word) => RegExp.escape(word)).join(String.raw`\s*`)
  return LETTER_OR_DIGIT.test(words[0] ?? '') ? String.raw`(?<![\p{L}\p{M}\p{N}])${pattern}` : pattern
}

/**
 * Makes a pattern that finds a text also with a dot or a space after each letter: `srl` is also in `S.r.l.` and `S R L`. The dots of the user are always needed, except the last: `S.A.` is not in `SA`.
 * @param text - Text written by the user, with at least a letter.
 */
function toDottedPattern(text: string): string {
  const characters = Array.from(text.trim().replaceAll(/\s+/g, ' '))
  const hasDots = characters.includes('.')
  const last = characters.at(-1) === '.' ? characters.length - 1 : characters.length
  const pattern = characters.slice(0, last).map((character, index) => {
    if (character === ' ') return String.raw`\s*`
    if (character === '.') return String.raw`\.\s?`
    const isInside = index < last - 1 && LETTER_OR_DIGIT.test(character)
    return RegExp.escape(character) + (isInside && !hasDots ? String.raw`\.?\s?` : '')
  })
  return `${pattern.join('')}${String.raw`\.?`}`
}

/**
 * Writes each word with only its first letter as a capital. The `s` of `Alice's` is not a word.
 * @param text - Text in capitals.
 */
function capitalizeWords(text: string): string {
  return text.toLowerCase().replaceAll(/(?<![\p{L}\p{M}\p{N}])(?<!\p{L}['’](?=\p{L}(?!\p{L})))\p{L}/gu, (letter) => letter.toUpperCase())
}
