import { readIngExport } from '../core/ing.ts'
import type { ImportedRows, Source } from '../core/movement.ts'
import { readSatispayExport } from '../core/satispay.ts'
import { decodeText } from './text.ts'
import { readSheet } from './xlsx.ts'
import { isZip } from './zip.ts'

/**
 * Reads an ING or Satispay export. The content says which one it is, because the name of a file can be anything.
 * @param bytes - Content of the file.
 */
export async function readBankFile(bytes: Uint8Array): Promise<ImportedRows & { source: Source }> {
  if (isZip(bytes)) return { source: 'satispay', ...readSatispayExport(await readSheet(bytes, 'Transactions')) }
  return { source: 'ing', ...readIngExport(decodeText(bytes)) }
}
