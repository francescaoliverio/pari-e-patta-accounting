import { expect, it } from 'vitest'
import { isSameRow, type Row } from '../../src/core/row.ts'
import { listSessionRows } from '../../src/core/session-rows.ts'
import { startWith } from '../support/session.ts'
import { ingFile } from '../support/files.ts'

const [ROW] = listSessionRows(startWith([ingFile([{ name: 'Bar Sunny' }])]).session)
if (!ROW) throw new Error('Missing movement')

it.each<Partial<Row>>([
  { id: 'other' },
  { amount: 1 },
  { parts: 2 },
  { state: 'done' },
  { reason: 'by-hand' },
  { isLocked: true },
  { isDisputed: true },
  { answers: { ...ROW.answers, name: 'Other' } },
  { answers: { ...ROW.answers, category: 'Bar' } },
  { answers: { ...ROW.answers, owner: 'A' } },
  { answers: { ...ROW.answers, note: 'Pizza' } },
])('sees that a movement has changed: %o', (change) => {
  expect(isSameRow(ROW, { ...ROW, answers: { ...ROW.answers } })).toBe(true)
  expect(isSameRow(ROW, { ...ROW, ...change })).toBe(false)
})
