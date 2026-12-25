import { Buffer } from 'node:buffer'
import type { Page } from '@playwright/test'
import { toIngExport } from '../support/ing.ts'
import type { InventedMovement } from '../support/movements.ts'
import { toSatispayTable } from '../support/satispay.ts'
import { buildZip, toXmlRows, workbookParts } from '../support/xlsx.ts'

type UploadedFile = { name: string; mimeType: string; buffer: Buffer }

/** Settings and rules in one file. The letters are not the ones of an empty app, and only one person has a name for the page. */
const CONFIG = {
  version: 3,
  people: [
    { letter: 'F', name: 'Alice', accountNames: ['Alice Black'] },
    { letter: 'M', name: '', accountNames: ['Billie White'] },
  ],
  both: '2',
  categories: ['Groceries', 'Bar', 'Home', 'Culture', 'Gifts', 'Salary'],
  incomeCategories: { always: ['Salary'], onlyPositive: ['Gifts'] },
  rules: [
    { name: 'Bar Turin', category: 'Bar', owner: '2', exclude: false, recognizedBy: [{ match: 'exact', text: 'bar turin' }] },
    { name: 'Market 24', category: 'Groceries', owner: '2', exclude: false, recognizedBy: [{ match: 'contains', text: 'market 24' }] },
    { name: 'Rent', category: null, owner: null, exclude: true, recognizedBy: [{ match: 'contains', in: 'anywhere', text: 'house rent' }] },
  ],
}

/**
 * Invents a movement of December.
 * @param day - Day of the month.
 * @param kind - What it is.
 * @param cents - Amount without the sign.
 * @param name - Shop or person.
 * @param note - Text written by who pays.
 */
function on(day: number, kind: InventedMovement['kind'], cents: number, name = '', note = ''): InventedMovement {
  return { day: Temporal.PlainDate.from({ year: 2026, month: 12, day }), kind, cents, name, note }
}

const ING_F = [
  on(1, 'payment', 355, 'Bar Turin'),
  on(3, 'payment', 4210, 'MARKET 24 VIA ROMA'),
  on(5, 'payment', 2590, 'SumUp  *EMP DIGITAL SRL'),
  on(9, 'topUp', 5000),
  on(10, 'sent', 40000, 'Claude Smith', 'house rent'),
  on(12, 'payment', 1200, 'Books & Co'),
  on(20, 'refund', 590, 'SumUp  *EMP DIGITAL SRL'),
]
const ING_M = [on(2, 'payment', 6105, 'MARKET 24'), on(11, 'received', 150000, 'Tempo Studio', 'salary'), on(28, 'payment', 420, 'Bar Turin')]
const SATISPAY_F = [on(4, 'payment', 180, 'Bar Turin'), on(9, 'topUp', 5000), on(15, 'payment', 999, 'Cinema Aurora')]

/**
 * Writes an object as an uploaded JSON file.
 * @param name - How the page shows the file.
 * @param data - Settings or rules.
 */
function toJsonFile(name: string, data: unknown): UploadedFile {
  return { name, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) }
}

/**
 * Writes movements as an ING export.
 * @param name - How the page shows the file.
 * @param movements - From oldest to newest.
 */
function toIngFile(name: string, movements: readonly InventedMovement[]): UploadedFile {
  return { name, mimeType: 'text/csv', buffer: Buffer.from(toIngExport(movements)) }
}

/**
 * Loads settings and rules, then an invented month for both people, and waits for the last file.
 * @param page - Files screen.
 */
export async function loadMonth(page: Page): Promise<void> {
  await page.getByLabel('Load settings and rules', { exact: true }).setInputFiles([toJsonFile('settings.json', CONFIG)])
  await page.getByText('3 names saved').waitFor()
  await page.getByRole('button', { name: 'Add the recommended rules' }).click()
  const satispay = await buildZip(workbookParts(toXmlRows(toSatispayTable(SATISPAY_F))))
  await page
    .getByLabel('Add bank files of Alice', { exact: true })
    .setInputFiles([toIngFile('ing-f.csv', ING_F), { name: 'satispay-f.xlsx', mimeType: 'application/octet-stream', buffer: Buffer.from(satispay) }])
  await page.getByLabel('Add bank files of M', { exact: true }).setInputFiles([toIngFile('ing-m.csv', ING_M)])
  await page.getByText('ing-m.csv').waitFor()
}
