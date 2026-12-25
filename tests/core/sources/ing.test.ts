import { describe, expect, it } from 'vitest'
import { FileError } from '../../../src/core/file-error.ts'
import { isIngExport, readIngExport } from '../../../src/core/sources/ing.ts'
import fixture from '../../fixtures/ing.csv?raw'
import { ING_HEADER, ingCents, toIngExport } from '../../support/ing.ts'
import { inventMovements } from '../../support/movements.ts'
import { createRandom } from '../../support/random.ts'

/** Reads the given lines under a correct header. */
const readLines = (...lines: string[]) => readIngExport([ING_HEADER, ...lines].join('\r\n'))

/** Reads the description of a single movement of the given type. */
const readDescription = (type: string, description: string) => readLines(`02/02/2026;01/02/2026;-1,00;;${type};${description}`).movements[0]

describe('readIngExport', () => {
  it('reads every row of a file with Windows line endings', () => {
    expect(fixture).toContain('\r\n')
    const { movements, balanceRows, unreadable } = readIngExport(fixture)
    expect(balanceRows).toEqual([
      { line: 2, kind: 'opening', amount: 100_000 },
      { line: 15, kind: 'closing', amount: 119_131 },
    ])
    expect(unreadable).toEqual([{ line: 13, reason: 'DATA VALUTA is not a day', text: expect.stringContaining('Wrong Day') }])
    expect(movements.map(({ line, date, name, amount, note }) => [line, date.toString(), name, amount, note])).toEqual([
      [3, '2026-01-30', 'MARKET 24', -5839, ''],
      [4, '2026-02-01', 'Bar Turin', -120, ''],
      [5, '2026-02-01', 'Bar Turin', -120, ''],
      [6, '2026-02-03', 'Claude Smith', -65_000, 'rent; February'],
      [7, '2026-02-04', 'INVENTED COMPANY SRL', 103_500, 'January salary'],
      [8, '2026-02-05', 'Billie White', 2000, 'dinner'],
      [9, '2026-02-05', 'Zoé Dupont', 3000, ''],
      [10, '2026-02-06', 'Satispay Europe S.A.', -5000, ''],
      [11, '2026-02-07', 'Bright Light SPA', -2990, ''],
      [12, '2026-02-10', '', -10_000, ''],
      [14, '2026-02-10', '', -300, ''],
    ])
    expect(movements[0]?.bookedOn?.toString()).toBe('2026-02-02')
  })

  it('accepts a file without the last line break, and skips empty lines without changing the line numbers', () => {
    const { movements, unreadable } = readLines('', '02/02/2026;01/02/2026;-1,00;;Giroconto;x', '  ')
    expect(movements.map(({ line }) => line)).toEqual([3])
    expect(unreadable).toEqual([])
  })

  it.each([
    ['no amount', '02/02/2026;01/02/2026;;;Giroconto;x', 'The amount is missing, in the wrong column or not a number'],
    ['two amounts', '02/02/2026;01/02/2026;-1,00;+1,00;Giroconto;x', 'The amount is missing, in the wrong column or not a number'],
    ['an expense without the minus sign', '02/02/2026;01/02/2026;1,00;;Giroconto;x', 'The amount is missing, in the wrong column or not a number'],
    ['an income with the minus sign', '02/02/2026;01/02/2026;;-1,00;Giroconto;x', 'The amount is missing, in the wrong column or not a number'],
    ['an English amount', '02/02/2026;01/02/2026;-1.50;;Giroconto;x', 'The amount is missing, in the wrong column or not a number'],
    ['no recording day', ';01/02/2026;-1,00;;Giroconto;x', 'DATA CONTABILE is not a day'],
    ['no value day', '02/02/2026;;-1,00;;Giroconto;x', 'DATA VALUTA is not a day'],
    ['missing columns', '02/02/2026;01/02/2026;-1,00;;Giroconto', 'Some columns are missing'],
    ['a second header', ING_HEADER, 'The amount is missing, in the wrong column or not a number'],
    ['a balance without amount', '02/02/2026;;;;;Saldo finale', 'The amount is missing, in the wrong column or not a number'],
  ])('lists a row with %s as unreadable, with its line, its text and the reason', (_, line, reason) => {
    const { movements, balanceRows, unreadable } = readLines('02/02/2026;01/02/2026;-1,00;;Giroconto;x', line)
    expect(movements).toHaveLength(1)
    expect(balanceRows).toEqual([])
    expect(unreadable).toEqual([{ line: 3, reason, text: line }])
  })

  it('keeps the first balance of each kind and reports the others', () => {
    const { balanceRows, unreadable } = readLines('01/02/2026;;;+1,00;;Saldo iniziale', '01/02/2026;;;+2,00;;Saldo iniziale')
    expect(balanceRows).toEqual([{ line: 2, kind: 'opening', amount: 100 }])
    expect(unreadable).toEqual([{ line: 3, reason: expect.stringContaining('opening'), text: '01/02/2026;;;+2,00;;Saldo iniziale' }])
  })

  it('reads the balance of an account in the red', () => {
    expect(readLines('01/02/2026;;-10,50;;;Saldo iniziale').balanceRows).toEqual([{ line: 2, kind: 'opening', amount: -1050 }])
  })

  it('does not take a movement for a balance because of its description', () => {
    expect(readDescription('Giroconto', 'Saldo finale')?.amount).toBe(-100)
    expect(readDescription('', 'Saldo finale')?.amount).toBe(-100)
    expect(readLines('02/02/2026;;-1,00;;Giroconto;Saldo finale').unreadable).toHaveLength(1)
  })

  it.each([
    ['Pagamento Carta', 'Carta presso Bar presso the station - Transazione C-less', 'Bar presso the station'],
    ['Pagamento Carta', 'Carta presso Shop; Online', 'Shop; Online'],
    ['Pagamento Carta', 'Card without a shop', ''],
    ['Bonifico In Uscita', 'A favore di Alice Black IBAN beneficiario IT00 Note: A favore di Billie IBAN beneficiario', 'Alice Black'],
    ['Bonifico In Uscita', 'A favore di Alice Black', ''],
    ['Accredito Bonifico', 'Anagrafica Ordinante Alice Black', 'Alice Black'],
    ['Accredito Bonifico', 'Anagrafica Ordinante Alice Black Note:', 'Alice Black'],
    ['Addebito Diretto', 'Creditor id. X1 Bright Light SPA Id Mandato 2 Rif. other nome', 'Bright Light SPA'],
    ['Never Seen Type', 'Carta presso Bar Turin', ''],
    ['Pagamento Carta', 'Carta presso Bar - Porto', 'Bar - Porto'],
    ['Pagamento Carta', 'Carta presso  - Transazione C-less', ''],
    ['Accredito Bonifico', 'Anagrafica Ordinante  Note: dinner', ''],
    ['Accredito Bonifico', 'Anagrafica Ordinante Note: dinner', ''],
    ['Bonifico In Uscita', 'A favore di  IBAN beneficiario IT00 Note: other IBAN beneficiario', ''],
    ['Addebito Diretto', 'Creditor id. X1 Id Mandato 2 Rif. y Id Mandato 3', ''],
    ['Addebito Diretto', 'Creditor id. X1 Bright Light SPA Id Mandato 2 Rif. y Id Mandato 3', 'Bright Light SPA'],
  ])('in %s finds the name in "%s"', (type, description, name) => {
    expect(readDescription(type, description)?.name).toBe(name)
  })

  it('keeps the type, the whole description and everything after the first note', () => {
    const description = 'Anagrafica Ordinante Alice Black Note: dinner Note: con Claude'
    expect(readDescription('Accredito Bonifico', description)).toMatchObject({ type: 'Accredito Bonifico', description, note: 'dinner Note: con Claude' })
  })

  it('reads the same movements when the lines end the Unix way', () => {
    expect(readIngExport(fixture.replaceAll('\r\n', '\n'))).toEqual(readIngExport(fixture))
  })

  it('refuses a file with another header', () => {
    expect(() => readIngExport(`${ING_HEADER};OTHER`)).toThrow(FileError)
    expect(() => readIngExport('Data;Nome;Importo\r\n01/02/2026;x;1')).toThrow(FileError)
    expect(() => readIngExport('')).toThrow(FileError)
    expect(isIngExport(fixture)).toBe(true)
    expect(isIngExport(`x${fixture}`)).toBe(false)
  })

  it.each([1, 2, 3, 4, 5])('finds every movement of a generated file, with seed %i', (seed) => {
    const invented = inventMovements(createRandom(seed), 1000)
    const { movements, balanceRows, unreadable } = readIngExport(toIngExport(invented))
    expect(unreadable).toEqual([])
    expect(balanceRows).toHaveLength(2)
    expect(movements.map(({ date, amount }) => [date.toString(), amount])).toEqual(invented.map((movement) => [movement.day.toString(), ingCents(movement)]))
    // Giroconto never says a name, and a top-up has the name of Satispay
    const fixedNames = new Map([
      ['topUp', 'Satispay Europe S.A.'],
      ['savings', ''],
    ])
    const named = invented.map(({ kind, name }) => fixedNames.get(kind) ?? name)
    expect(movements.map(({ name }) => name)).toEqual(named)
  })
})
