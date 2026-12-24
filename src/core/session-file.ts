import { FileError } from './file-error.ts'
import { readAll, readChoice, readList, readObject, readText } from './json.ts'
import { listRows, type BalanceRow, type Movement, type SourceFile, type UnreadableRow } from './movement.ts'
import { readOptional, readOwner, readRule } from './rules.ts'
import type { Edit, Session } from './session.ts'
import { readSettings } from './settings.ts'

/** Goes up when the format changes in a way that the previous code cannot read. */
const VERSION = 1

/**
 * Writes a session as JSON. Days become texts such as `2026-02-01`.
 * @param session - Session to save.
 */
export function writeSession(session: Session): string {
  return JSON.stringify({ version: VERSION, ...session })
}

/**
 * Checks a saved session. It is like any other file from outside, because it could have been changed or cut.
 * @param value - Content of the JSON file.
 */
export function readSession(value: unknown): Session {
  const content = readObject(value, 'The session file')
  if (content['version'] !== VERSION) throw new FileError('This is not a session saved by this version of the app')
  const files = readList(content['files'], 'files', readFile)
  if (files.some(({ id }, index) => id !== String(index + 1))) throw new FileError('files should have the ids 1, 2, 3 and so on')
  const edits = readObject(content['edits'], 'edits')
  const ids = new Set(listRows(files).map(({ id }) => id))
  return {
    files,
    settings: content['settings'] === null ? null : readSettings(content['settings']),
    rules: readList(content['rules'], 'rules', readRule),
    edits: Object.fromEntries(
      readAll(Object.entries(edits), (edit, id) => {
        if (!ids.has(id)) throw new FileError(`edits.${id} is about a movement that does not exist`)
        return [id, readEdit(edit, `edits.${id}`)]
      }),
    ),
  }
}

/**
 * Checks an imported file.
 * @param value - Item of the list.
 * @param path - Where it is in the session, for the error.
 */
function readFile(value: unknown, path: string): SourceFile {
  const file = readObject(value, path)
  const movements = readList(file['movements'], `${path}.movements`, readMovement)
  const balanceRows = readList(file['balanceRows'], `${path}.balanceRows`, readBalanceRow)
  const unreadable = readList(file['unreadable'], `${path}.unreadable`, readUnreadableRow)
  const source = readChoice(file['source'], `${path}.source`, ['ing', 'satispay'])
  // Without them a payment that was cancelled or is in two files would look like a good one
  if (source === 'satispay' && movements.some(({ status, externalId }) => status === null || externalId === null)) throw new FileError(`${path} has Satispay movements without status or ID`)
  const rows = [...movements, ...balanceRows, ...unreadable]
  if (new Set(rows.map(({ line }) => line)).size < rows.length) throw new FileError(`${path} has the same line twice`)
  return {
    id: readText(file['id'], `${path}.id`),
    name: readString(file['name'], `${path}.name`),
    holder: readChoice(file['holder'], `${path}.holder`, ['F', 'M']),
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
 */
function readEdit(value: unknown, path: string): Edit {
  const edit = readObject(value, path)
  return {
    name: readOptional(edit['name'], `${path}.name`, readText),
    category: readOptional(edit['category'], `${path}.category`, readText),
    owner: readOptional(edit['owner'], `${path}.owner`, readOwner),
    note: readString(edit['note'], `${path}.note`),
    exclusion: readOptional(edit['exclusion'], `${path}.exclusion`, readExclusion),
  }
}

/**
 * Checks a decision to exclude or recover.
 * @param value - Value to check.
 * @param path - Where it is in the session, for the error.
 */
function readExclusion(value: unknown, path: string): 'exclude' | 'recover' {
  return readChoice(value, path, ['exclude', 'recover'])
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
