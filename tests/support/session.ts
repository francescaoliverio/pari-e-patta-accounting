import type { Movement, SourceFile } from '../../src/core/movement.ts'
import type { NameRule } from '../../src/core/names.ts'
import type { Row } from '../../src/core/row.ts'
import { listSessionRows } from '../../src/core/session-rows.ts'
import { EMPTY_HISTORY, sessionReducer, type SessionAction, type SessionHistory } from '../../src/core/session.ts'

/**
 * Applies actions one after the other.
 * @param history - Where to start from.
 * @param actions - What the user does.
 */
export function run(history: SessionHistory, ...actions: SessionAction[]): SessionHistory {
  return actions.reduce(sessionReducer, history)
}

/**
 * Imports files and loads rules.
 * @param files - Files to import, in order.
 * @param rules - Names to load.
 */
export function startWith(files: readonly SourceFile[], rules: readonly NameRule[] = []): SessionHistory {
  return run(EMPTY_HISTORY, ...files.map((file) => ({ type: 'import' as const, file })), { type: 'loadRules', rules })
}

/**
 * Makes a name that is recognized by the start of a word.
 * @param name - Name in the sheet.
 * @param text - Text to look for.
 * @param rule - What is different from a name without a default.
 */
export function nameRule(name: string, text: string, rule: Partial<NameRule> = {}): NameRule {
  return { name, category: null, owner: null, exclude: false, recognizedBy: [{ match: 'contains', text }], ...rule }
}

/**
 * Gives name, category and "For" of each movement, in one text to compare them easily.
 * @param history - Current state.
 */
export function showAnswers(history: SessionHistory): string[] {
  return listSessionRows(history.session).map(({ answers: { name, category, owner } }) => [name, category || '-', owner ?? '-'].join(', '))
}

/**
 * Gives a movement or a part by its id.
 * @param history - Current state.
 * @param id - Movement or part to find.
 */
export function rowOf(history: SessionHistory, id: string): Row {
  const row = listSessionRows(history.session).find((candidate) => candidate.id === id)
  if (!row) throw new Error(`There is no row ${id}`)
  return row
}

/**
 * Makes the movements of some shops, one for each name.
 * @param names - Texts of the bank.
 */
export function shops(...names: string[]): Partial<Movement>[] {
  return names.map((name) => ({ name, description: `Carta presso ${name}` }))
}
