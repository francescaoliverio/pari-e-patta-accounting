import { expect, test } from '@playwright/test'
import { checkPage } from './check-page.ts'
import { loadMonth } from './month.ts'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await loadMonth(page)
  await page.getByRole('button', { name: 'Go to the movements' }).click()
})

test('changes the period only when a day written by hand is complete, and in order', async ({ page }) => {
  await page.getByRole('button', { name: /^Filters/ }).click()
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
  await page.getByRole('button', { name: /^Filters/ }).click()
  const clear = page.getByRole('button', { name: 'Clear filters' })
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
  // Closed, the button takes the whole line
  expect((await toggle.boundingBox())?.width).toBeCloseTo((await page.getByLabel('Filters').boundingBox())?.width ?? 0, 0)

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
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await expect(toggle).toHaveText('Filters')
})

test('on a wide page the filters open beside the list, that takes their room when they are closed', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  const [toggle, status, group] = [page.getByRole('button', { name: /^Filters/ }), page.getByRole('group', { name: 'Status' }), page.getByRole('region', { name: 'Bar Turin' })]
  const sort = page.getByLabel('Sort by')
  /** Reads where an element is. */
  const place = async (element = group) => (await element.boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 }

  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expect(status).toBeHidden()
  const closed = await place()
  const [button, select] = [await place(toggle), await place(sort)]
  // The button is at the end of the line of the toolbar
  expect(button.x).toBeGreaterThan(select.x + select.width)
  expect(button.y).toBeLessThan(closed.y)
  expect(closed.x + closed.width).toBeCloseTo(button.x + button.width, 0)

  await toggle.click()
  // As wide as the button that clears, in the same column
  expect((await place(toggle)).width).toBeCloseTo((await place(page.getByRole('button', { name: 'Clear filters' }))).width, 0)
  const [open, aside] = [await place(), await place(page.getByLabel('Filters'))]
  expect(open.x + open.width).toBeLessThan(aside.x)
  expect(open.y).toBeCloseTo(closed.y, 0)
  await checkPage(page)
})

test('the filters stay open, and the focus stays there, when the width changes', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  const toggle = page.getByRole('button', { name: /^Filters/ })
  await toggle.click()
  const day = page.getByLabel('To', { exact: true })
  await day.fill('10/12')
  // Like a zoom of 150%
  await page.setViewportSize({ width: 853, height: 533 })
  await expect(day).toBeFocused()
  await expect(day).toHaveValue('10/12')
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
})

test('Tab goes from the toolbar to the button of the filters, and then into them', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  const toggle = page.getByRole('button', { name: /^Filters/ })
  await page.getByLabel('Sort by').focus()
  await page.keyboard.press('Tab')
  await expect(toggle).toBeFocused()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Clear filters' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByLabel('From', { exact: true })).toBeFocused()
})
