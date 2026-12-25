import { OWNERS, type Letters } from './owner.ts'
import type { Answers } from './row.ts'
import { isSameText } from './text.ts'

/**
 * Understands what a pasted text is: a category of the menus or a value of "For". Returns `null` if it is neither.
 * @param text - Text from the clipboard.
 * @param categories - Categories of the menus.
 * @param letters - What stands for each value of "For".
 */
export function readPasted(text: string, categories: readonly string[], letters: Letters): Partial<Pick<Answers, 'category' | 'owner'>> | null {
  const category = categories.find((name) => isSameText(name, text))
  if (category !== undefined) return { category }
  const owner = OWNERS.find((value) => isSameText(letters[value], text))
  return owner === undefined ? null : { owner }
}
