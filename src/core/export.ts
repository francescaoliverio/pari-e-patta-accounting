import { formatDay } from './day.ts'
import { formatAmount } from './money.ts'
import type { Person } from './movement.ts'
import type { Row } from './row.ts'
import type { Settings } from './settings.ts'
import { normalizeText } from './text.ts'

/** Rows to paste in one tab of the sheet, for one payer. */
type Block = { holder: Person; tab: 'expenses' | 'income'; count: number; text: string }

/** The four blocks, and how many movements are not in them. */
export type SheetExport = { blocks: Block[]; toReview: number; excluded: number }

const BLOCKS = [
  { holder: 'F', tab: 'expenses' },
  { holder: 'F', tab: 'income' },
  { holder: 'M', tab: 'expenses' },
  { holder: 'M', tab: 'income' },
] as const

/** The sheet is in Italian, so names are sorted the Italian way. */
const NAME_ORDER = new Intl.Collator('it')

/**
 * Writes the ready movements as rows to paste in the sheet.
 * @param rows - All the movements.
 * @param incomeCategories - Categories that go in the income tab.
 */
export function exportRows(rows: readonly Row[], incomeCategories: Settings['incomeCategories']): SheetExport {
  const ready = rows
    .filter(({ state }) => state === 'ready')
    .toSorted((first, second) => Temporal.PlainDate.compare(first.movement.date, second.movement.date) || NAME_ORDER.compare(first.answers.name, second.answers.name))
  const blocks = BLOCKS.map(({ holder, tab }) => {
    const blockRows = ready.filter((row) => row.file.holder === holder && isIncome(row, incomeCategories) === (tab === 'income'))
    return { holder, tab, count: blockRows.length, text: blockRows.map((row) => writeRow(row, tab)).join('\n') }
  })
  return { blocks, toReview: rows.filter(({ state }) => state === 'review').length, excluded: rows.filter(({ state }) => state === 'excluded').length }
}

/**
 * Tells whether a movement goes in the income tab.
 * @param row - Movement with a category.
 * @param incomeCategories - Categories that go there always, or only when money comes in.
 */
function isIncome(row: Row, incomeCategories: Settings['incomeCategories']): boolean {
  const category = normalizeText(row.answers.category)
  /** Compares the names of the categories like all the other texts. */
  const isIn = (categories: readonly string[]) => categories.some((name) => normalizeText(name) === category)
  return isIn(incomeCategories.always) || (row.movement.amount > 0 && isIn(incomeCategories.onlyPositive))
}

/**
 * Writes one row: date, name, amount, category, "For" and note. Expenses are positive in their tab, so a refund is negative.
 * @param row - Ready movement.
 * @param tab - Where the row goes.
 */
function writeRow(row: Row, tab: Block['tab']): string {
  const { movement, answers } = row
  const amount = tab === 'income' ? movement.amount : -movement.amount
  return [formatDay(movement.date), writeText(answers.name), formatAmount(amount), writeText(answers.category), answers.owner, writeText(answers.note)].join('\t')
}

/**
 * Prepares a text for a cell. Tabs and line breaks would start another cell or row, a quote at the start would join the cells after it, and `=`, `+` or `-` would start a formula. An apostrophe at the start tells the sheet that the rest is only text, so a name that already has one needs another.
 * @param text - Text written by the user or by a rule.
 */
function writeText(text: string): string {
  const oneLine = text.replaceAll(/[\t\n\v\f\r\u{85}\u{2028}\u{2029}]+/gu, ' ').trim()
  return /^[=+\-"']/.test(oneLine) ? `'${oneLine}` : oneLine
}
