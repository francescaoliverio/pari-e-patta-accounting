import { expect, it } from 'vitest'
import { listSessionRows } from '../../src/core/session-rows.ts'
import { describeRow, showAmount } from '../../src/ui/labels.ts'
import { ingFile } from '../support/files.ts'
import { run, startWith } from '../support/session.ts'

it.each([
  [1899, '€18.99'],
  [-680, '−€6.80'],
  [120_000, '€1,200.00'],
  [-123_456_789, '−€1,234,567.89'],
  [0, '€0.00'],
  [-1, '−€0.01'],
])('writes %i cents as %s', (cents, text) => {
  expect(showAmount(cents)).toBe(text)
})

it('gives different names to the controls of two parts', () => {
  const start = startWith([ingFile([{ name: 'Bar Sunny', date: Temporal.PlainDate.from('2026-12-01'), amount: -500 }])])
  const [row] = listSessionRows(start.session)
  const { session } = run(start, { type: 'split', movementId: row?.id ?? '', others: [-200] })
  expect(listSessionRows(session).map(describeRow)).toEqual(['Bar Sunny, 01/12, part 1', 'Bar Sunny, 01/12, part 2'])
})
