import { expect, it } from 'vitest'
import { ING, readIngExport } from '../../../src/core/sources/ing.ts'
import { readSatispayExport, SATISPAY } from '../../../src/core/sources/satispay.ts'
import type { ExampleCell } from '../../../src/core/sources/source.ts'
import { toSheetRows } from '../../support/satispay.ts'

/** Takes the names of the columns, or their values. */
const list = (cells: readonly ExampleCell[], key: keyof ExampleCell) => cells.map((cell) => cell[key])

it('shows an ING movement that the app can read', () => {
  const { movements, unreadable } = readIngExport([list(ING.example, 'column'), list(ING.example, 'value')].map((cells) => cells.join(';')).join('\n'))
  expect(unreadable).toEqual([])
  expect(movements).toMatchObject([{ name: 'Bar Turin', amount: -355 }])
})

it('shows a Satispay movement that the app can read, once days and amounts are numbers', () => {
  const values = list(SATISPAY.example, 'value').map((value) => ({ '04/12/2026': 46_360, '-1,80': -1.8, '48,20': 48.2 })[value] ?? value)
  const { movements, unreadable } = readSatispayExport(toSheetRows([list(SATISPAY.example, 'column'), values]))
  expect(unreadable).toEqual([])
  expect(movements).toMatchObject([{ name: 'Bar Turin', amount: -180, note: 'breakfast', type: 'a un Negozio', status: 'Approvato' }])
  expect(movements[0]?.date.toString()).toBe('2026-12-04')
})
