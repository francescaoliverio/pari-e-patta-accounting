import { dayFromSerial } from '../day.ts'
import { FileError } from '../file-error.ts'
import { amountFromNumber } from '../money.ts'
import type { ImportedRows, Movement, UnreadableRow } from '../movement.ts'
import type { SheetRow } from '../sheet.ts'
import type { BalanceFacts, OwnTransfer, SourceFacts, Status } from './source.ts'

/** Name of the sheet with the movements. */
export const SATISPAY_SHEET = 'Transactions'

/** Columns that are read, besides the one of the ids. The others do not matter. */
const COLUMNS = {
  date: 'Data',
  name: 'Nome',
  note: 'Descrizione',
  amount: 'Importo',
  type: 'Tipo',
  status: 'Stato',
  balance: 'Disponibilità dopo la transazione',
}

const PERSON_TYPES = ['a una Persona', 'da una Persona']

const STATUSES = new Map<string | null, Status>([
  ['Approvato', 'approved'],
  ['In corso', 'waiting'],
  ['Annullato', 'cancelled'],
])

const OWN_TRANSFERS = new Map<string, OwnTransfer>([
  ['Dalla Banca', 'top-up'],
  ['Verso la Banca', 'withdrawal'],
])

export const SATISPAY: SourceFacts = {
  label: 'Satispay',
  fileType: '.xlsx',
  hint: `The movements are in the sheet “${SATISPAY_SHEET}”. The columns can be in any order, and the others do not matter.`,
  example: [
    { column: COLUMNS.date, value: '04/12/2026' },
    { column: COLUMNS.name, value: 'Bar Turin' },
    { column: COLUMNS.note, value: 'breakfast' },
    { column: COLUMNS.amount, value: '-1,80' },
    { column: COLUMNS.type, value: '🏬 a un Negozio' },
    { column: COLUMNS.status, value: '✅ Approvato' },
    { column: COLUMNS.balance, value: '48,20' },
    { column: 'ID transazione', value: 'example-1' },
  ],
  types: new Set([...PERSON_TYPES, 'a un Negozio', 'Rimborso', 'PagoPA', 'Carta Regalo', 'Regalo Ricevuto']),
  personTypes: new Set(PERSON_TYPES),
  statuses: STATUSES,
  hasIds: true,
  findOwnTransfer,
  readBalance,
}

/** Letter of the column of each value. */
type Columns = Record<keyof typeof COLUMNS | 'id', string>

/**
 * Reads the movements of a Satispay export, from newest to oldest like in the file.
 * @param sheet - Rows of the sheet, with the header on row 1.
 */
export function readSatispayExport(sheet: readonly SheetRow[]): ImportedRows {
  const columns = findColumns(sheet.find(({ line }) => line === 1))
  const rows: ImportedRows = { movements: [], balanceRows: [], unreadable: [] }
  for (const sheetRow of sheet) {
    if (sheetRow.line === 1 || sheetRow.cells.size === 0) continue
    const row = readRow(sheetRow, columns)
    if ('reason' in row) rows.unreadable.push(row)
    else rows.movements.push(row)
  }
  return rows
}

/**
 * Finds each column by its header, so that their order does not matter.
 * @param header - First row of the sheet.
 */
function findColumns(header: SheetRow | undefined): Columns {
  const letters = new Map<string, string>()
  for (const [letter, content] of header?.cells ?? []) {
    const title = String(content).normalize().trim()
    if (letters.has(title)) throw new FileError(`The column “${title}” is in the file twice, so it is not clear which one to read.`)
    letters.set(title, letter)
  }
  /** Stops the import if the column is missing. */
  const find = (title: string) => {
    const letter = letters.get(title)
    if (letter === undefined) throw new FileError(`This is not a Satispay export: the column “${title}” is missing.`)
    return letter
  }
  // The header of the ids goes on after the first two letters
  const idTitle = letters.keys().find((title) => title.startsWith('ID')) ?? 'ID'
  return {
    date: find(COLUMNS.date),
    name: find(COLUMNS.name),
    note: find(COLUMNS.note),
    amount: find(COLUMNS.amount),
    type: find(COLUMNS.type),
    status: find(COLUMNS.status),
    balance: find(COLUMNS.balance),
    id: find(idTitle),
  }
}

/**
 * Reads one movement, or says why it cannot be read.
 * @param row - Row of the sheet.
 * @param columns - Where each value is.
 */
function readRow(row: SheetRow, columns: Columns): Movement | UnreadableRow {
  const { line, cells } = row

  /** Texts such as `2026` are saved as numbers. */
  const text = (column: keyof Columns) => String(cells.get(columns[column]) ?? '').trim()
  /** Gives `NaN` for texts and empty cells, which the readers of days and amounts refuse. */
  const number = (column: keyof Columns) => {
    const value = cells.get(columns[column])
    return typeof value === 'number' ? value : Number.NaN
  }

  const content = [...cells.values()].join(' ')
  const date = dayFromSerial(number('date'))
  if (!date) return { line, reason: 'Data is not a date', text: content }
  const amount = amountFromNumber(number('amount'))
  if (amount === null) return { line, reason: 'Importo is not a number of whole cents', text: content }
  const externalId = text('id')
  // A spreadsheet keeps about 15 digits of a number, so longer ids could become equal
  if (externalId === '' || (typeof cells.get(columns.id) === 'number' && !Number.isSafeInteger(number('id')))) return { line, reason: 'The ID is missing or not exact', text: content }
  const balanceAfter = amountFromNumber(number('balance'))
  if (balanceAfter === null && text('balance') !== '') return { line, reason: `${COLUMNS.balance} is not a number of whole cents`, text: content }
  return {
    line,
    date,
    bookedOn: null,
    name: text('name'),
    amount,
    type: removeEmoji(text('type')),
    status: removeEmoji(text('status')),
    note: text('note'),
    description: '',
    externalId,
    balanceAfter,
  }
}

/**
 * Removes the emoji before the words. The same emoji can be written in more than one way, so only the words can be compared. A label without words stays as it is.
 * @param label - Text such as `✅ Approvato`.
 */
function removeEmoji(label: string): string {
  return label.replace(/^\P{Script=Latin}+/u, '') || label
}

/**
 * Finds the first and the last balance. Satispay writes the balance after most of the movements, so the check goes from the oldest to the newest that has it. Some neighbors are swapped in the file: if they are the first two or the last two, the difference is not zero even if nothing is wrong.
 * @param rows - Rows of a file, with the movements from newest to oldest.
 */
function readBalance(rows: ImportedRows): BalanceFacts | null {
  const { movements } = rows
  const newest = movements.findIndex(({ balanceAfter }) => balanceAfter !== null)
  const oldest = movements.findLastIndex(({ balanceAfter }) => balanceAfter !== null)
  const closing = movements[newest]?.balanceAfter ?? null
  const firstBalance = movements[oldest]?.balanceAfter ?? null
  if (closing === null || firstBalance === null) return null
  // A cancelled movement never changed the balance, while one in progress already did
  const amounts = movements.slice(newest, oldest + 1).map(({ status, amount }) => (STATUSES.get(status) === 'cancelled' ? 0 : amount))
  return { opening: firstBalance - (amounts.at(-1) ?? 0), closing, amounts }
}

/**
 * Recognizes the transfers with the bank, by their type.
 * @param movement - Any movement of Satispay.
 */
function findOwnTransfer(movement: Movement): OwnTransfer | null {
  return OWN_TRANSFERS.get(movement.type) ?? null
}
