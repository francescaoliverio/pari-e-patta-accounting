import { formatDay } from './day.ts'
import { formatAmount } from './money.ts'
import type { Person } from './movement.ts'
import { PEOPLE, type Letters } from './owner.ts'
import { isInPeriod, type Period } from './period.ts'
import type { Row } from './row.ts'
import { listLetters, type Settings } from './settings.ts'
import { normalizeText } from './text.ts'

/** Rows to paste in one tab of the sheet, for one payer. */
export type Block = { holder: Person; tab: 'expenses' | 'income'; count: number; text: string }

/** The four blocks, and how many movements of each person are left out because they are not locked. The excluded ones are not counted. */
export type SheetExport = { blocks: Block[]; unlocked: Record<Person, number> }

const BLOCKS = PEOPLE.flatMap((holder) => (['expenses', 'income'] as const).map((tab) => ({ holder, tab })))

/** The sheet is in Italian, so names are sorted the Italian way. */
const NAME_ORDER = new Intl.Collator('it')

/**
 * Writes the done movements of a period as rows to paste in the sheet.
 * @param rows - All the movements.
 * @param settings - Categories that go in the income tab, and letters of the column "For".
 * @param period - Days to copy.
 */
export function exportRows(rows: readonly Row[], settings: Settings, period: Period): SheetExport {
  const letters = listLetters(settings)
  const inPeriod = rows.filter(({ movement }) => isInPeriod(movement.date, period))
  const done = inPeriod
    .filter(({ state }) => state === 'done')
    .toSorted((first, second) => Temporal.PlainDate.compare(first.movement.date, second.movement.date) || NAME_ORDER.compare(first.answers.name, second.answers.name))
  const blocks = BLOCKS.map(({ holder, tab }) => {
    const blockRows = done.filter((row) => row.file.holder === holder && isIncome(row, settings.incomeCategories) === (tab === 'income'))
    return { holder, tab, count: blockRows.length, text: blockRows.map((row) => writeRow(row, tab, letters)).join('\n') }
  })
  /** Counts what a person could still lock. */
  const countUnlocked = (holder: Person) => inPeriod.filter(({ file, state }) => file.holder === holder && (state === 'review' || state === 'ready')).length
  return { blocks, unlocked: { A: countUnlocked('A'), B: countUnlocked('B') } }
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
  return isIn(incomeCategories.always) || (row.amount > 0 && isIn(incomeCategories.onlyPositive))
}

/**
 * Writes one row: date, name, amount, category, "For" and note. Expenses are positive in their tab, so a refund is negative.
 * @param row - Done movement, or a part of it.
 * @param tab - Where the row goes.
 * @param letters - What stands for each value of "For".
 */
function writeRow(row: Row, tab: Block['tab'], letters: Letters): string {
  const { movement, answers } = row
  const amount = tab === 'income' ? row.amount : -row.amount
  return [formatDay(movement.date), writeText(answers.name), formatAmount(amount), writeText(answers.category), answers.owner && writeText(letters[answers.owner]), writeText(answers.note)].join('\t')
}

/**
 * Prepares a text for a cell. Tabs and line breaks would start another cell or row, a quote at the start would join the cells after it, and `=`, `+` or `-` would start a formula. An apostrophe at the start tells the sheet that the rest is only text, so a name that already has one needs another.
 * @param text - Text written by the user or by a rule.
 */
function writeText(text: string): string {
  const oneLine = text.replaceAll(/[\t\n\v\f\r\u{85}\u{2028}\u{2029}]+/gu, ' ').trim()
  return /^[=+\-"']/.test(oneLine) ? `'${oneLine}` : oneLine
}
