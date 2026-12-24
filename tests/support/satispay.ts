import type { SheetRow } from '../../src/core/sheet.ts'
import type { InventedMovement } from './movements.ts'

/** Values of a sheet by row and column, `null` for the empty cells. */
export type Table = (string | number | null)[][]

export const SATISPAY_HEADER = ['Data', 'Nome', 'Descrizione', 'Importo', 'Tipo', 'Stato', 'Disponibilità', 'Disponibilità dopo la transazione', 'ID transazione']

/** The type and the sign of each kind of movement. */
const TYPES: Record<InventedMovement['kind'], { type: string; sign: 1 | -1 }> = {
  payment: { type: '🏬 a un Negozio', sign: -1 },
  refund: { type: '↩️ Rimborso', sign: 1 },
  sent: { type: '👤 a una Persona', sign: -1 },
  received: { type: '👤 da una Persona', sign: 1 },
  topUp: { type: '🏦 Dalla Banca', sign: 1 },
  savings: { type: 'ℹ️ Deposito Risparmi', sign: -1 },
}

/**
 * Gives the signed amount that Satispay shows for a movement.
 * @param movement - Invented movement.
 */
export function satispayCents(movement: InventedMovement): number {
  return TYPES[movement.kind].sign * movement.cents + 0
}

/**
 * Chooses the status from the position, so that every file has a few movements that are not approved.
 * @param index - Position from the oldest.
 */
function statusAt(index: number): string {
  if (index % 11 === 3) return '❌ Annullato'
  return index % 13 === 5 ? '⏳ In corso' : '✅ Approvato'
}

/**
 * Writes movements as the sheet of a Satispay export, from newest to oldest. Like in the real ones, only approved rows have a balance, and some neighbors are swapped.
 * @param movements - Invented movements, from oldest to newest.
 * @param opening - Balance before the first movement, in cents.
 */
export function toSatispayTable(movements: readonly InventedMovement[], opening = 50_000): Table {
  let balance = opening
  const rows = movements.map((movement, index) => {
    const cents = satispayCents(movement)
    const status = statusAt(index)
    if (!status.endsWith('Annullato')) balance += cents
    const { day, name, note } = movement
    // Day 25569 is 1970-01-01, and the decimals are the time
    const serial = 25_569 + Temporal.PlainDate.from('1970-01-01').until(day).days + (index % 24) / 24
    const isApproved = status.endsWith('Approvato')
    return [serial, name, note === '' ? null : note, cents / 100, TYPES[movement.kind].type, status, null, isApproved ? balance / 100 : null, `id-${index}`]
  })
  for (let index = 20; index < rows.length - 20; index += 50) rows.splice(index, 2, ...rows.slice(index, index + 2).toReversed())
  return [SATISPAY_HEADER, ...rows.toReversed()]
}

/**
 * Gives a table the shape that the Excel reader produces.
 * @param table - Values, with the header on the first row.
 */
export function toSheetRows(table: Table): SheetRow[] {
  return table.map((values, index) => ({
    line: index + 1,
    cells: new Map(values.flatMap((value, column) => (value === null ? [] : [[String.fromCodePoint(65 + column), value]]))),
  }))
}
