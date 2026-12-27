import type { Config } from './config-file.ts'
import { EXCLUSION_REASONS, type ExclusionReason } from './exclusions.ts'
import { FileError } from './file-error.ts'
import { readAll, readChoice, readList, readObject, readOptional, readText } from './json.ts'
import { listRows, type BalanceRow, type Movement, type SourceFile, type UnreadableRow } from './movement.ts'
import { readRule, type OwnerReader } from './names-file.ts'
import type { NameEntry } from './names.ts'
import { createOwnerReader, type Letters } from './owner.ts'
import { addExclusions } from './session-names.ts'
import type { Edit, Session, SessionHistory } from './session.ts'
import { EMPTY_SETTINGS, readOldExclusions, readOldSettings, readSettings, writeSettings, type Settings } from './settings.ts'
import { SOURCE_IDS, SOURCES } from './sources/sources.ts'
import { canSplit, partId, type Splits } from './splits.ts'
import { normalizeText } from './text.ts'

/** Goes up when the format changes in a way that the previous code cannot read. */
const VERSION = 3

/** A session with invented data has its own version, or the code from before the demo would take it for a real one. The next format is the 5. */
const DEMO_VERSION = 4

/** Before, the people were always F and M, and some exclusions were not rules. */
const OLD_VERSION = 2

/** Inside the app the people have no letters, so a change of the settings does not touch the rest. */
const LETTERS: Letters = { A: 'A', B: 'B', both: 'both' }
const OLD_LETTERS: Letters = { A: 'F', B: 'M', both: '2' }

/** What is saved: everything except the steps to undo. */
export type SavedSession = Omit<SessionHistory, 'past'>

/**
 * Writes a session as JSON. Days become texts such as `2026-02-01`.
 * @param history - Session to save. The steps to undo are left out.
 */
export function writeSession(history: SavedSession): string {
  const { demo, ...current } = history
  // A session of the user has nothing about the demo, and is the same as the ones saved before the demo existed
  return JSON.stringify({ ...toContent(current), ...(demo && { version: DEMO_VERSION, demo: { before: toContent(demo.before) } }) })
}

/**
 * Gives a session the shape it has in the JSON file.
 * @param history - Session to save.
 */
function toContent(history: Omit<SavedSession, 'demo'>): Record<string, unknown> {
  const { session, downloaded, period } = history
  return {
    version: VERSION,
    ...session,
    settings: writeSettings(session.settings),
    downloaded: { settings: writeSettings(downloaded.settings), rules: downloaded.rules },
    period,
  }
}

/**
 * Checks a saved session. It is like any other file from outside, because it could have been changed or cut.
 * @param value - Content of the JSON file.
 */
export function readSession(value: unknown): SavedSession {
  const content = readObject(value, 'The session file')
  const isOld = content['version'] === OLD_VERSION
  const isDemo = content['version'] === DEMO_VERSION
  if (content['version'] !== VERSION && !isOld && !isDemo) throw new FileError('This is not a session saved by this version of the app')
  const letters = isOld ? OLD_LETTERS : LETTERS
  const readOwner = createOwnerReader(letters)
  const files = readList(content['files'], 'files', (item, path) => readFile(item, path, letters))
  if (files.some(({ id }, index) => id !== String(index + 1))) throw new FileError('files should have the ids 1, 2, 3 and so on')
  const splits = readSplits(content['splits'], files)
  const period = readObject(content['period'], 'period')
  const session: Session = {
    files,
    settings: isOld ? readSettingsOfOldSession(content['settings']) : readSettings(content['settings'], null),
    names: readNamesInUse(content['names'], readOwner),
    edits: readEdits(content['edits'], files, splits, readOwner),
    splits,
  }
  return {
    session: isOld && content['settings'] !== null ? addExclusions(session, readOldExclusions(content['settings'])) : session,
    downloaded: readDownloaded(content['downloaded'], isOld),
    period: { from: readOptional(period['from'], 'period.from', readDay), to: readOptional(period['to'], 'period.to', readDay) },
    demo: isDemo ? readDemo(content['demo']) : null,
  }
}

/**
 * Checks what was there before the demo.
 * @param value - Content of `demo`.
 */
function readDemo(value: unknown): NonNullable<SavedSession['demo']> {
  const { session, downloaded, period } = readSession(readObject(value, 'demo')['before'])
  return { before: { session, downloaded, period } }
}

/**
 * Checks the settings of a session saved before, that could be without them. Its people are always F and M.
 * @param value - Settings, or `null`.
 */
function readSettingsOfOldSession(value: unknown): Settings {
  const { people } = EMPTY_SETTINGS
  const settings = { ...EMPTY_SETTINGS, people: { A: { ...people.A, letter: OLD_LETTERS.A }, B: { ...people.B, letter: OLD_LETTERS.B } } }
  return value === null ? settings : readOldSettings(value, settings)
}

/**
 * Checks what is in the last file of the user. Before, there were two files, so the new one still has to be downloaded.
 * @param value - Settings and rules, or only the rules in a session saved before.
 * @param isOld - The session was saved before.
 */
function readDownloaded(value: unknown, isOld: boolean): Config {
  if (isOld) return { settings: EMPTY_SETTINGS, rules: [] }
  const downloaded = readObject(value, 'downloaded')
  const readOwner = createOwnerReader(LETTERS)
  return {
    settings: readSettings(downloaded['settings'], null),
    rules: readList(downloaded['rules'], 'downloaded.rules', (rule, path) => readRule(rule, path, readOwner)),
  }
}

/**
 * Checks the names in use. The same name twice would make two groups of one.
 * @param value - List of names.
 * @param readOwner - Checks a value of "For".
 */
function readNamesInUse(value: unknown, readOwner: OwnerReader): NameEntry[] {
  /** Checks a rule. */
  const read = (rule: unknown, path: string) => readRule(rule, path, readOwner)
  const names = readList(value, 'names', (item, path) => ({ ...read(item, path), saved: readList(readObject(item, path)['saved'], `${path}.saved`, read) }))
  if (new Set(names.map(({ name }) => normalizeText(name))).size < names.length) throw new FileError('names has the same name twice')
  return names
}

/**
 * Checks the movements that are split.
 * @param value - Amounts of the parts after the first, by id of the movement.
 * @param files - Files that are already checked.
 */
function readSplits(value: unknown, files: readonly SourceFile[]): Splits {
  const amounts = new Map(listRows(files).map(({ id, movement }) => [id, movement.amount]))
  return Object.fromEntries(
    readAll(Object.entries(readObject(value, 'splits')), (parts, id) => {
      const others = readList(parts, `splits.${id}`, readWhole)
      if (!canSplit(amounts.get(id) ?? 0, others)) throw new FileError(`splits.${id} does not add up to a movement`)
      return [id, others]
    }),
  )
}

/**
 * Checks the decisions about the movements.
 * @param value - Decisions by id of the movement or of its part.
 * @param files - Files that are already checked.
 * @param splits - Movements in parts.
 * @param readOwner - Checks a value of "For".
 */
function readEdits(value: unknown, files: readonly SourceFile[], splits: Splits, readOwner: OwnerReader): Record<string, Edit> {
  const ids = new Set(listRows(files).flatMap(({ id }) => [id, ...(splits[id] ?? []).map((_, index) => partId(id, index + 2))]))
  return Object.fromEntries(
    readAll(Object.entries(readObject(value, 'edits')), (edit, id) => {
      if (!ids.has(id)) throw new FileError(`edits.${id} is about a movement that does not exist`)
      return [id, readEdit(edit, `edits.${id}`, readOwner)]
    }),
  )
}

/**
 * Checks an imported file.
 * @param value - Item of the list.
 * @param path - Where it is in the session, for the error.
 * @param letters - What stands for each person.
 */
function readFile(value: unknown, path: string, letters: Letters): SourceFile {
  const file = readObject(value, path)
  const movements = readList(file['movements'], `${path}.movements`, readMovement)
  const balanceRows = readList(file['balanceRows'], `${path}.balanceRows`, readBalanceRow)
  const unreadable = readList(file['unreadable'], `${path}.unreadable`, readUnreadableRow)
  const source = readChoice(file['source'], `${path}.source`, SOURCE_IDS)
  // Without them a payment that was cancelled or is in two files would look like a good one
  if (SOURCES[source].hasIds && movements.some(({ status, externalId }) => status === null || externalId === null))
    throw new FileError(`${path} has ${SOURCES[source].label} movements without status or ID`)
  const rows = [...movements, ...balanceRows, ...unreadable]
  if (new Set(rows.map(({ line }) => line)).size < rows.length) throw new FileError(`${path} has the same line twice`)
  return {
    id: readText(file['id'], `${path}.id`),
    name: readString(file['name'], `${path}.name`),
    holder: readChoice(file['holder'], `${path}.holder`, [letters.A, letters.B]) === letters.A ? 'A' : 'B',
    source,
    movements,
    balanceRows,
    unreadable,
  }
}

/**
 * Checks a movement.
 * @param value - Item of the list.
 * @param path - Where it is in the session, for the error.
 */
function readMovement(value: unknown, path: string): Movement {
  const movement = readObject(value, path)
  /** Checks one of the texts, which can be empty. */
  const text = (key: string) => readString(movement[key], `${path}.${key}`)
  return {
    line: readWhole(movement['line'], `${path}.line`),
    date: readDay(movement['date'], `${path}.date`),
    bookedOn: readOptional(movement['bookedOn'], `${path}.bookedOn`, readDay),
    name: text('name'),
    amount: readWhole(movement['amount'], `${path}.amount`),
    type: text('type'),
    status: movement['status'] === null ? null : text('status'),
    note: text('note'),
    description: text('description'),
    externalId: movement['externalId'] === null ? null : text('externalId'),
    balanceAfter: readOptional(movement['balanceAfter'], `${path}.balanceAfter`, readWhole),
  }
}

/**
 * Checks a balance row.
 * @param value - Item of the list.
 * @param path - Where it is in the session, for the error.
 */
function readBalanceRow(value: unknown, path: string): BalanceRow {
  const row = readObject(value, path)
  return { line: readWhole(row['line'], `${path}.line`), kind: readChoice(row['kind'], `${path}.kind`, ['opening', 'closing']), amount: readWhole(row['amount'], `${path}.amount`) }
}

/**
 * Checks a row that could not be read.
 * @param value - Item of the list.
 * @param path - Where it is in the session, for the error.
 */
function readUnreadableRow(value: unknown, path: string): UnreadableRow {
  const row = readObject(value, path)
  return { line: readWhole(row['line'], `${path}.line`), reason: readString(row['reason'], `${path}.reason`), text: readString(row['text'], `${path}.text`) }
}

/**
 * Checks the decisions about a movement.
 * @param value - Decisions.
 * @param path - Where they are in the session, for the error.
 * @param readOwner - Checks a value of "For".
 */
function readEdit(value: unknown, path: string, readOwner: OwnerReader): Edit {
  const edit = readObject(value, path)
  return {
    name: readOptional(edit['name'], `${path}.name`, readText),
    category: readOptional(edit['category'], `${path}.category`, readText),
    owner: readOptional(edit['owner'], `${path}.owner`, readOwner),
    note: readString(edit['note'], `${path}.note`),
    exclusion: readOptional(edit['exclusion'], `${path}.exclusion`, readExclusion),
    lock: readOptional(edit['lock'], `${path}.lock`, readLock),
  }
}

/**
 * Checks a decision about the exclusion.
 * @param value - Value to check.
 * @param path - Where it is in the session, for the error.
 */
function readExclusion(value: unknown, path: string): 'exclude' | 'recover' | 'ask' {
  return readChoice(value, path, ['exclude', 'recover', 'ask'])
}

/**
 * Checks a lock.
 * @param value - Value to check.
 * @param path - Where it is in the session, for the error.
 */
function readLock(value: unknown, path: string): NonNullable<Edit['lock']> {
  return { reason: readOptional(readObject(value, path)['reason'], `${path}.reason`, readReason) }
}

/**
 * Checks the reason of an exclusion. The ones that now are a rule have the reason of the rules.
 * @param value - Value to check.
 * @param path - Where it is in the session, for the error.
 */
function readReason(value: unknown, path: string): ExclusionReason {
  return value === 'internal' || value === 'excluded-text' ? 'by-default' : readChoice(value, path, EXCLUSION_REASONS)
}

/**
 * Checks a text that can be empty, and keeps it as it is.
 * @param value - Value to check.
 * @param path - Where it is in the session, for the error.
 */
function readString(value: unknown, path: string): string {
  if (typeof value !== 'string') throw new FileError(`${path} should be a text`)
  return value
}

/**
 * Checks a whole number, such as an amount in cents.
 * @param value - Value to check.
 * @param path - Where it is in the session, for the error.
 */
function readWhole(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value)) throw new FileError(`${path} should be a whole number`)
  return value
}

/**
 * Checks a day such as `2026-02-01`.
 * @param value - Value to check.
 * @param path - Where it is in the session, for the error.
 */
function readDay(value: unknown, path: string): Temporal.PlainDate {
  // `Temporal` also accepts times and other calendars, which the app never writes
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    try {
      return Temporal.PlainDate.from(value)
    } catch (error) {
      if (!(error instanceof RangeError)) throw error
    }
  }
  throw new FileError(`${path} should be a day such as 2026-02-01`)
}
