import { describe, expect, it } from 'vitest'
import { exportRows } from '../../src/core/export.ts'
import type { Movement } from '../../src/core/movement.ts'
import type { Answers, Row } from '../../src/core/row.ts'
import { firstRow, ingFile } from '../support/files.ts'

const INCOME = { always: ['Stipendio', 'Extra'], onlyPositive: ['Regali'] }

/** Makes a ready row with ordinary answers. */
const readyRow = (movement: Partial<Movement>, answers: Partial<Answers> = {}, row: Partial<Row> = {}): Row => ({
  ...firstRow(ingFile([movement])),
  answers: { name: 'Bar Sport', category: 'Bar', owner: '2', note: '', ...answers },
  state: 'ready',
  reason: null,
  ...row,
})

/** Gives the text of the blocks of F, first the expenses and then the income. */
const textsOf = (...rows: Row[]) =>
  exportRows(rows, INCOME)
    .blocks.filter(({ holder }) => holder === 'F')
    .map(({ text }) => text)

describe('exportRows', () => {
  it('writes the six columns, with the expense as a positive number', () => {
    expect(textsOf(readyRow({ amount: -103_500 }, { note: 'cena' }))).toEqual(['01/02/2026\tBar Sport\t1035,00\tBar\t2\tcena', ''])
  })

  it('never writes the note of the bank', () => {
    expect(textsOf(readyRow({ note: 'from the bank' }))).toEqual(['01/02/2026\tBar Sport\t1,20\tBar\t2\t', ''])
  })

  it('puts each movement on its own line, without an empty one at the end', () => {
    expect(textsOf(readyRow({}), readyRow({}))[0]).toBe('01/02/2026\tBar Sport\t1,20\tBar\t2\t\n01/02/2026\tBar Sport\t1,20\tBar\t2\t')
  })

  it('writes a refund as a negative expense, and zero without a sign', () => {
    expect(textsOf(readyRow({ amount: 550 }))[0]).toContain('\t-5,50\t')
    expect(textsOf(readyRow({ amount: 0 }))[0]).toContain('\t0,00\t')
  })

  it.each([
    ['Stipendio', 100, 'income', '1,00'],
    ['Stipendio', -100, 'income', '-1,00'],
    ['extra', 100, 'income', '1,00'],
    ['Regali', 100, 'income', '1,00'],
    ['Regali', -100, 'expenses', '1,00'],
    ['Regali', 0, 'expenses', '0,00'],
    ['Bar', 100, 'expenses', '-1,00'],
  ])('puts %s of %i cents in %s as %s', (category, amount, tab, written) => {
    const blocks = exportRows([readyRow({ amount }, { category })], INCOME).blocks.filter(({ count }) => count > 0)
    expect(blocks).toEqual([{ holder: 'F', tab, count: 1, text: `01/02/2026\tBar Sport\t${written}\t${category}\t2\t` }])
  })

  it('gives four blocks, one for each person and tab, also when they are empty', () => {
    const row = readyRow({})
    const { blocks } = exportRows([row, { ...row, file: { ...row.file, holder: 'M' } }], INCOME)
    expect(blocks.map(({ holder, tab, count }) => [holder, tab, count])).toEqual([
      ['F', 'expenses', 1],
      ['F', 'income', 0],
      ['M', 'expenses', 1],
      ['M', 'income', 0],
    ])
  })

  it('sorts by date and then by name, with accents where Italian puts them', () => {
    const later = Temporal.PlainDate.from('2026-02-10')
    const earlier = Temporal.PlainDate.from('2026-02-09')
    const [text = ''] = textsOf(
      readyRow({ date: later }, { name: 'Zoo' }),
      readyRow({ date: later }, { name: 'Època' }),
      readyRow({ date: later }, { name: 'bar' }),
      readyRow({ date: earlier }, { name: 'Zoo' }),
    )
    expect(text.split('\n').map((line) => line.split('\t').slice(0, 2))).toEqual([
      ['09/02/2026', 'Zoo'],
      ['10/02/2026', 'bar'],
      ['10/02/2026', 'Època'],
      ['10/02/2026', 'Zoo'],
    ])
  })

  it('leaves out what is not ready, and says how much', () => {
    const rows = [readyRow({}), readyRow({}, {}, { state: 'review' }), readyRow({}, {}, { state: 'excluded', reason: 'internal' }), readyRow({}, {}, { state: 'excluded', reason: 'duplicate' })]
    const { blocks, toReview, excluded } = exportRows(rows, INCOME)
    expect(blocks.map(({ count }) => count)).toEqual([1, 0, 0, 0])
    expect([toReview, excluded]).toEqual([1, 2])
  })

  it.each([
    ['one\ttwo\r\nthree\u2028four', 'one two three four'],
    ['"Da Maria" Pizzeria', `'"Da Maria" Pizzeria`],
    ['=SUM(A1)', "'=SUM(A1)"],
    ['+39 bar', "'+39 bar"],
    ['\t=1', "'=1"],
    ['- bar', "'- bar"],
    ["'A Pizzaiola", "''A Pizzaiola"],
    ['a\u2029b\u0085c\vd\fe', 'a b c d e'],
    ['Bar "Sport" = +', 'Bar "Sport" = +'],
  ])('writes the text %j as %j, in its own cell', (text, cell) => {
    expect(textsOf(readyRow({}, { name: text, category: text, note: text }))[0]?.split('\t')).toEqual(['01/02/2026', cell, '1,20', cell, '2', cell])
  })
})
