import { expect, test } from '@playwright/test'
import { loadMonth } from './month.ts'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await loadMonth(page)
  await page.getByRole('button', { name: 'Go to the movements' }).click()
})

test('changes the period only when a day written by hand is complete, and in order', async ({ page }) => {
  const field = page.getByLabel('To', { exact: true })
  const all = page.getByRole('group', { name: 'Status' }).getByRole('button', { name: /^All/ })
  await expect(all).toHaveText(/13$/)
  await field.focus()
  await field.fill('10/12')
  await expect(all).toHaveText(/13$/)
  await page.keyboard.press('Enter')
  await expect(field).toHaveValue('10/12/2026')
  await expect(all).toHaveText(/8$/)
  // What is not a day goes back to the one before
  await field.fill('31/2')
  await page.keyboard.press('Tab')
  await expect(field).toHaveValue('10/12/2026')
  await expect(page.getByRole('status')).toContainText('“31/2” is not a day')
  // So does a period that ends before it starts
  const from = page.getByLabel('From', { exact: true })
  await from.fill('11/12')
  await page.keyboard.press('Enter')
  await expect(from).toHaveValue('01/12/2026')
  await expect(page.getByRole('status')).toContainText('“From” cannot be after “To”')
  await field.fill('')
  await page.keyboard.press('Enter')
  await expect(all).toHaveText(/13$/)
})

test('one button clears the filters and the days, and leaves the search as it is', async ({ page }) => {
  const clear = page.getByRole('button', { name: 'Clear the filters' })
  await page.getByLabel('Find a movement').fill('bar')
  await expect(clear).toBeDisabled()
  await page.getByLabel('To', { exact: true }).fill('10/12')
  await page.keyboard.press('Enter')
  await expect(clear).toBeEnabled()
  await page
    .getByRole('group', { name: 'Source' })
    .getByRole('button', { name: /^Satispay/ })
    .click()
  await clear.click()
  await expect(clear).toBeDisabled()
  await expect(page.getByLabel('To', { exact: true })).toHaveValue('28/12/2026')
  await expect(page.getByRole('group', { name: 'Source' }).getByRole('button', { name: /^All/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByLabel('Find a movement')).toHaveValue('bar')
  await expect(page.getByRole('status')).toContainText('Filters cleared.')
  // The button is off but still there, and the keyboard goes on from it
  await expect(clear).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByLabel('From', { exact: true })).toBeFocused()
})
