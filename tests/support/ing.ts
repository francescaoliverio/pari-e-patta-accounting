import type { InventedMovement } from './movements.ts'

export const ING_HEADER = 'DATA CONTABILE;DATA VALUTA;USCITE;ENTRATE;CAUSALE;DESCRIZIONE OPERAZIONE'

/** Written by the browser and not by the app, so that the two can be compared. */
const AMOUNT = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 2, signDisplay: 'always', useGrouping: 'always' })

/** The zeros in the control digits make this IBAN invalid on purpose. */
const IBAN = 'IT00X0000000000000000000000'

/** The `CAUSALE` and the sign of each kind of movement. */
const TYPES: Record<InventedMovement['kind'], { type: string; sign: 1 | -1 }> = {
  payment: { type: 'Pagamento Carta', sign: -1 },
  refund: { type: 'Pagamento Carta', sign: 1 },
  sent: { type: 'Bonifico In Uscita', sign: -1 },
  received: { type: 'Accredito Bonifico', sign: 1 },
  topUp: { type: 'Addebito Diretto', sign: -1 },
  savings: { type: 'Giroconto', sign: -1 },
}

/**
 * Writes the description the way ING does for each kind of movement.
 * @param movement - Invented movement.
 */
function describeMovement(movement: InventedMovement): string {
  const { kind, name, note } = movement
  const descriptions: Record<InventedMovement['kind'], string> = {
    payment: `Operazione carta ****0000 presso ${name} - Transazione C-less`,
    refund: `Storno carta ****0000 presso ${name}`,
    sent: `Bonifico A favore di ${name} IBAN beneficiario ${IBAN} Note: ${note}`,
    received: `Anagrafica Ordinante ${name} Note: ${note}`,
    topUp: "Creditor id. IT00ZZZ01 Satispay Europe S.A. Id Mandato 01 Ricarica dell'app Satispay",
    savings: 'Giroconto verso conto deposito',
  }
  return descriptions[kind]
}

/**
 * Gives the signed amount that ING shows for a movement.
 * @param movement - Invented movement.
 */
export function ingCents(movement: InventedMovement): number {
  return TYPES[movement.kind].sign * movement.cents + 0
}

/**
 * Writes a day the Italian way.
 * @param day - Any day, also with a single digit.
 */
function writeDay(day: Temporal.PlainDate): string {
  return `${String(day.day).padStart(2, '0')}/${String(day.month).padStart(2, '0')}/${day.year}`
}

/**
 * Writes movements as an ING export, between the two balance rows.
 * @param movements - Invented movements.
 * @param opening - Balance before the first movement, in cents.
 */
export function toIngExport(movements: readonly InventedMovement[], opening = 100_000): string {
  const closing = movements.reduce((sum, movement) => sum + ingCents(movement), opening)
  const lines = movements.map((movement) => {
    const { type, sign } = TYPES[movement.kind]
    const amount = AMOUNT.format((sign * movement.cents) / 100)
    // The bank records some movements a few days later
    const bookedOn = movement.day.add({ days: movement.cents % 4 })
    return [writeDay(bookedOn), writeDay(movement.day), sign < 0 ? amount : '', sign > 0 ? amount : '', type, describeMovement(movement)].join(';')
  })
  return [ING_HEADER, balanceLine(opening, 'Saldo iniziale'), ...lines, balanceLine(closing, 'Saldo finale'), ''].join('\r\n')
}

/**
 * Writes a balance row. An account in the red has its balance in the column of the expenses.
 * @param cents - Negative when the account is in the red.
 * @param description - `Saldo iniziale` or `Saldo finale`.
 */
function balanceLine(cents: number, description: string): string {
  const amount = AMOUNT.format(cents / 100)
  return ['01/01/2026', '', cents < 0 ? amount : '', cents < 0 ? '' : amount, '', description].join(';')
}
