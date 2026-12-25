import type { FileRow } from './movement.ts'
import { normalizeText } from './text.ts'

/** Transfers from other people, or from oneself. */
const ING_INCOMING_TRANSFERS = new Set(['Accredito Bonifico', 'Accredito Bonifico Estero'])

const ING_TYPES = new Set([...ING_INCOMING_TRANSFERS, 'Pagamento Carta', 'Bonifico In Uscita', 'Accredito Stipendio/Pensione', 'Addebito Diretto', 'Giroconto'])

/** Money that moves between the user's own accounts, or that is not a real income. */
const SATISPAY_INTERNAL_TYPES = new Set(['Dalla Banca', 'Verso la Banca', 'Deposito Risparmi', 'Prelievo Risparmi', 'Deposito Investimento', 'Prelievo Investimento', 'Cashback', 'Punti'])

const SATISPAY_PERSON_TYPES = new Set(['a una Persona', 'da una Persona'])

const SATISPAY_TYPES = new Set([...SATISPAY_INTERNAL_TYPES, ...SATISPAY_PERSON_TYPES, 'a un Negozio', 'Rimborso', 'PagoPA', 'Carta Regalo', 'Regalo Ricevuto'])

/** `null` is the status of ING, which has none. */
const FINAL_STATUSES = new Set([null, 'Approvato'])
const WAITING_OR_CANCELLED = new Set<string | null>(['In corso', 'Annullato'])

/**
 * Tells whether the money really moved.
 * @param row - Movement of any source.
 */
export function isApproved(row: FileRow): boolean {
  return FINAL_STATUSES.has(row.movement.status)
}

/**
 * Tells whether the movement is waiting or was cancelled. An unknown status is neither this nor approved.
 * @param row - Movement of any source.
 */
export function isWaitingOrCancelled(row: FileRow): boolean {
  return WAITING_OR_CANCELLED.has(row.movement.status)
}

/**
 * Tells whether the app knows what the type and the status mean. If it does not, the user must look at the movement.
 * @param row - Movement of any source.
 */
export function isKnownKind(row: FileRow): boolean {
  const types = row.file.source === 'ing' ? ING_TYPES : SATISPAY_TYPES
  return types.has(row.movement.type) && isKnownStatus(row)
}

/**
 * Tells whether the app knows what the status means.
 * @param row - Movement of any source.
 */
export function isKnownStatus(row: FileRow): boolean {
  return isApproved(row) || isWaitingOrCancelled(row)
}

/**
 * Tells whether the movement is a transfer that can be to or from a person.
 * @param row - Movement of any source.
 */
export function isPersonTransfer(row: FileRow): boolean {
  const { type } = row.movement
  return row.file.source === 'ing' ? type === 'Bonifico In Uscita' || ING_INCOMING_TRANSFERS.has(type) : SATISPAY_PERSON_TYPES.has(type)
}

/**
 * Tells whether the bank sent money to Satispay.
 * @param row - Movement of any source.
 */
export function isTopUpFromBank(row: FileRow): boolean {
  const { file, movement } = row
  return (
    file.source === 'ing' &&
    movement.type === 'Addebito Diretto' &&
    normalizeText(movement.name) === 'satispay europe s.a.' &&
    normalizeText(movement.description).includes("ricarica dell'app satispay")
  )
}

/**
 * Tells whether the bank received money from Satispay.
 * @param row - Movement of any source.
 */
export function isWithdrawalToBank(row: FileRow): boolean {
  const { file, movement } = row
  return file.source === 'ing' && ING_INCOMING_TRANSFERS.has(movement.type) && /^satispay\b/.test(normalizeText(movement.name))
}

/**
 * Tells whether the money only moved between accounts, savings and investments, or is cashback or points.
 * @param row - Movement of any source.
 */
export function isInternal(row: FileRow): boolean {
  if (row.file.source === 'ing') return isTopUpFromBank(row) || isWithdrawalToBank(row)
  const { type, name } = row.movement
  return SATISPAY_INTERNAL_TYPES.has(type) || (type === 'Rimborso' && normalizeText(name).includes('cashback'))
}
