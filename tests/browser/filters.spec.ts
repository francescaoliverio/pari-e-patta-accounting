import { expect, test } from '@playwright/test'
import { checkPage } from './check-page.ts'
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

test('on a phone the filters are behind a button, that says how many are on', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const [toggle, status, ready] = [page.getByRole('button', { name: /^Filters/ }), page.getByRole('group', { name: 'Status' }), page.getByRole('button', { name: /^Ready/ })]
  /** Checks that the first group is on the page before any scrolling, and not under the bar at the bottom. */
  const seeFirstGroup = async () => {
    await page.evaluate(() => scrollTo(0, 0))
    const [group, bar] = [await page.getByRole('region', { name: 'Bar Turin' }).boundingBox(), await page.getByRole('region', { name: 'Copy', exact: true }).boundingBox()]
    expect((group?.y ?? 0) + (group?.height ?? Infinity)).toBeLessThan(bar?.y ?? 0)
  }
  await expect(toggle).toHaveText('Filters')
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expect(status).toBeHidden()
  await seeFirstGroup()
  await checkPage(page)

  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  await expect(status).toBeVisible()
  await checkPage(page)
  await ready.click()
  await toggle.click()
  await expect(toggle).toBeFocused()
  await expect(status).toBeHidden()
  await expect(toggle).toHaveText('Filters, 1 on')
  await seeFirstGroup()

  await toggle.press('Enter')
  await page.getByLabel('To', { exact: true }).fill('10/12')
  await page.keyboard.press('Enter')
  await expect(toggle).toHaveText('Filters, 2 on')
  await page.getByRole('button', { name: 'Clear the filters' }).click()
  await expect(toggle).toHaveText('Filters')
})

test('from 960 pixels the filters are always there, without a button', async ({ page }) => {
  for (const width of [960, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await expect(page.getByRole('group', { name: 'Status' })).toBeVisible()
    await expect(page.getByRole('button', { name: /^Filters/ })).toBeHidden()
  }
  await page.setViewportSize({ width: 959, height: 900 })
  await expect(page.getByRole('button', { name: /^Filters/ })).toBeVisible()
  await expect(page.getByRole('group', { name: 'Status' })).toBeHidden()
})

test('the filter that has the focus is still there when the page becomes narrow', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  const day = page.getByLabel('To', { exact: true })
  await day.fill('10/12')
  // Like a zoom of 150%
  await page.setViewportSize({ width: 853, height: 533 })
  await expect(day).toBeFocused()
  await expect(day).toHaveValue('10/12')
  const toggle = page.getByRole('button', { name: /^Filters/ })
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  // On the narrow page they stay open until the button closes them
  await page.getByRole('searchbox', { name: 'Find' }).focus()
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
})

test('the filters used on a wide page are closed when it becomes narrow', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.getByRole('button', { name: /^Ready/ }).click()
  await page.getByRole('searchbox', { name: 'Find' }).focus()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.getByRole('button', { name: 'Filters, 1 on' })).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByRole('group', { name: 'Status' })).toBeHidden()
})
