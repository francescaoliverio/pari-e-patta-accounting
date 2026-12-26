import { readConfig, type LoadedConfig } from '../core/config-file.ts'
import { FileError } from '../core/file-error.ts'
import { parseJson } from '../core/json.ts'
import type { ImportedRows, Source } from '../core/movement.ts'
import { readSession, type SavedSession } from '../core/session-file.ts'
import type { Settings } from '../core/settings.ts'
import type { makeDemo } from '../demo/demo.ts'
import { readBankFile } from '../files/bank-file.ts'
import { decodeText } from '../files/text.ts'

/** A file that could be read, or the reasons why it could not. */
export type Loaded<Content> = { content: Content } | { problems: string[] }

/**
 * Reads an export of one of the sources.
 * @param file - File chosen by the user.
 */
export function loadBankFile(file: File): Promise<Loaded<ImportedRows & { source: Source }>> {
  return load(async () => readBankFile(await file.bytes()))
}

/**
 * Reads a file with settings and rules, or one of the older two.
 * @param file - File chosen by the user.
 * @param current - Settings in use.
 */
export function loadConfig(file: File, current: Settings): Promise<Loaded<LoadedConfig>> {
  return load(async () => readConfig(await readJson(file), current))
}

/**
 * Reads a session saved in a file.
 * @param file - File chosen by the user.
 */
export function loadSessionFile(file: File): Promise<Loaded<SavedSession>> {
  return load(async () => readSession(await readJson(file)))
}

/** Makes the invented month. Its code is downloaded only now. */
export function loadDemo(): Promise<Loaded<ReturnType<typeof makeDemo>>> {
  return load(async () => (await import('../demo/demo.ts')).makeDemo())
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
