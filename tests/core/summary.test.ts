import { describe, expect, it } from 'vitest'
import { findExclusion } from '../../src/core/exclusions.ts'
import { listRows } from '../../src/core/movement.ts'
import { listSessionRows } from '../../src/core/session-rows.ts'
import { summarizeAccounts } from '../../src/core/summary.ts'
import { importIng, importSatispay, ingFile, satispayFile } from '../support/files.ts'
import { inventMovements } from '../support/movements.ts'
import { createRandom } from '../support/random.ts'
import { run, startWith } from '../support/session.ts'

describe('summarizeAccounts', () => {
  it('adds up money in, money out and excluded movements of each account', () => {
    const files = [
      ingFile([{ amount: 1000 }, { amount: -300 }, { amount: 0 }]),
      satispayFile([{ amount: -50 }, { amount: -70 }], { holder: 'M' }),
      ingFile([{ amount: -1 }], { id: '3' }),
      satispayFile([{ amount: 7 }], { id: '4' }),
    ]
    const rows = listRows(files).map((row) => ({ ...row, movementId: row.id, amount: row.movement.amount, reason: row.movement.amount === -70 ? ('by-hand' as const) : null }))
    expect(summarizeAccounts(rows)).toEqual([
      { holder: 'F', source: 'ing', moneyIn: { count: 1, cents: 1000 }, moneyOut: { count: 3, cents: -301 }, excluded: new Map() },
      { holder: 'M', source: 'satispay', moneyIn: { count: 0, cents: 0 }, moneyOut: { count: 1, cents: -50 }, excluded: new Map([['by-hand', { count: 1, cents: -70 }]]) },
      { holder: 'F', source: 'satispay', moneyIn: { count: 1, cents: 7 }, moneyOut: { count: 0, cents: 0 }, excluded: new Map() },
    ])
  })

  it('counts a split movement once, with the amounts of its parts', () => {
    const history = run(startWith([ingFile([{ amount: -100 }])]), { type: 'split', movementId: '1:2', others: [-40] })
    expect(summarizeAccounts(listSessionRows(history.session))[0]?.moneyOut).toEqual({ count: 1, cents: -100 })
  })

  it('counts every generated movement exactly once', () => {
    const movements = inventMovements(createRandom(4), 1000)
    const options = { names: ['Alice Black'], texts: ['regalo'] }
    const rows = listRows([importIng(movements, '1', 'F'), importSatispay(movements, '2', 'M')]).map((row) => ({
      ...row,
      movementId: row.id,
      amount: row.movement.amount,
      reason: findExclusion(row, options),
    }))
    const totals = summarizeAccounts(rows).flatMap(({ moneyIn, moneyOut, excluded }) => [moneyIn, moneyOut, ...excluded.values()])
    expect(totals.reduce((sum, { count }) => sum + count, 0)).toBe(2000)
    expect(totals.reduce((sum, { cents }) => sum + cents, 0)).toBe(rows.reduce((sum, { movement }) => sum + movement.amount, 0))
  })
})
