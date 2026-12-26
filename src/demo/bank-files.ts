import type { SheetRow } from '../core/sheet.ts'

/** Every name, amount and code here is invented. The zeros in the control digits make the IBANs invalid on purpose. */

/** November of Alice, as ING exports it. */
export const ING_ALICE = `DATA CONTABILE;DATA VALUTA;USCITE;ENTRATE;CAUSALE;DESCRIZIONE OPERAZIONE
01/11/2026;;;+1.850,00;;Saldo iniziale
03/11/2026;02/11/2026;-46,30;;Pagamento Carta;Operazione carta ****0000 del 02/11/2026 presso MARKET 24 - Transazione C-less
03/11/2026;03/11/2026;-720,00;;Bonifico In Uscita;Bonifico A favore di Diane Doe IBAN beneficiario IT00X0000000000000000000000 Note: monthly rent
05/11/2026;05/11/2026;-50,00;;Addebito Diretto;Creditor id. IT00ZZZ0000000000000001 Satispay Europe S.A. Id Mandato 0001 Ricarica dell'app Satispay
09/11/2026;06/11/2026;-7,40;;Pagamento Carta;Operazione carta ****0000 del 06/11/2026 presso BAR TURIN - Transazione C-less
10/11/2026;09/11/2026;-68,20;;Addebito Diretto;Creditor id. IT00ZZZ0000000000000002 Bright Light SPA Id Mandato 0002 Electricity bill
13/11/2026;12/11/2026;-24,90;;Pagamento Carta;Operazione carta ****0000 del 12/11/2026 presso LITTLE BOOKSHOP
16/11/2026;14/11/2026;-18,00;;Pagamento Carta;Operazione carta ****0000 del 14/11/2026 presso SumUp *FLOWER CORNER - Transazione C-less
19/11/2026;18/11/2026;-38,75;;Pagamento Carta;Operazione carta ****0000 del 18/11/2026 presso MARKET 24 - Transazione C-less
20/11/2026;20/11/2026;;+30,00;Accredito Bonifico;Anagrafica Ordinante Billie White Note: half of the dinner
25/11/2026;24/11/2026;-59,90;;Pagamento Carta;Operazione carta ****0000 del 24/11/2026 presso SHOP ONLINE
27/11/2026;27/11/2026;;+1.640,00;Accredito Stipendio/Pensione;Anagrafica Ordinante TEMPO STUDIO SRL Note: November salary
30/11/2026;28/11/2026;;+19,90;Pagamento Carta;Storno carta ****0000 del 28/11/2026 presso SHOP ONLINE
30/11/2026;;;+2.506,45;;Saldo finale
`

/** November of Billie, as ING exports it. */
export const ING_BILLIE = `DATA CONTABILE;DATA VALUTA;USCITE;ENTRATE;CAUSALE;DESCRIZIONE OPERAZIONE
01/11/2026;;;+980,00;;Saldo iniziale
04/11/2026;03/11/2026;-52,15;;Pagamento Carta;Operazione carta ****0000 del 03/11/2026 presso MARKET 24 - Transazione C-less
09/11/2026;07/11/2026;-39,00;;Pagamento Carta;Operazione carta ****0000 del 07/11/2026 presso CITY BUS
10/11/2026;10/11/2026;-40,00;;Addebito Diretto;Creditor id. IT00ZZZ0000000000000001 Satispay Europe S.A. Id Mandato 0003 Ricarica dell'app Satispay
16/11/2026;15/11/2026;-33,50;;Pagamento Carta;Operazione carta ****0000 del 15/11/2026 presso HAMMER AND NAILS SRL - Transazione C-less
20/11/2026;20/11/2026;-30,00;;Bonifico In Uscita;Bonifico A favore di Alice Black IBAN beneficiario IT00X0000000000000000000000 Note: half of the dinner
24/11/2026;23/11/2026;-12,80;;Pagamento Carta;Operazione carta ****0000 del 23/11/2026 presso GREEN PHARMACY - Transazione C-less
27/11/2026;27/11/2026;;+1.480,00;Accredito Stipendio/Pensione;Anagrafica Ordinante BLUE DOOR THEATRE Note: November salary
30/11/2026;;;+2.252,55;;Saldo finale
`

/** Movement of Satispay: day of November, name, note, euros, type, status, and balance after it when there is one. */
type Line = readonly [day: number, name: string, note: string, amount: number, type: string, status: string, balance: number | null]

/** The first day of November 2026, counted like a spreadsheet does. */
const FIRST_DAY = 46_327

const HEADER = ['Data', 'Nome', 'Descrizione', 'Importo', 'Tipo', 'Stato', 'Disponibilità', 'Disponibilità dopo la transazione', 'ID transazione']

/** November of Alice in Satispay, from the newest like in its exports. */
const SATISPAY_LINES_ALICE: readonly Line[] = [
  [25, 'Claude Smith', 'pizza', 7, '👤 da una Persona', '✅ Approvato', 34.4],
  [17, 'Cinema Aurora', '', -9, '🏬 a un Negozio', '✅ Approvato', 27.4],
  [17, 'Cinema Aurora', '', -9, '🏬 a un Negozio', '❌ Annullato', null],
  [13, 'City Bus', '', -2, '🏬 a un Negozio', '✅ Approvato', 36.4],
  [8, 'Pizzeria Luna', 'pizza with friends', -28, '🏬 a un Negozio', '✅ Approvato', 38.4],
  [5, '', '', 50, '🏦 Dalla Banca', '✅ Approvato', 66.4],
  [4, 'Bar Turin', 'breakfast', -3.6, '🏬 a un Negozio', '✅ Approvato', 16.4],
]

/** November of Billie in Satispay. */
const SATISPAY_LINES_BILLIE: readonly Line[] = [
  [29, 'Bar Turin', '', -4.8, '🏬 a un Negozio', '✅ Approvato', 41.8],
  [22, 'Cashback', '', 0.5, '🎁 Cashback', '✅ Approvato', 46.6],
  [19, 'Ice Cream Corner', '', -6.5, '🏬 a un Negozio', '✅ Approvato', 46.1],
  [10, '', '', 40, '🏦 Dalla Banca', '✅ Approvato', 52.6],
  [4, 'Bar Turin', '', -2.4, '🏬 a un Negozio', '✅ Approvato', 12.6],
]

/**
 * Gives some movements the shape of the rows of a sheet, under the header of the export.
 * @param lines - From the newest to the oldest.
 * @param prefix - Start of the ids, that are different for each account.
 */
function toSheet(lines: readonly Line[], prefix: string): SheetRow[] {
  const rows = lines.map(([day, name, note, amount, type, status, balance], index) => [FIRST_DAY + day - 1, name, note, amount, type, status, null, balance, `${prefix}-${index + 1}`])
  return [HEADER, ...rows].map((values, index) => ({
    line: index + 1,
    cells: new Map(values.flatMap((value, column) => (value === null || value === '' ? [] : [[String.fromCodePoint(65 + column), value] as const]))),
  }))
}

export const SATISPAY_ALICE = toSheet(SATISPAY_LINES_ALICE, 'alice')
export const SATISPAY_BILLIE = toSheet(SATISPAY_LINES_BILLIE, 'billie')
