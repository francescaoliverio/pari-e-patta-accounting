import { readIngExport } from '../core/sources/ing.ts'
import type { ImportedRows, Source } from '../core/movement.ts'
import { readSatispayExport, SATISPAY_SHEET } from '../core/sources/satispay.ts'
import { decodeText } from './text.ts'
import { readSheet } from './xlsx.ts'
import { isZip } from './zip.ts'

/**
 * Reads an ING or Satispay export. The content says which one it is, because the name of a file can be anything.
 * @param bytes - Content of the file.
 */
export async function readBankFile(bytes: Uint8Array): Promise<ImportedRows & { source: Source }> {
  if (isZip(bytes)) return { source: 'satispay', ...readSatispayExport(await readSheet(bytes, SATISPAY_SHEET)) }
  return { source: 'ing', ...readIngExport(decodeText(bytes)) }
}
