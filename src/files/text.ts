import { FileError } from '../core/file-error.ts'

/**
 * Reads the bytes of a text file. A byte order mark at the start is removed.
 * @param bytes - Content of the file.
 */
export function decodeText(bytes: Uint8Array): string {
  try {
    // Without `fatal`, wrong bytes would silently become `�` inside the names
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch (cause) {
    throw new FileError('This file is not UTF-8 text. Download it again from the bank and do not save it with another program.', { cause })
  }
}
