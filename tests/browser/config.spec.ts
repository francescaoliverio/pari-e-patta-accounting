import { AxeBuilder } from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { findStrangeColors } from './colors.ts'
import { loadMonth } from './month.ts'

test.use({ viewport: { width: 1440, height: 2400 } })

/**
 * Opens or closes a section of the settings.
 * @param page - Screen of the settings.
 * @param name - Title of the section.
 */
async function toggle(page: Page, name: string): Promise<void> {
  await page.getByRole('region', { name, exact: true }).locator('summary').click()
}

test('writes the first settings and rules without a file, and keeps them', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'View and change' }).click()
  const first = page.getByRole('group', { name: 'First person' })
  await first.getByLabel('Letter').fill('F')
  await first.getByLabel('Name', { exact: true }).fill('Alice')
  await first.getByLabel('Names of the account').fill('Alice Black\n\n  Black Alice ')
  await page.getByRole('group', { name: 'Second person' }).getByLabel('Names of the account').fill('Billie White')
  await toggle(page, 'Categories')
  await page.getByLabel('All the categories').fill('Groceries\nBar')
  await page.getByLabel('Always income').fill('Gifts')
  await page.getByLabel('Income when money comes in').fill('Gifts')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('main').getByText('Not saved. The same category')).toBeVisible()
  // What is written stays, and moving the category from one list to the other is enough
  await expect(page.getByLabel('Income when money comes in')).toHaveValue('Gifts')
  await expect(page.getByRole('button', { name: 'Add them' })).toHaveCount(0)
  await page.getByLabel('Always income').fill('')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('main').getByText('Not saved.')).toHaveCount(0)
  await page.getByRole('button', { name: 'Add them' }).click()
  await expect(page.getByLabel('All the categories')).toHaveValue('Groceries\nBar\nGifts')
  await expect(page.getByText('3 categories')).toBeVisible()

  await toggle(page, 'Rules')
  await page.getByLabel('Name of the new rule').fill('Bar Turin')
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Bar Turin' })
  await dialog.getByLabel('Category').selectOption('Bar')
  await dialog.getByRole('combobox', { name: /^For/ }).selectOption({ label: 'F' })
  await dialog.getByLabel('Text that contains').fill('BAR turin')
  await page.keyboard.press('Enter')
  await dialog.getByRole('button', { name: 'Close' }).click()
  await expect(page.getByRole('listitem').filter({ hasText: 'Bar Turin' })).toContainText('Bar, for F')
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect.soft(violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ html }) => html).join(', ')}`)).toEqual([])
  expect.soft(await findStrangeColors(page)).toEqual([])

  await page.reload()
  await expect(page.getByRole('region', { name: 'Files of Alice' })).toBeVisible()
  await expect(page.getByText('1 name saved, 1 not downloaded')).toBeVisible()
  await page.getByRole('button', { name: 'View and change' }).click()
  // With what is needed already written, every section starts closed
  await expect(first).toBeHidden()
  await toggle(page, 'People')
  await toggle(page, 'Categories')
  await expect(first.getByLabel('Names of the account')).toHaveValue('Alice Black\nBlack Alice')
  await expect(first.getByLabel('Names of the account')).toHaveAccessibleDescription(/^As the banks write them.* Not downloaded$/)
  await expect(first.getByLabel('Letter')).toHaveAccessibleDescription('Not downloaded')
  await expect(page.getByLabel('Income when money comes in')).toHaveValue('Gifts')
})

test('changes, finds and deletes the rules, and undo brings them back', async ({ page }) => {
  await page.goto('/')
  await loadMonth(page)
  await page.getByRole('button', { name: 'View and change' }).click()
  // The file has the people and the categories, and not what was recommended later
  for (const [name, count] of Object.entries({ People: 0, Categories: 0, 'Names from the bank': 1, Rules: 1 })) {
    await expect(page.getByRole('region', { name, exact: true }).locator('summary').getByText('Not downloaded')).toHaveCount(count)
  }
  await toggle(page, 'Rules')
  await expect(page.getByRole('button', { name: 'Add the recommended rules' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'PayPal Not downloaded' })).toBeVisible()
  await page.getByRole('button', { name: 'Rent', exact: true }).click()
  await page.getByRole('dialog').getByLabel('Name', { exact: true }).fill('Home')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog', { name: 'Home' })).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByLabel('Find a rule').fill('RENT')
  await expect(page.getByText(/^1 of \d+ rules$/)).toBeVisible()
  await page.getByRole('button', { name: 'Delete Home' }).click()
  await expect(page.getByLabel('Find a rule')).toBeFocused()
  await expect(page.getByText('No rule has “RENT”.')).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('button', { name: 'Delete Home' })).toBeVisible()
})

test('the words next to a button go on more lines before the button leaves their side', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 900 })
  await page.goto('/')
  await page.getByRole('button', { name: 'View and change' }).click()
  await toggle(page, 'Categories')
  await page.getByLabel('Always income').fill('Salary\nExtra')
  await page.keyboard.press('Tab')
  for (const [text, name] of [
    [/^Used in the income/, 'Add them'],
    [/^Every change applies at once/, 'Go to the files'],
  ] as const) {
    const [words, button] = [await page.getByText(text).boundingBox(), await page.getByRole('button', { name }).boundingBox()]
    expect(button?.x).toBeGreaterThanOrEqual((words?.x ?? 0) + (words?.width ?? 0))
  }
})
