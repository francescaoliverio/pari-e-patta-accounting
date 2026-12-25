import { expect, test, type Page } from '@playwright/test'
import { loadMonth } from './month.ts'

/**
 * Opens the same browser on a second tab.
 * @param page - First tab.
 */
async function openSecondTab(page: Page): Promise<Page> {
  const second = await page.context().newPage()
  await second.goto('/')
  return second
}

test('two open tabs keep the same work', async ({ page }) => {
  await page.goto('/')
  const second = await openSecondTab(page)
  await loadMonth(page)
  for (const tab of [page, second]) await expect(tab.getByText(/^(ing-f\.csv|satispay-f\.xlsx|ing-m\.csv)$/)).toHaveCount(3)
})

test('a session deleted in a tab does not come back from the other', async ({ page }) => {
  await page.goto('/')
  await loadMonth(page)
  const second = await openSecondTab(page)
  // Before it is drawn, a tab does not listen to the others yet
  await second.getByRole('button', { name: /^Files, settings and rules/ }).waitFor()
  await page.getByRole('button', { name: 'Clear the session' }).click()
  await page.getByRole('button', { name: 'Delete everything' }).click()
  await second.getByRole('button', { name: /^Files, settings and rules/ }).click()
  await expect(second.getByText('ing-f.csv')).toHaveCount(0)
  await second.reload()
  await expect(second.getByText('ing-f.csv')).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('session'))).toBeNull()
})
