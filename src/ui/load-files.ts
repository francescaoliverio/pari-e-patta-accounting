import { FileError } from '../core/file-error.ts'
import { parseJson } from '../core/json.ts'
import type { ImportedRows, Source } from '../core/movement.ts'
import { readNames, type NamesFile } from '../core/names-file.ts'
import type { NameRule } from '../core/names.ts'
import { readSession, type SavedSession } from '../core/session-file.ts'
import { readOldExclusions, readSettings, type Settings } from '../core/settings.ts'
import { readBankFile } from '../files/bank-file.ts'
import { decodeText } from '../files/text.ts'

/** A file that could be read, or the reasons why it could not. */
export type Loaded<Content> = { content: Content } | { problems: string[] }

/**
 * Reads an export of ING or Satispay.
 * @param file - File chosen by the user.
 */
export function loadBankFile(file: File): Promise<Loaded<ImportedRows & { source: Source }>> {
  return load(async () => readBankFile(await file.bytes()))
}

/**
 * Reads the settings.
 * @param file - File chosen by the user.
 */
export function loadSettings(file: File): Promise<Loaded<{ settings: Settings; exclusions: NameRule[] }>> {
  return load(async () => {
    const value = await readJson(file)
    return { settings: readSettings(value), exclusions: readOldExclusions(value) }
  })
}

/**
 * Reads the names with their rules.
 * @param file - File chosen by the user.
 */
export function loadNames(file: File): Promise<Loaded<NamesFile>> {
  return load(async () => readNames(await readJson(file)))
}

/**
 * Reads a session saved in a file.
 * @param file - File chosen by the user.
 */
export function loadSessionFile(file: File): Promise<Loaded<SavedSession>> {
  return load(async () => readSession(await readJson(file)))
}

/**
 * Saves a text as a file on the computer of the user.
 * @param text - Content of the file.
 * @param name - Name of the file.
 */
export function downloadText(text: string, name: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
}

/**
 * Reads a JSON file.
 * @param file - File chosen by the user.
 */
async function readJson(file: File): Promise<unknown> {
  return parseJson(decodeText(await file.bytes()))
}

/**
 * Runs a reading and turns an error in reasons for the user. A file can have more than one problem.
 * @param read - Reads the file.
 */
async function load<Content>(read: () => Promise<Content>): Promise<Loaded<Content>> {
  try {
    return { content: await read() }
  } catch (error) {
    if (error instanceof FileError) return { problems: error.message.split('\n') }
    return { problems: [`Something unexpected went wrong: ${error instanceof Error ? error.message : String(error)}`] }
  }
}
