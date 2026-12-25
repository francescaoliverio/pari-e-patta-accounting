import { expect, test, type Page } from '@playwright/test'

/** Colors of the final logo, in the order of its shapes. The color of an eye comes before the one of its pupil. */
const COLORS = ['#6b3df5', '#055261', '#ecf76e', '#fcfdf2', '#02252c', '#fcfdf2', '#02252c']

/**
 * Finds the logo of the header.
 * @param page - Any screen.
 */
const findLogo = (page: Page) => page.getByRole('banner').locator('svg[viewBox="0 0 64 64"]')

/**
 * Reads the colors of the logo as they are now, written as in its file.
 * @param page - Any screen.
 */
function readLogoColors(page: Page): Promise<string[]> {
  return findLogo(page)
    .locator('path, circle')
    .evaluateAll((shapes) =>
      shapes.map((shape) => {
        const parts = getComputedStyle(shape).fill.match(/[\d.]+/g) ?? []
        return `#${parts.map((part) => Math.round(Number(part)).toString(16).padStart(2, '0')).join('')}`
      }),
    )
}

test('keeps the colors of the logo in both themes', async ({ page }) => {
  await page.goto('/')
  expect(await readLogoColors(page)).toEqual(COLORS)
  await page.getByRole('switch', { name: 'Dark theme' }).click()
  expect(await readLogoColors(page)).toEqual(COLORS)
})

test('shows the logo before the name, larger on the files screen', async ({ page }) => {
  await page.goto('/')
  // The logo says nothing: only the name is read
  await expect(page.getByRole('banner').getByRole('heading', { level: 1 })).toMatchAriaSnapshot('- heading "Pari e patta" [level=1]')
  await expect(findLogo(page)).toHaveAttribute('aria-hidden', 'true')
  expect(await findLogo(page).boundingBox()).toMatchObject({ width: 64, height: 64 })
  await page.getByRole('button', { name: 'View and change' }).click()
  expect(await findLogo(page).boundingBox()).toMatchObject({ width: 40, height: 40 })
})

test('keeps the logo next to the name on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/')
  const logo = await findLogo(page).boundingBox()
  const name = await page.getByText('Pari e patta', { exact: true }).boundingBox()
  if (!logo || !name) throw new Error('The logo or the name is not on the page')
  expect(name.y).toBeLessThan(logo.y + logo.height)
  expect(name.y + name.height).toBeGreaterThan(logo.y)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})
