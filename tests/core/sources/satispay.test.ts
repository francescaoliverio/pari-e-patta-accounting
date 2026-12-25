import { describe, expect, it } from 'vitest'
import { FileError } from '../../../src/core/file-error.ts'
import { readSatispayExport } from '../../../src/core/sources/satispay.ts'
import { inventMovements } from '../../support/movements.ts'
import { createRandom } from '../../support/random.ts'
import { SATISPAY_HEADER, satispayCents, toSatispayTable, toSheetRows, type Table } from '../../support/satispay.ts'

const ROW = [46_054.75, 'Bar Turin', 'dinner', -12.34, '🏬 a un Negozio', '✅ Approvato', 100, 87.66, 'id-1']

/** Reads a sheet with the usual header and the given rows. */
const readTable = (...rows: Table) => readSatispayExport(toSheetRows([SATISPAY_HEADER, ...rows]))

/** Copies the usual row with another value in one column. */
const rowWith = (column: string, value: string | number | null) => ROW.map((current, index) => (SATISPAY_HEADER[index] === column ? value : current))

describe('readSatispayExport', () => {
  it('reads a movement', () => {
    const { movements, unreadable } = readTable(ROW)
    expect(unreadable).toEqual([])
    expect(movements).toEqual([
      {
        line: 2,
        date: Temporal.PlainDate.from('2026-02-01'),
        bookedOn: null,
        name: 'Bar Turin',
        amount: -1234,
        type: 'a un Negozio',
        status: 'Approvato',
        note: 'dinner',
        description: '',
        externalId: 'id-1',
        balanceAfter: 8766,
      },
    ])
  })

  it.each([
    ['✔️ Approvato', 'Approvato'],
    ['✔ Approvato', 'Approvato'],
    ['ℹ️  In corso', 'In corso'],
    ['👨‍👩‍👧 Annullato', 'Annullato'],
    ['Approvato', 'Approvato'],
    ['New Status', 'New Status'],
    ['❓', '❓'],
    [null, ''],
  ])('reads the status %j as %j', (value, status) => {
    expect(readTable(rowWith('Stato', value)).movements[0]?.status).toBe(status)
  })

  it('keeps a row without name, note, type and balance', () => {
    const row = [46_054, null, null, 5, null, '✅ Approvato', null, null, 'id-1']
    expect(readTable(row).movements).toMatchObject([{ name: '', note: '', type: '', amount: 500, balanceAfter: null }])
  })

  it('reads names and ids that the file saves as numbers', () => {
    expect(readTable(rowWith('Nome', 1898)).movements[0]?.name).toBe('1898')
    expect(readTable(rowWith('ID transazione', 12)).movements[0]?.externalId).toBe('12')
  })

  it.each([
    ['Data', '01/02/2026', 'Data'],
    ['Data', null, 'Data'],
    ['Importo', '-12,34', 'Importo'],
    ['Importo', null, 'Importo'],
    ['Importo', 1.005, 'Importo'],
    ['ID transazione', null, 'ID'],
    ['ID transazione', 2 ** 60, 'ID'],
    ['Importo', '-12.34', 'Importo'],
    ['Disponibilità dopo la transazione', '87,66', 'Disponibilità'],
    ['Disponibilità dopo la transazione', 87.665, 'Disponibilità'],
  ])('lists a row whose %s is %j as unreadable, with its line and its text', (column, value, reason) => {
    const { movements, unreadable } = readTable(ROW, rowWith(column, value))
    expect(movements).toHaveLength(1)
    expect(unreadable).toEqual([{ line: 3, reason: expect.stringContaining(reason), text: expect.stringContaining('Bar Turin') }])
  })

  it('skips empty rows without changing the line numbers', () => {
    const { movements, unreadable } = readTable([], ROW)
    expect(movements.map(({ line }) => line)).toEqual([3])
    expect(unreadable).toEqual([])
  })

  it('finds the columns in any order, with letters and accents written separately', () => {
    const order = [8, 3, 0, 1, 2, 7, 6, 5, 4]
    /** Moves the values of a row to the new order. */
    const reorder = (values: Table[number]) => order.map((index) => values[index] ?? null)
    const header = reorder(SATISPAY_HEADER).map((title) => String(title).normalize('NFD'))
    const [movement] = readSatispayExport(toSheetRows([header, reorder(ROW)])).movements
    expect(movement).toEqual(readTable(ROW).movements[0])
  })

  it.each(['Data', 'Importo', 'Stato', 'Disponibilità dopo la transazione', 'ID transazione'])('refuses a sheet without the column %s', (column) => {
    const header = SATISPAY_HEADER.map((title) => (title === column ? null : title))
    expect(() => readSatispayExport(toSheetRows([header, ROW]))).toThrow(FileError)
  })

  it('accepts spaces around headers, names and labels', () => {
    const header = SATISPAY_HEADER.map((title) => ` ${title} `)
    const row = ROW.map((value) => (typeof value === 'string' ? ` ${value} ` : value))
    expect(readSatispayExport(toSheetRows([header, row]))).toEqual(readTable(ROW))
  })

  it('refuses a sheet with the same column twice', () => {
    expect(() =>
      readSatispayExport(
        toSheetRows([
          [...SATISPAY_HEADER, 'Importo'],
          [...ROW, -99],
        ]),
      ),
    ).toThrow('twice')
  })

  it('refuses an empty sheet', () => {
    expect(() => readSatispayExport([])).toThrow(FileError)
  })

  it.each([1, 2, 3, 4, 5])('finds every movement of a generated file, with seed %i', (seed) => {
    const invented = inventMovements(createRandom(seed), 1000)
    const { movements, unreadable } = readSatispayExport(toSheetRows(toSatispayTable(invented)))
    expect(unreadable).toEqual([])
    const found = new Map(movements.map(({ externalId, date, amount, name, note }) => [externalId, [date.toString(), amount, name, note]]))
    expect(found).toEqual(new Map(invented.map((movement, index) => [`id-${index}`, [movement.day.toString(), satispayCents(movement), movement.name, movement.note]])))
  })
})
