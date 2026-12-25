import type { Config, LoadedConfig } from './config-file.ts'
import { addFile } from './session-import.ts'
import type { SourceFile } from './movement.ts'
import { findSavedState, listSavedRules, type Default, type NameEntry, type Recognition } from './names.ts'
import type { Owner } from './owner.ts'
import { WHOLE_PERIOD, type Period } from './period.ts'
import { addRecommended } from './recommended.ts'
import type { Row } from './row.ts'
import { editRows, lockRows, splitMovement, unlockRows } from './session-edits.ts'
import { addExclusions, addText, changeSettings, loadRules, nameRows, removeName, removeText, renameGroup, saveNames, forgetName, setDefault } from './session-names.ts'
import { EMPTY_SETTINGS, type Settings } from './settings.ts'
import type { Splits } from './splits.ts'

/** What the user decided about a movement. `null` means no decision: the defaults and the automatic exclusions apply. */
export type Edit = {
  name: string | null
  category: string | null
  owner: Owner | null
  note: string
  /** `ask`: the files disagree on whether it was cancelled, and the user has not chosen yet. */
  exclusion: 'exclude' | 'recover' | 'ask' | null
  /** Checked by the user: only the name can still change. It keeps the reason of the exclusion, or `null` if it counts. */
  lock: { reason: Row['reason'] } | null
}

/** Everything the user loaded and decided. Status, groups and totals are worked out from this and never saved. */
export type Session = {
  files: readonly SourceFile[]
  settings: Settings
  names: readonly NameEntry[]
  /** Decisions by id of the movement or of its part. */
  edits: Readonly<Record<string, Edit>>
  splits: Splits
}

/** A session to go back to. Only opening a saved session also replaces the last two, so only that step remembers them. */
type PastSession = { session: Session } & Partial<Pick<SessionHistory, 'downloaded' | 'period'>>

/** The current session, the ones before each change from the oldest, and what the other changes do not touch. */
export type SessionHistory = {
  session: Session
  past: readonly PastSession[]
  /** What is in the last file with settings and rules that was loaded or downloaded. */
  downloaded: Config
  period: Period
}

/** Changes that undo can take back. Each one is a single step, whatever the number of movements. */
type SessionChange =
  | { type: 'import'; file: Omit<SourceFile, 'id'> }
  | { type: 'loadConfig'; config: LoadedConfig }
  | { type: 'changeSettings'; settings: Settings }
  /** Changes the given decisions of one or many movements, and keeps the others. Locked ones are left as they are. */
  | { type: 'edit'; ids: readonly string[]; changes: Partial<Omit<Edit, 'lock'>> }
  | { type: 'lock'; ids: readonly string[] }
  | { type: 'unlock'; ids: readonly string[] }
  /** Splits a movement, or joins its parts when there are no other parts. */
  | { type: 'split'; movementId: string; others: readonly number[] }
  | NameChange
  /** Changes a rule and saves it at once. The name is the one it has after the change. */
  | { type: 'editRule'; name: string; change: NameChange }

/** Changes of names, texts, defaults and saved rules. */
type NameChange =
  | { type: 'addRecommended' }
  | { type: 'renameGroup'; from: string; to: string }
  /** Names some movements. With a text, also all the others that have it, now and in the next files. */
  | { type: 'nameRows'; ids: readonly string[]; name: string; text: Recognition | null }
  | { type: 'addText' | 'removeText'; name: string; text: Recognition }
  | { type: 'setDefault'; name: string; changes: Partial<Default> }
  | { type: 'saveNames'; names: readonly string[] }
  | { type: 'forgetName'; name: string }
  /** Takes away a name with all that is known about it. */
  | { type: 'removeName'; name: string }

export type SessionAction =
  | SessionChange
  /** Replaces everything with a saved session. */
  | { type: 'open'; saved: Omit<SessionHistory, 'past'> }
  | { type: 'undo' }
  | { type: 'setPeriod'; period: Period }
  /** Settings and saved rules are now in a file of the user. */
  | { type: 'configDownloaded' }
  /** Starts again, with the settings and the saved names or with nothing. Neither can be undone. */
  | { type: 'clear'; keep: 'settings' | 'nothing' }

const EMPTY_SESSION: Session = { files: [], settings: EMPTY_SETTINGS, names: [], edits: {}, splits: {} }

export const EMPTY_HISTORY: SessionHistory = { session: EMPTY_SESSION, past: [], downloaded: { settings: EMPTY_SETTINGS, rules: [] }, period: WHOLE_PERIOD }

/**
 * Applies an action. The previous session is never changed, so undo only has to go back to it.
 * @param history - Current state.
 * @param action - What the user did.
 */
export function sessionReducer(history: SessionHistory, action: SessionAction): SessionHistory {
  const { session, past, downloaded: previous, period } = history
  if (action.type === 'open') return { ...action.saved, past: [...past, { session, downloaded: previous, period }] }
  if (action.type === 'setPeriod') return { ...history, period: action.period }
  if (action.type === 'configDownloaded') return { ...history, downloaded: takeConfig(session) }
  if (action.type === 'clear') return action.keep === 'nothing' ? EMPTY_HISTORY : { ...EMPTY_HISTORY, session: keepSettings(session), downloaded: history.downloaded }
  if (action.type === 'undo') return undo(history)
  const next = changeSession(session, action)
  const downloaded = action.type === 'loadConfig' ? findDownloaded(action.config, previous) : previous
  if (next === session) return downloaded === previous ? history : { ...history, downloaded }
  return { ...history, session: next, past: [...past, { session }], downloaded }
}

/**
 * Takes from a session what goes in the file with settings and rules.
 * @param session - Current session.
 */
export function takeConfig(session: Session): Config {
  return { settings: session.settings, rules: listSavedRules(session.names) }
}

/**
 * Finds what is in a file of the user after loading one. The old files are two, and the new one still has to be downloaded.
 * @param config - File that was loaded.
 * @param previous - What was in a file before.
 */
function findDownloaded(config: LoadedConfig, previous: Config): Config {
  const { settings, rules, isOld } = config
  return isOld || !settings ? previous : { settings, rules }
}

/**
 * Uses the settings of a file, and adds its rules.
 * @param session - Current session.
 * @param config - File that was loaded.
 */
function loadConfig(session: Session, config: LoadedConfig): Session {
  const { settings, rules, exclusions } = config
  return addExclusions(loadRules(settings ? changeSettings(session, settings) : session, rules), exclusions)
}

/**
 * Goes back by one change, if there is one.
 * @param history - Current state.
 */
function undo(history: SessionHistory): SessionHistory {
  const previous = history.past.at(-1)
  return previous ? { ...history, ...previous, past: history.past.slice(0, -1) } : history
}

/**
 * Makes the next session, or gives back the same one if nothing changes.
 * @param session - Current session.
 * @param action - A change that can be undone.
 */
function changeSession(session: Session, action: SessionChange): Session {
  if (action.type === 'import') return addFile(session, action.file)
  if (action.type === 'loadConfig') return loadConfig(session, action.config)
  if (action.type === 'changeSettings') return changeSettings(session, action.settings)
  if (action.type === 'edit') return editRows(session, action.ids, action.changes)
  if (action.type === 'lock') return lockRows(session, action.ids)
  if (action.type === 'unlock') return unlockRows(session, action.ids)
  if (action.type === 'split') return splitMovement(session, action.movementId, action.others)
  if (action.type === 'editRule') return editRule(session, action.name, action.change)
  return changeNames(session, action)
}

/**
 * Changes a rule and saves it, as one step.
 * @param session - Current session.
 * @param name - Name of the rule after the change.
 * @param change - What changes.
 */
function editRule(session: Session, name: string, change: NameChange): Session {
  const next = changeNames(session, change)
  return next === session ? session : saveNames(next, [name])
}

/**
 * Makes the session after a change of names, texts, defaults or saved rules.
 * @param session - Current session.
 * @param action - A change that can be undone.
 */
function changeNames(session: Session, action: NameChange): Session {
  if (action.type === 'addRecommended') return addRecommended(session)
  if (action.type === 'renameGroup') return renameGroup(session, action.from, action.to)
  if (action.type === 'nameRows') return nameRows(session, action.ids, action.name, action.text)
  if (action.type === 'addText') return addText(session, action.name, action.text)
  if (action.type === 'removeText') return removeText(session, action.name, action.text)
  if (action.type === 'setDefault') return setDefault(session, action.name, action.changes)
  if (action.type === 'saveNames') return saveNames(session, action.names)
  if (action.type === 'forgetName') return forgetName(session, action.name)
  return removeName(session, action.name)
}

/**
 * Prepares the session of the next month: settings and saved names, as they were saved.
 * @param session - Session that ends.
 */
function keepSettings(session: Session): Session {
  const kept = session.names.flatMap((entry) => entry.saved.map((rule) => ({ ...rule, saved: [rule] })))
  return { ...EMPTY_SESSION, settings: session.settings, names: kept }
}

/**
 * Lists the names that are saved with a different default or other texts.
 * @param session - Current session.
 */
export function listChangedNames(session: Session): string[] {
  return session.names.filter((entry) => findSavedState(entry) === 'changed').map(({ name }) => name)
}
