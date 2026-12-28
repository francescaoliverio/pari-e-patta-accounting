import { Buffer } from 'node:buffer'
import { expect, test, type Page } from '@playwright/test'
import { checkPage } from './check-page.ts'
import { loadMonth } from './month.ts'
import { slowDemo, slowFiles } from './slow.ts'

// Tall, so that the bar at the bottom covers nothing
test.use({ viewport: { width: 1440, height: 2400 }, permissions: ['clipboard-read', 'clipboard-write'] })

const FILES = ['ing-alice.csv', 'satispay-alice.xlsx', 'ing-billie.csv', 'satispay-billie.xlsx']

/** An export with one movement, that is enough to be a file of the user. */
const EXPORT = {
  name: 'mine.csv',
  mimeType: 'text/csv',
  buffer: Buffer.from('DATA CONTABILE;DATA VALUTA;USCITE;ENTRATE;CAUSALE;DESCRIZIONE OPERAZIONE\n01/12/2026;01/12/2026;-1,20;;Pagamento Carta;Carta presso Bar Sunny\n'),
}

/** Finds the button that loads the invented month. */
const start = (page: Page) => page.getByRole('button', { name: 'Try it with invented data' })
/** Finds the line that says that the data is invented. */
const line = (page: Page) => page.getByText('This is invented data.', { exact: true })
/** Finds the button that takes the invented data away. */
const leave = (page: Page) => page.getByRole('button', { name: 'Start with your files' })
/** Finds the files listed for the two people. */
const files = (page: Page) => page.getByRole('region', { name: /^Files of/ }).getByRole('listitem')

/** A file with settings and one rule, that is enough to be of the user. */
const CONFIG = {
  name: 'slow-settings.json',
  mimeType: 'application/json',
  buffer: Buffer.from(
    JSON.stringify({
      version: 3,
      people: [
        { letter: 'A', name: 'Diane', accountNames: ['Diane Doe'] },
        { letter: 'B', name: 'Billie', accountNames: ['Billie White'] },
      ],
      both: '2',
      categories: [],
      incomeCategories: { always: [], onlyPositive: [] },
      rules: [{ name: 'Bar Sunny', category: null, owner: null, exclude: false, recognizedBy: [{ match: 'contains', text: 'bar sunny' }] }],
    }),
  ),
}

/** Writes a rule by hand, so there is something of the user before the demo. */
async function writeRule(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'View and change' }).click()
  await page.getByRole('group', { name: 'First person' }).getByLabel('Name', { exact: true }).fill('Claude')
  await page.getByRole('region', { name: 'Rules', exact: true }).locator('summary').click()
  await page.getByLabel('Name of the new rule').fill('Bar Sunny')
  await page.keyboard.press('Enter')
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: 'Go to the files' }).click()
}

test('goes from the empty page to one copied block with invented data', async ({ page }) => {
  const errors: string[] = []
  const scripts: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
  page.on('request', (request) => request.resourceType() === 'script' && scripts.push(request.url()))
  await page.goto('/')
  await expect(line(page)).toHaveCount(0)
  await checkPage(page)
  // Who does not use the demo does not download it
  const before = scripts.length
  await start(page).click()
  await expect(files(page)).toHaveText(FILES.map((name) => new RegExp(name)))
  await expect(page.getByText('Balance matches')).toHaveCount(4)
  expect(scripts.length).toBeGreaterThan(before)
  await expect(line(page)).toBeVisible()
  await expect(start(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Go to the movements' })).toBeFocused()
  await expect(page.getByRole('status')).toContainText('This is invented data. 31 movements')
  await checkPage(page)

  await page.keyboard.press('Enter')
  await expect(line(page)).toBeVisible()
  await expect(page.getByText('Balances match', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: /^Filters/ }).click()
  for (const state of ['To review', 'Ready', 'Done', 'Excluded']) await expect(page.getByRole('group', { name: 'Status' }).getByRole('button', { name: state })).not.toHaveText(/\D0$/)
  await page.getByRole('button', { name: 'Open all' }).click()
  await checkPage(page)
  await page.getByRole('button', { name: 'Lock the complete ones of Market 24' }).click()
  await page.getByRole('button', { name: 'Copy Expenses A' }).click()
  await expect(page.getByRole('status')).toContainText(/rows copied/)
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('18/11/2026\tMarket 24\t38,75\tGroceries\t2\t')

  await page.reload()
  await expect(line(page)).toBeVisible()
  await page.getByRole('button', { name: /^Files, settings and rules/ }).click()
  await expect(line(page)).toBeVisible()
  await expect(files(page)).toHaveCount(4)
  expect(errors).toEqual([])
})

test('on a phone the words go on two lines, and the button stays beside them', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await start(page).click()
  const [words, button] = [await page.getByText('This is invented data.', { exact: true }).boundingBox(), await page.getByRole('button', { name: 'Start with your files' }).boundingBox()]
  expect(button?.x).toBeGreaterThanOrEqual((words?.x ?? 0) + (words?.width ?? Infinity))
})

test('leaving the invented data from the movements gives back an empty page', async ({ page }) => {
  await page.goto('/')
  await start(page).click()
  await page.getByRole('button', { name: 'Go to the movements' }).click()
  await leave(page).click()
  await expect(page.getByRole('main', { name: 'Files' })).toBeFocused()
  await expect(line(page)).toHaveCount(0)
  await expect(files(page)).toHaveCount(0)
  await expect(page.getByText('0 names saved')).toBeVisible()
  await expect(start(page)).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('session'))).toBeNull()
  // Pressed by mistake, it takes nothing away for good
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(line(page)).toBeVisible()
  await leave(page).click()
  await page.reload()
  await expect(start(page)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled()
})

test('a saved session with invented data gives back the month that was on the page', async ({ page }) => {
  await page.goto('/')
  await start(page).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download the session' }).click()
  const saved = await (await download).path()
  await leave(page).click()

  await loadMonth(page)
  const mine = await files(page).allTextContents()
  await page.getByLabel('Open a saved session', { exact: true }).setInputFiles(saved)
  await expect(line(page)).toBeVisible()
  await expect(page.getByRole('status')).toContainText('This session has invented data.')
  await page.reload()
  await page.getByRole('button', { name: /^Files, settings and rules/ }).click()
  await leave(page).click()
  await expect(page.getByRole('status')).toContainText('Your files are back.')
  await expect(files(page)).toHaveText(mine)
  await expect(line(page)).toHaveCount(0)
})

test('on a phone the line and the first files are in view after the click', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await start(page).click()
  await expect(line(page)).toBeInViewport({ ratio: 1 })
  await expect(files(page).first()).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('button', { name: 'Go to the movements' })).toBeFocused()
})

test('asks before replacing the settings and the rules, and gives them back', async ({ page }) => {
  await page.goto('/')
  await writeRule(page)
  await start(page).click()
  const dialog = page.getByRole('dialog', { name: 'Try it with invented data' })
  await checkPage(page)
  await dialog.getByRole('button', { name: 'Keep mine' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(start(page)).toBeFocused()
  await expect(page.getByRole('region', { name: 'Files of Claude' })).toBeVisible()

  await start(page).click()
  await dialog.getByRole('button', { name: 'Use the invented data' }).click()
  await expect(page.getByRole('region', { name: 'Files of Alice' })).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: /^Files, settings and rules/ }).click()
  await leave(page).click()
  await expect(page.getByRole('status')).toContainText('Your settings and rules are back.')
  await expect(page.getByRole('main', { name: 'Files' })).toBeFocused()
  await expect(page.getByRole('region', { name: 'Files of Claude' })).toBeVisible()
  await expect(page.getByText('1 name saved, 1 not downloaded')).toBeVisible()
})

test('a real file is never mixed with the invented ones', async ({ page }) => {
  await page.goto('/')
  await start(page).click()
  await expect(files(page)).toHaveCount(4)
  const field = page.getByLabel('Add bank files of Alice', { exact: true })
  await field.setInputFiles([EXPORT])
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('mine.csv')
  await checkPage(page)
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(files(page)).toHaveCount(4)

  // Also right after the question was closed
  for (let time = 0; time < 5; time += 1) {
    await field.setInputFiles([EXPORT])
    await expect(dialog).toContainText('mine.csv')
    await page.keyboard.press('Escape')
  }
  await field.setInputFiles([EXPORT])
  await dialog.getByRole('button', { name: 'Take away the invented data' }).click()
  await expect(files(page)).toHaveText([/mine\.csv/])
  await expect(line(page)).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Files of A' })).toContainText('mine.csv')
  await page.reload()
  await expect(line(page)).toHaveCount(0)
  await expect(page.getByLabel('Name in the sheet, Bar Sunny')).toBeVisible()
})

test('settings and sessions of the user also ask to leave the invented data', async ({ page }) => {
  await page.goto('/')
  for (const [label, name] of [
    ['Load settings and rules', 'settings.json'],
    ['Open a saved session', 'session.json'],
  ] as const) {
    await start(page).click()
    await line(page).waitFor()
    await page.getByLabel(label, { exact: true }).setInputFiles([{ name, mimeType: 'application/json', buffer: Buffer.from('{}') }])
    await expect(page.getByRole('dialog')).toContainText(name)
    await page.getByRole('button', { name: 'Take away the invented data' }).click()
    await expect(page.getByText('This file was not loaded.', { exact: true })).toBeVisible()
    await expect(start(page)).toBeVisible()
  }
})

test('a file chosen while the invented data is arriving wins over it', async ({ page }) => {
  await slowDemo(page)
  await slowFiles(page)
  await page.goto('/')
  const arrived = page.waitForResponse(/demo-.*\.js$/)
  await start(page).click()
  // Still being read when the demo arrives
  await page.getByLabel('Add bank files of A', { exact: true }).setInputFiles([{ ...EXPORT, name: 'slow.csv' }])
  await arrived
  await expect(files(page)).toHaveText([/slow\.csv/])
  await expect(line(page)).toHaveCount(0)
})

test('settings written while the invented data is arriving stay, and nothing else appears', async ({ page }) => {
  await slowDemo(page)
  await page.goto('/')
  const arrived = page.waitForResponse(/demo-.*\.js$/)
  await start(page).click()
  await page.getByRole('button', { name: 'View and change' }).click()
  const name = page.getByRole('group', { name: 'First person' }).getByLabel('Name', { exact: true })
  await name.fill('Diane')
  await arrived
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)))
  await name.press('Tab')
  await page.getByRole('button', { name: 'Go to the files' }).click()
  await expect(page.getByRole('region', { name: 'Files of Diane' })).toBeVisible()
  await expect(line(page)).toHaveCount(0)
  await expect(files(page)).toHaveCount(0)
})

test('files that were being read when the invented data arrived are refused, and can be added again', async ({ page }) => {
  await slowFiles(page)
  await page.goto('/')
  await page.getByLabel('Load settings and rules', { exact: true }).setInputFiles([CONFIG])
  await start(page).click()
  await expect(line(page)).toBeVisible()
  await expect(page.getByRole('main').getByText('The invented data arrived in the meantime. Add this file again.')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Files of Alice' })).toBeVisible()
  await leave(page).click()

  await page.getByLabel('Add bank files of A', { exact: true }).setInputFiles([{ ...EXPORT, name: 'slow.csv' }])
  await start(page).click()
  await expect(line(page)).toBeVisible()
  await expect(page.getByRole('region', { name: 'Files of Alice' })).toContainText('The invented data arrived in the meantime.')
  await expect(page.getByText('Balance matches')).toHaveCount(4)
})

test('says when the invented data cannot be loaded', async ({ page }) => {
  await page.route(/demo-.*\.js$/, (route) => route.abort())
  await page.goto('/')
  await start(page).click()
  await expect(page.getByRole('main').getByText('The invented data was not loaded. Reload the page and try again.')).toBeVisible()
  await expect(start(page)).toBeFocused()
})

test('there is no button for the invented data next to real files', async ({ page }) => {
  await page.goto('/')
  await expect(start(page)).toBeVisible()
  await loadMonth(page)
  await expect(start(page)).toHaveCount(0)
})

test('two open tabs start and leave the invented data together', async ({ page }) => {
  await page.goto('/')
  const second = await page.context().newPage()
  await second.goto('/')
  await start(second).waitFor()
  await start(page).click()
  await expect(line(second)).toBeVisible()
  await expect(files(second)).toHaveCount(4)
  await leave(second).click()
  for (const tab of [page, second]) await expect(start(tab)).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('session'))).toBeNull()

  // A file of the user, added right after leaving, is not lost in the other tab
  await start(page).click()
  await expect(files(second)).toHaveCount(4)
  await page.getByLabel('Add bank files of Alice', { exact: true }).setInputFiles([EXPORT])
  await page.getByRole('button', { name: 'Take away the invented data' }).click()
  for (const tab of [page, second]) await expect(files(tab)).toHaveText([/mine\.csv/])
  await second.reload()
  await expect(second.getByLabel('Name in the sheet, Bar Sunny')).toBeVisible()
})

test('a file added right after leaving is not deleted by a tab that is slower', async ({ page }) => {
  await page.goto('/')
  await start(page).click()
  await expect(files(page)).toHaveCount(4)
  const second = await page.context().newPage()
  // This tab hears that the demo is over when the file is already saved, and hears about the file even later
  await second.addInitScript(() => {
    /** Stops an event of the browser, and sends the same one later. */
    const delay = (target: EventTarget, type: string, wait: number) =>
      target.addEventListener(type, (event) => {
        if (!event.isTrusted) return
        event.stopImmediatePropagation()
        const copy = event instanceof StorageEvent ? new StorageEvent(type, { key: event.key, newValue: event.newValue }) : new MessageEvent(type, { data: 'data' in event && event.data })
        setTimeout(() => target.dispatchEvent(copy), wait)
      })
    delay(window, 'storage', 1000)
    window.BroadcastChannel = class extends BroadcastChannel {
      /** Opens the channel, that hears everything late. */
      constructor(name: string) {
        super(name)
        delay(this, 'message', 500)
      }
    }
  })
  await second.goto('/')
  await line(second).waitFor()
  await page.getByLabel('Add bank files of Alice', { exact: true }).setInputFiles([EXPORT])
  await page.getByRole('button', { name: 'Take away the invented data' }).click()
  await expect(files(page)).toHaveText([/mine\.csv/])
  await expect(line(second)).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('session'))).toContain('mine.csv')
  await expect(second.getByLabel('Name in the sheet, Bar Sunny')).toBeVisible()
})
