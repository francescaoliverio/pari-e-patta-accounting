import { describe, expect, it } from 'vitest'
import { checkBalance } from '../../src/core/balance.ts'
import { readIngExport } from '../../src/core/sources/ing.ts'
import fixture from '../fixtures/ing.csv?raw'
import { importIng, importSatispay, ingFile, satispayFile } from '../support/files.ts'
import { inventMovements } from '../support/movements.ts'
import { createRandom } from '../support/random.ts'

describe('checkBalance', () => {
  it('matches the balances of an ING file, and shows what an unreadable row is missing', () => {
    const file = ingFile([], readIngExport(fixture))
    // The row that cannot be read is an expense of 9,99, which the closing balance does not count
    expect(checkBalance(file)).toEqual({ opening: 100_000, moved: 19_131, closing: 119_131, difference: 0 })
    const closing = file.balanceRows.map((row) => (row.kind === 'closing' ? { ...row, amount: row.amount - 999 } : row))
    expect(checkBalance({ ...file, balanceRows: closing })?.difference).toBe(-999)
  })

  it('cannot check an ING file without one of the two balances', () => {
    expect(checkBalance(ingFile([{}], { balanceRows: [{ line: 1, kind: 'opening', amount: 0 }] }))).toBeNull()
    expect(checkBalance(ingFile([{}], { balanceRows: [{ line: 1, kind: 'closing', amount: 0 }] }))).toBeNull()
  })

  it('goes from the oldest to the newest Satispay row with a balance', () => {
    const file = satispayFile([
      { amount: -999, balanceAfter: null, status: 'In corso' },
      { amount: -100, balanceAfter: 1500 },
      { amount: -300, balanceAfter: null, status: 'Annullato' },
      { amount: -400, balanceAfter: null, status: 'In corso' },
      { amount: -50, balanceAfter: null },
      { amount: 1050, balanceAfter: 2050 },
      { amount: -777, balanceAfter: null },
    ])
    expect(checkBalance(file)).toEqual({ opening: 1000, moved: 500, closing: 1500, difference: 0 })
  })

  it('does not count a cancelled movement, even if it has a balance', () => {
    const file = satispayFile([
      { amount: -100, balanceAfter: 900 },
      { amount: -300, balanceAfter: 1000, status: 'Annullato' },
    ])
    expect(checkBalance(file)).toEqual({ opening: 1000, moved: -100, closing: 900, difference: 0 })
  })

  it('works with a single balance, and gives up without any', () => {
    expect(checkBalance(satispayFile([{ amount: -100, balanceAfter: 0 }]))).toEqual({ opening: 100, moved: -100, closing: 0, difference: 0 })
    expect(checkBalance(satispayFile([{}]))).toBeNull()
    expect(checkBalance(satispayFile([]))).toBeNull()
  })

  it.each([1, 2, 3, 4, 5])('matches to the cent in generated files, with seed %i', (seed) => {
    const movements = inventMovements(createRandom(seed), 1000)
    for (const file of [importIng(movements, '1', 'A'), importSatispay(movements, '2', 'A')]) {
      expect(checkBalance(file)?.difference).toBe(0)
      const changed = file.movements.map((movement, index) => (index === 500 ? { ...movement, amount: movement.amount + 1, status: 'Approvato' } : movement))
      expect(checkBalance({ ...file, movements: changed })?.difference).not.toBe(0)
    }
  })
})
