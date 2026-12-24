import { dayFromSerial } from './day.ts'
import { FileError } from './file-error.ts'
import { amountFromNumber } from './money.ts'
import type { ImportedRows, Movement, UnreadableRow } from './movement.ts'
import type { SheetRow } from './sheet.ts'

const HEADERS = {
  date: 'Data',
  name: 'Nome',
  note: 'Descrizione',
  amount: 'Importo',
  type: 'Tipo',
  status: 'Stato',
  balance: 'Disponibilità dopo la transazione',
}

/** Letter of the column of each value. */
type Columns = Record<keyof typeof HEADERS | 'id', string>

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
    date: find(HEADERS.date),
    name: find(HEADERS.name),
    note: find(HEADERS.note),
    amount: find(HEADERS.amount),
    type: find(HEADERS.type),
    status: find(HEADERS.status),
    balance: find(HEADERS.balance),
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
  if (balanceAfter === null && text('balance') !== '') return { line, reason: `${HEADERS.balance} is not a number of whole cents`, text: content }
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
