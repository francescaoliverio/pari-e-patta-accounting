import { describe, expect, it } from 'vitest'
import { findExclusion } from '../../src/core/exclusions.ts'
import { listRows } from '../../src/core/movement.ts'
import { summarizeAccounts } from '../../src/core/summary.ts'
import { importIng, importSatispay, ingFile, satispayFile } from '../support/files.ts'
import { inventMovements } from '../support/movements.ts'
import { createRandom } from '../support/random.ts'

describe('summarizeAccounts', () => {
  it('adds up income, expenses and excluded movements of each account', () => {
    const files = [ingFile([{ amount: 1000 }, { amount: -300 }, { amount: 0 }]), satispayFile([{ amount: -50 }, { amount: -70 }], { holder: 'M' }), ingFile([{ amount: -1 }], { id: '3' })]
    const rows = listRows(files).map((row) => ({ ...row, reason: row.movement.amount === -70 ? ('by-hand' as const) : null }))
    expect(summarizeAccounts(rows)).toEqual([
      { holder: 'F', source: 'ing', income: { count: 1, cents: 1000 }, expenses: { count: 3, cents: -301 }, excluded: new Map() },
      { holder: 'M', source: 'satispay', income: { count: 0, cents: 0 }, expenses: { count: 1, cents: -50 }, excluded: new Map([['by-hand', { count: 1, cents: -70 }]]) },
    ])
  })

  it('counts every generated movement exactly once', () => {
    const movements = inventMovements(createRandom(4), 1000)
    const options = { names: ['Ada Neri'], texts: ['regalo'] }
    const rows = listRows([importIng(movements, '1', 'F'), importSatispay(movements, '2', 'M')]).map((row) => ({ ...row, reason: findExclusion(row, options) }))
    const totals = summarizeAccounts(rows).flatMap(({ income, expenses, excluded }) => [income, expenses, ...excluded.values()])
    expect(totals.reduce((sum, { count }) => sum + count, 0)).toBe(2000)
    expect(totals.reduce((sum, { cents }) => sum + cents, 0)).toBe(rows.reduce((sum, { movement }) => sum + movement.amount, 0))
  })
})
