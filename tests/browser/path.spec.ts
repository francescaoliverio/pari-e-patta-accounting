import { AxeBuilder } from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { findStrangeColors } from './colors.ts'
import { loadMonth } from './month.ts'

// Tall, so that the bar at the bottom covers nothing
test.use({ viewport: { width: 1440, height: 2400 }, permissions: ['clipboard-read', 'clipboard-write'] })

/**
 * Checks the accessibility and the colors of the page as it is now.
 * @param page - Any screen, with the open dialog if there is one.
 */
async function checkPage(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze()
  expect.soft(violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ html }) => html).join(', ')}`)).toEqual([])
  expect.soft(await findStrangeColors(page)).toEqual([])
}

/**
 * Selects a whole group and gives it a category and an owner.
 * @param page - Movements screen.
 * @param name - Name of the group.
 * @param category - Category of its rows.
 * @param owner - Who they are for.
 */
async function classify(page: Page, name: string, category: string, owner: string): Promise<void> {
  await page.getByLabel(`Select all of ${name}`, { exact: true }).check()
  await page.getByLabel('Category for the selected movements').selectOption(category)
  await page.getByLabel('For, for the selected movements').selectOption(owner)
  await page.getByRole('button', { name: 'Clear the selection' }).click()
}

/**
 * Presses a copy button and reads what it wrote.
 * @param page - Movements screen.
 * @param block - Name of the button.
 */
async function copyBlock(page: Page, block: string): Promise<string[]> {
  await page.evaluate(() => navigator.clipboard.writeText('nothing'))
  await page.getByRole('button', { name: `Copy ${block}` }).click()
  await expect(page.getByRole('status').getByText(/rows? copied/)).toBeVisible()
  return (await page.evaluate(() => navigator.clipboard.readText())).split('\n')
}

/** What each button copies, line by line: only the locked movements up to the 20th. */
const EXPECTED = {
  'Expenses F': [
    '01/12/2026\tBar Turin\t3,55\tBar\t2\t',
    '03/12/2026\tMarket 24\t42,10\tGroceries\t2\t',
    '04/12/2026\tBar Turin\t1,80\tBar\t2\t',
    '05/12/2026\tDigital\t25,90\tHome\t2\t',
    '15/12/2026\tCinema Aurora\t4,49\tCulture\tF\t',
    '15/12/2026\tCinema Aurora\t5,50\tCulture\tM\tfilm',
    '20/12/2026\tDigital\t-5,90\tHome\t2\t',
  ],
  'Expenses M': ['02/12/2026\tMarket 24\t61,05\tGroceries\t2\t'],
  'Income M': ['11/12/2026\tTempo Studio\t1500,00\tSalary\tM\t'],
}

/**
 * Gives every movement its answers: a new name, categories, an exclusion, two parts with a note.
 * @param page - Movements screen.
 */
async function answer(page: Page): Promise<void> {
  await page.getByLabel('Name in the sheet, Emp Digital').fill('Digital')
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Name in the sheet, Digital')).toBeFocused()
  await classify(page, 'Digital', 'Home', '2')
  await classify(page, 'Tempo Studio', 'Salary', 'M')
  await classify(page, 'Cinema Aurora', 'Culture', 'F')
  await page.getByLabel('Select all of Books & Co').check()
  await page.getByRole('button', { name: 'Exclude', exact: true }).click()

  await page.getByRole('button', { name: 'Open all' }).click()
  const cinema = page.getByRole('region', { name: 'Cinema Aurora' })
  await cinema.getByRole('button', { name: /^Split/ }).click()
  await cinema.getByLabel(/^Amount of/).fill('5,5')
  await page.keyboard.press('Enter')
  await cinema.getByLabel(/^Category of .* part 2/).selectOption('Culture')
  await cinema.getByLabel(/^Who .* part 2/).selectOption('M')
  await cinema.getByLabel(/^Note of .* part 2/).fill('film')
  await page.keyboard.press('Enter')
}

test('goes from the files to the copied rows', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
  await page.goto('/')
  await checkPage(page)
  await page.getByRole('button', { name: 'Which files to add for A' }).click()
  await expect(page.getByRole('dialog', { name: 'Files you can add' })).toBeVisible()
  await checkPage(page)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Which files to add for A' })).toBeFocused()
  await loadMonth(page)
  await checkPage(page)
  await page.getByRole('button', { name: 'Go to the movements' }).click()

  await answer(page)
  await page.getByLabel('Select all of Bar Turin').check()
  await checkPage(page)
  await page.getByRole('button', { name: 'Default and texts of Digital' }).click()
  await checkPage(page)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Clear the selection' }).click()
  await page.locator('summary').click()
  await checkPage(page)

  await page.getByLabel('To', { exact: true }).fill('20/12')
  await page.keyboard.press('Enter')
  for (const name of ['Bar Turin', 'Market 24', 'Digital', 'Tempo Studio', 'Cinema Aurora']) {
    await page.getByRole('button', { name: `Lock the complete ones of ${name}`, exact: true }).click()
  }
  await checkPage(page)
  for (const [block, rows] of Object.entries(EXPECTED)) expect(await copyBlock(page, block)).toEqual(rows)

  await page.reload()
  for (const [block, rows] of Object.entries(EXPECTED)) expect(await copyBlock(page, block)).toEqual(rows)
  expect(errors).toEqual([])
})

test('finds the colors that are not in the palette', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => {
    const text = document.createElement('p')
    text.style.cssText = 'color: gray; background: linear-gradient(white, transparent); border-top-color: color-mix(in srgb, var(--jet) 40%, var(--ivory))'
    document.body.append(text)
    for (const color of ['red', 'black']) {
      const word = document.createElement('b')
      word.style.color = color
      text.append(word)
    }
  })
  const strange = await findStrangeColors(page)
  expect(strange).toContain('p color rgb(128, 128, 128)')
  expect(strange).toContain('b color rgb(255, 0, 0)')
  expect(strange).toContain('b color rgb(0, 0, 0)')
  expect(strange).toContain('p background-image rgb(255, 255, 255)')
  expect(strange.filter((color) => color.startsWith('p border-top-color'))).toEqual([])
})
