import { readIngExport } from '../../src/core/sources/ing.ts'
import { listRows, type FileRow, type Movement, type Person, type SourceFile } from '../../src/core/movement.ts'
import { readSatispayExport } from '../../src/core/sources/satispay.ts'
import { toIngExport } from './ing.ts'
import type { InventedMovement } from './movements.ts'
import { toSatispayTable, toSheetRows } from './satispay.ts'

const ING_MOVEMENT: Movement = {
  line: 2,
  date: Temporal.PlainDate.from('2026-02-01'),
  bookedOn: Temporal.PlainDate.from('2026-02-02'),
  name: 'Bar Turin',
  amount: -120,
  type: 'Pagamento Carta',
  status: null,
  note: '',
  description: 'Carta presso Bar Turin',
  externalId: null,
  balanceAfter: null,
}

const SATISPAY_MOVEMENT: Movement = { ...ING_MOVEMENT, bookedOn: null, type: 'a un Negozio', status: 'Approvato', description: '' }

/**
 * Makes an ING file with one movement for each set of changes to an ordinary card payment.
 * @param changes - What is different in each movement.
 * @param file - What is different in the file.
 */
export function ingFile(changes: readonly Partial<Movement>[], file: Partial<SourceFile> = {}): SourceFile {
  const movements = changes.map((change, index) => ({ ...ING_MOVEMENT, line: index + 2, ...change }))
  return { id: '1', name: 'ing.csv', holder: 'A', source: 'ing', movements, balanceRows: [], unreadable: [], ...file }
}

/**
 * Makes a Satispay file with one movement for each set of changes to an ordinary shop payment.
 * @param changes - What is different in each movement.
 * @param file - What is different in the file.
 */
export function satispayFile(changes: readonly Partial<Movement>[], file: Partial<SourceFile> = {}): SourceFile {
  const movements = changes.map((change, index) => ({ ...SATISPAY_MOVEMENT, line: index + 2, externalId: `id-${index}`, ...change }))
  return { id: '2', name: 'satispay.xlsx', holder: 'A', source: 'satispay', movements, balanceRows: [], unreadable: [], ...file }
}

/**
 * Gives the first movement of a file as a row.
 * @param file - File with at least one movement.
 */
export function firstRow(file: SourceFile): FileRow {
  const [row] = listRows([file])
  if (!row) throw new Error('The file has no movements')
  return row
}

/**
 * Writes invented movements as an ING export and reads them back.
 * @param movements - Invented movements.
 * @param id - Id to give to the file.
 * @param holder - Who owns the account.
 */
export function importIng(movements: readonly InventedMovement[], id: string, holder: Person): SourceFile {
  return { id, name: `ing-${id}.csv`, holder, source: 'ing', ...readIngExport(toIngExport(movements)) }
}

/**
 * Writes invented movements as a Satispay sheet and reads them back.
 * @param movements - Invented movements.
 * @param id - Id to give to the file.
 * @param holder - Who owns the account.
 */
export function importSatispay(movements: readonly InventedMovement[], id: string, holder: Person): SourceFile {
  return { id, name: `satispay-${id}.xlsx`, holder, source: 'satispay', ...readSatispayExport(toSheetRows(toSatispayTable(movements))) }
}
