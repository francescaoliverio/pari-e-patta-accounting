import type { SourceFile } from './movement.ts'
import type { Owner, Rule } from './rules.ts'
import type { Settings } from './settings.ts'

/** What the user decided about a movement. `null` means no decision: the rules and the automatic exclusions apply. */
export type Edit = { name: string | null; category: string | null; owner: Owner | null; note: string; exclusion: 'exclude' | 'recover' | null }

/** Everything the user loaded and decided. Status, groups and totals are worked out from this and never saved. */
export type Session = {
  files: readonly SourceFile[]
  settings: Settings | null
  rules: readonly Rule[]
  /** Decisions by id of the movement. */
  edits: Readonly<Record<string, Edit>>
}

/** The current session and the ones before each change, from the oldest. */
export type SessionHistory = { session: Session; past: readonly Session[] }

export type SessionAction =
  | { type: 'import'; file: Omit<SourceFile, 'id'> }
  | { type: 'loadSettings'; settings: Settings }
  | { type: 'loadRules'; rules: readonly Rule[] }
  /** Changes the given decisions of one or many movements, and keeps the others. */
  | { type: 'edit'; ids: readonly string[]; changes: Partial<Edit> }
  /** Replaces everything with a saved session. */
  | { type: 'open'; session: Session }
  | { type: 'undo' }
  /** Forgets everything, also what could be undone. */
  | { type: 'clear' }

export const EMPTY_HISTORY: SessionHistory = { session: { files: [], settings: null, rules: [], edits: {} }, past: [] }

export const EMPTY_EDIT: Edit = { name: null, category: null, owner: null, note: '', exclusion: null }

/**
 * Applies an action. The previous session is never changed, so undo only has to go back to it.
 * @param history - Current state.
 * @param action - What the user did.
 */
export function sessionReducer(history: SessionHistory, action: SessionAction): SessionHistory {
  if (action.type === 'clear') return EMPTY_HISTORY
  if (action.type === 'undo') {
    const previous = history.past.at(-1)
    return previous ? { session: previous, past: history.past.slice(0, -1) } : history
  }
  const session = changeSession(history.session, action)
  return session === history.session ? history : { session, past: [...history.past, history.session] }
}

/**
 * Makes the next session, or gives back the same one if nothing changes.
 * @param session - Current session.
 * @param action - An action that can be undone.
 */
function changeSession(session: Session, action: Exclude<SessionAction, { type: 'undo' | 'clear' }>): Session {
  if (action.type === 'edit') return editMovements(session, action.ids, action.changes)
  if (action.type === 'loadSettings') return { ...session, settings: action.settings }
  if (action.type === 'loadRules') return { ...session, rules: action.rules }
  if (action.type === 'open') return action.session
  // Files are never removed one by one, so their position is enough to tell them apart
  return { ...session, files: [...session.files, { ...action.file, id: String(session.files.length + 1) }] }
}

/**
 * Changes the decisions about some movements.
 * @param session - Current session.
 * @param ids - Movements to change. The ones that do not exist are ignored.
 * @param changes - Decisions to change.
 */
function editMovements(session: Session, ids: readonly string[], changes: Partial<Edit>): Session {
  const known = new Set(session.files.flatMap((file) => file.movements.map(({ line }) => `${file.id}:${line}`)))
  const edits = { ...session.edits }
  let hasChanged = false
  for (const id of ids) {
    const current = edits[id] ?? EMPTY_EDIT
    const next = tidyEdit({ ...current, ...changes })
    if (!known.has(id) || isSameEdit(current, next)) continue
    edits[id] = next
    hasChanged = true
  }
  return hasChanged ? { ...session, edits } : session
}

/**
 * Removes the spaces around the texts. An empty answer is no answer, so the rule applies again.
 * @param edit - Decisions as the user wrote them.
 */
function tidyEdit(edit: Edit): Edit {
  return { ...edit, name: edit.name?.trim() || null, category: edit.category?.trim() || null, note: edit.note.trim() }
}

/**
 * Compares two sets of decisions.
 * @param first - Decisions about a movement.
 * @param second - Decisions about the same movement.
 */
function isSameEdit(first: Edit, second: Edit): boolean {
  return first.name === second.name && first.category === second.category && first.owner === second.owner && first.note === second.note && first.exclusion === second.exclusion
}
