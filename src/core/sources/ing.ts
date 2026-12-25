import { parseDay } from '../day.ts'
import { FileError } from '../file-error.ts'
import { parseAmount } from '../money.ts'
import type { BalanceRow, ImportedRows, Movement, UnreadableRow } from '../movement.ts'
import { normalizeText } from '../text.ts'
import type { BalanceFacts, OwnTransfer, SourceFacts } from './source.ts'

/** Columns of the export, in their order. */
const COLUMNS = ['DATA CONTABILE', 'DATA VALUTA', 'USCITE', 'ENTRATE', 'CAUSALE', 'DESCRIZIONE OPERAZIONE'] as const

const HEADER = COLUMNS.join(';')

const BALANCE_KINDS = new Map<string, BalanceRow['kind']>([
  ['Saldo iniziale', 'opening'],
  ['Saldo finale', 'closing'],
])

const INCOMING_TRANSFER = /Anagrafica Ordinante (?<name>.*?)(?:\bNote:|$)/

/** Where the name is, for each `CAUSALE` that has one. The name can be empty, or the search would go on and take the words after it. */
const NAME_PATTERNS = new Map([
  ['Pagamento Carta', /presso (?<name>.*?)(?:- Transazione C-less)?$/],
  ['Bonifico In Uscita', /A favore di (?<name>.*?)\bIBAN beneficiario/],
  ['Accredito Bonifico', INCOMING_TRANSFER],
  ['Accredito Bonifico Estero', INCOMING_TRANSFER],
  ['Accredito Stipendio/Pensione', INCOMING_TRANSFER],
  ['Addebito Diretto', /Creditor id\. \S+ (?<name>.*?)\bId Mandato/],
])

/** Transfers from other people, or from oneself. */
const INCOMING_TRANSFERS = new Set(['Accredito Bonifico', 'Accredito Bonifico Estero'])

const EXAMPLE_VALUES: Record<(typeof COLUMNS)[number], string> = {
  'DATA CONTABILE': '03/12/2026',
  'DATA VALUTA': '01/12/2026',
  USCITE: '-3,55',
  ENTRATE: '',
  CAUSALE: 'Pagamento Carta',
  'DESCRIZIONE OPERAZIONE': 'Operazione carta ****0000 presso Bar Turin',
}

export const ING: SourceFacts = {
  label: 'ING',
  fileType: '.csv',
  hint: 'The columns are separated by semicolons, in this order.',
  example: COLUMNS.map((column) => ({ column, value: EXAMPLE_VALUES[column] })),
  types: new Set([...INCOMING_TRANSFERS, 'Pagamento Carta', 'Bonifico In Uscita', 'Accredito Stipendio/Pensione', 'Addebito Diretto', 'Giroconto']),
  personTypes: new Set([...INCOMING_TRANSFERS, 'Bonifico In Uscita']),
  statuses: new Map([[null, 'approved']]),
  hasIds: false,
  findOwnTransfer,
  readBalance,
}

/**
 * Tells whether a text is an ING export, from its first line.
 * @param text - Content of the file.
 */
export function isIngExport(text: string): boolean {
  return text.split('\n', 1)[0]?.trim() === HEADER
}

/**
 * Reads an ING export. Rows that cannot be read are listed with the reason, and empty lines are skipped.
 * @param text - Content of the CSV file.
 */
export function readIngExport(text: string): ImportedRows {
  if (!isIngExport(text)) throw new FileError(`This is not an ING export: the first line should be ${HEADER}`)
  const rows: ImportedRows = { movements: [], balanceRows: [], unreadable: [] }
  for (const [index, content] of text.split(/\r?\n/).entries()) {
    if (index === 0 || content.trim() === '') continue
    const row = readRow(content, index + 1)
    if ('reason' in row) rows.unreadable.push(row)
    else if (!('kind' in row)) rows.movements.push(row)
    else if (rows.balanceRows.some(({ kind }) => kind === row.kind)) rows.unreadable.push({ line: row.line, reason: `The file has more than one ${row.kind} balance`, text: content })
    else rows.balanceRows.push(row)
  }
  return rows
}

/**
 * Reads one line, which is a movement, a balance or something that cannot be read.
 * @param text - Content of the line.
 * @param line - Line number.
 */
function readRow(text: string, line: number): Movement | BalanceRow | UnreadableRow {
  const columns = splitColumns(text)
  if (!columns) return { line, reason: 'Some columns are missing', text }
  const { bookedText, dateText, outgoing, incoming, type, description } = columns

  const amount = readAmount(outgoing, incoming)
  if (amount === null) return { line, reason: 'The amount is missing, in the wrong column or not a number', text }
  const bookedOn = parseDay(bookedText)
  if (!bookedOn) return { line, reason: 'DATA CONTABILE is not a day', text }

  const kind = BALANCE_KINDS.get(description)
  if (kind && dateText === '' && type === '') return { line, kind, amount }

  const date = parseDay(dateText)
  if (!date) return { line, reason: 'DATA VALUTA is not a day', text }
  return { line, date, bookedOn, name: findName(type, description), amount, type, status: null, note: findNote(description), description, externalId: null, balanceAfter: null }
}

/**
 * Splits a line into its six columns. Returns `null` if there are fewer.
 * @param text - Content of the line.
 */
function splitColumns(text: string) {
  const [bookedText = '', dateText = '', outgoing = '', incoming = '', type = '', ...rest] = text.split(';')
  if (rest.length === 0) return null
  // The description is the last column, so any other `;` belongs to it
  return { bookedText, dateText: dateText.trim(), outgoing: outgoing.trim(), incoming: incoming.trim(), type: type.trim(), description: rest.join(';').trim() }
}

/**
 * Reads the amount, which is in one of two columns: negative if it goes out, positive if it comes in.
 * @param outgoing - Text of `USCITE`.
 * @param incoming - Text of `ENTRATE`.
 */
function readAmount(outgoing: string, incoming: string): number | null {
  const isOutgoing = outgoing !== ''
  if (isOutgoing && incoming !== '') return null
  const amount = parseAmount(isOutgoing ? outgoing : incoming)
  if (amount === null) return null
  const hasWrongSign = isOutgoing ? amount > 0 : amount < 0
  return hasWrongSign ? null : amount
}

/**
 * Finds the shop or the person in the description. Returns an empty text if the type is unknown or the description has another shape.
 * @param type - Text of `CAUSALE`.
 * @param description - Text of `DESCRIZIONE OPERAZIONE`.
 */
function findName(type: string, description: string): string {
  return NAME_PATTERNS.get(type)?.exec(description)?.groups?.['name']?.trim() ?? ''
}

/**
 * Finds what the bank writes after `Note:`, or an empty text.
 * @param description - Text of `DESCRIZIONE OPERAZIONE`.
 */
function findNote(description: string): string {
  return /(?:^| )Note:(?<note>.*)$/.exec(description)?.groups?.['note']?.trim() ?? ''
}

/**
 * Finds the two balances, that ING writes in their own rows.
 * @param rows - Rows of a file, with at most one balance of each kind.
 */
function readBalance(rows: ImportedRows): BalanceFacts | null {
  const { balanceRows, movements } = rows
  const opening = balanceRows.find(({ kind }) => kind === 'opening')
  const closing = balanceRows.find(({ kind }) => kind === 'closing')
  return opening && closing ? { opening: opening.amount, closing: closing.amount, amounts: movements.map(({ amount }) => amount) } : null
}

/**
 * Recognizes the transfers with Satispay, by who sends or receives the money.
 * @param movement - Any movement of ING.
 */
function findOwnTransfer(movement: Movement): OwnTransfer | null {
  const { type, name, description } = movement
  const isTopUp = type === 'Addebito Diretto' && normalizeText(name) === 'satispay europe s.a.' && normalizeText(description).includes("ricarica dell'app satispay")
  if (isTopUp) return 'top-up'
  return INCOMING_TRANSFERS.has(type) && /^satispay\b/.test(normalizeText(name)) ? 'withdrawal' : null
}
