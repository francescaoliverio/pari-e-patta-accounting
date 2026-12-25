import { describe, expect, it } from 'vitest'
import { exportRows } from '../../src/core/export.ts'
import type { Movement } from '../../src/core/movement.ts'
import { WHOLE_PERIOD } from '../../src/core/period.ts'
import type { Answers, Row } from '../../src/core/row.ts'
import { firstRow, ingFile } from '../support/files.ts'
import { SETTINGS } from '../support/session.ts'

const SHEET = { ...SETTINGS, incomeCategories: { always: ['Salary', 'Extra'], onlyPositive: ['Gifts'] } }

/** Makes a done row with ordinary answers. */
const doneRow = (movement: Partial<Movement>, answers: Partial<Answers> = {}, row: Partial<Row> = {}): Row => ({
  ...firstRow(ingFile([movement])),
  movementId: '1:2',
  part: 1,
  parts: 1,
  amount: movement.amount ?? -120,
  isLocked: true,
  isDisputed: false,
  answers: { name: 'Bar Turin', category: 'Bar', owner: 'both', note: '', ...answers },
  state: 'done',
  reason: null,
  ...row,
})

/** Gives the text of the blocks of F, first the expenses and then the income. */
const textsOf = (...rows: Row[]) =>
  exportRows(rows, SHEET, WHOLE_PERIOD)
    .blocks.filter(({ holder }) => holder === 'A')
    .map(({ text }) => text)

describe('exportRows', () => {
  it('writes the six columns, with the expense as a positive number', () => {
    expect(textsOf(doneRow({ amount: -103_500 }, { note: 'dinner' }))).toEqual(['01/02/2026\tBar Turin\t1035,00\tBar\t2\tdinner', ''])
  })

  it('never writes the note of the bank', () => {
    expect(textsOf(doneRow({ note: 'from the bank' }))).toEqual(['01/02/2026\tBar Turin\t1,20\tBar\t2\t', ''])
  })

  it('puts each movement on its own line, without an empty one at the end', () => {
    expect(textsOf(doneRow({}), doneRow({}))[0]).toBe('01/02/2026\tBar Turin\t1,20\tBar\t2\t\n01/02/2026\tBar Turin\t1,20\tBar\t2\t')
  })

  it('writes a refund as a negative expense, and zero without a sign', () => {
    expect(textsOf(doneRow({ amount: 550 }))[0]).toContain('\t-5,50\t')
    expect(textsOf(doneRow({ amount: 0 }))[0]).toContain('\t0,00\t')
  })

  it.each([
    ['Salary', 100, 'income', '1,00'],
    ['Salary', -100, 'income', '-1,00'],
    ['extra', 100, 'income', '1,00'],
    ['Gifts', 100, 'income', '1,00'],
    ['Gifts', -100, 'expenses', '1,00'],
    ['Gifts', 0, 'expenses', '0,00'],
    ['Bar', 100, 'expenses', '-1,00'],
  ])('puts %s of %i cents in %s as %s', (category, amount, tab, written) => {
    const blocks = exportRows([doneRow({ amount }, { category })], SHEET, WHOLE_PERIOD).blocks.filter(({ count }) => count > 0)
    expect(blocks).toEqual([{ holder: 'A', tab, count: 1, text: `01/02/2026\tBar Turin\t${written}\t${category}\t2\t` }])
  })

  it('gives four blocks, one for each person and tab, also when they are empty', () => {
    const row = doneRow({})
    const { blocks } = exportRows([row, { ...row, file: { ...row.file, holder: 'B' } }], SHEET, WHOLE_PERIOD)
    expect(blocks.map(({ holder, tab, count }) => [holder, tab, count])).toEqual([
      ['A', 'expenses', 1],
      ['A', 'income', 0],
      ['B', 'expenses', 1],
      ['B', 'income', 0],
    ])
  })

  it('sorts by date and then by name, with accents where Italian puts them', () => {
    const later = Temporal.PlainDate.from('2026-02-10')
    const earlier = Temporal.PlainDate.from('2026-02-09')
    const [text = ''] = textsOf(
      doneRow({ date: later }, { name: 'Zoo' }),
      doneRow({ date: later }, { name: 'Élan' }),
      doneRow({ date: later }, { name: 'bar' }),
      doneRow({ date: earlier }, { name: 'Zoo' }),
    )
    expect(text.split('\n').map((line) => line.split('\t').slice(0, 2))).toEqual([
      ['09/02/2026', 'Zoo'],
      ['10/02/2026', 'bar'],
      ['10/02/2026', 'Élan'],
      ['10/02/2026', 'Zoo'],
    ])
  })

  it('leaves out what is not done, and says how much could still be locked', () => {
    const others = [
      doneRow({}, {}, { state: 'review' }),
      doneRow({}, {}, { state: 'ready' }),
      doneRow({}, {}, { state: 'excluded', reason: 'by-default' }),
      doneRow({}, {}, { state: 'ready', file: ingFile([], { holder: 'B' }) }),
    ]
    const { blocks, unlocked } = exportRows([doneRow({}), ...others], SHEET, WHOLE_PERIOD)
    expect(blocks.map(({ count }) => count)).toEqual([1, 0, 0, 0])
    expect(unlocked).toEqual({ A: 2, B: 1 })
  })

  it('copies and counts only the period, first and last day included', () => {
    const rows = ['2026-01-31', '2026-02-01', '2026-02-02', '2026-02-03'].flatMap((day) => {
      const date = Temporal.PlainDate.from(day)
      return [doneRow({ date }), doneRow({ date }, {}, { state: 'ready' })]
    })
    const { blocks, unlocked } = exportRows(rows, SHEET, { from: Temporal.PlainDate.from('2026-02-01'), to: Temporal.PlainDate.from('2026-02-02') })
    expect([blocks[0]?.count, unlocked.A]).toEqual([2, 2])
  })

  it('writes the amount of the part, not of the whole movement', () => {
    expect(textsOf(doneRow({ amount: -120 }, {}, { amount: -20, parts: 2 }))[0]).toContain('\t0,20\t')
    expect(textsOf(doneRow({ amount: 120 }, { category: 'Gifts' }, { amount: 20, parts: 2 }))[1]).toContain('\t0,20\t')
  })

  it.each([
    ['one\ttwo\r\nthree\u2028four', 'one two three four'],
    ['"Maria" Pizzeria', `'"Maria" Pizzeria`],
    ['=SUM(A1)', "'=SUM(A1)"],
    ['+39 bar', "'+39 bar"],
    ['\t=1', "'=1"],
    ['- bar', "'- bar"],
    ["'S Bakery", "''S Bakery"],
    ['a\u2029b\u0085c\vd\fe', 'a b c d e'],
    ['Bar "Turin" = +', 'Bar "Turin" = +'],
  ])('writes the text %j as %j, in its own cell', (text, cell) => {
    expect(textsOf(doneRow({}, { name: text, category: text, note: text }))[0]?.split('\t')).toEqual(['01/02/2026', cell, '1,20', cell, '2', cell])
  })
})
