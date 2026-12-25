import type { Session } from './session.ts'

/**
 * Lists the categories for the menus: the ones of the settings in their order, then the others in use in alphabetical order.
 * @param session - Current session.
 */
export function listCategories(session: Session): string[] {
  const { settings, names, edits } = session
  const { categories: listed, incomeCategories } = settings
  const income = [...incomeCategories.always, ...incomeCategories.onlyPositive]
  const used = [...names, ...Object.values(edits)].map(({ category }) => category ?? '')
  return [...listed, ...findOthers([...income, ...used], listed)]
}

/**
 * Lists the categories of the income and of the names that are not among all the ones of the settings: they can be forgotten, old or misspelled. Without any category in the settings there is nothing to compare.
 * @param session - Current session.
 */
export function findUnlistedCategories(session: Session): string[] {
  const { categories: listed, incomeCategories } = session.settings
  const income = [...incomeCategories.always, ...incomeCategories.onlyPositive]
  if (listed.length === 0 && income.length === 0) return []
  return findOthers([...income, ...session.names.map(({ category }) => category ?? '')], listed)
}

/**
 * Takes the categories that are not in a list, once each and in alphabetical order. The capitals matter, because they matter in the sheet.
 * @param categories - Categories to check. Empty ones are skipped.
 * @param listed - Known categories.
 */
function findOthers(categories: readonly string[], listed: readonly string[]): string[] {
  const others = new Set(categories).difference(new Set([...listed, '']))
  return [...others].toSorted((first, second) => first.localeCompare(second, 'it'))
}
