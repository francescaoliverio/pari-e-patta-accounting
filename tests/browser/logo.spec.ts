import { expect, test, type Page } from '@playwright/test'
import { loadMonth } from './month.ts'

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

/**
 * Counts the rows of the header, from the middle of what can be seen in it.
 * @param page - Any screen.
 */
function countHeaderRows(page: Page): Promise<number> {
  return page.getByRole('banner').evaluate((header) => {
    const middles = [...header.querySelectorAll('h1 > svg, h1 > span, button, input')].flatMap((element) => {
      const { top, width, height } = element.getBoundingClientRect()
      return width > 1 ? [top + height / 2] : []
    })
    return middles.filter((middle, index) => middles.findIndex((other) => Math.abs(other - middle) < 10) === index).length
  })
}

test('shows only the logo and the buttons in one row on a phone, and keeps the name for who listens', async ({ page }) => {
  await page.goto('/')
  await loadMonth(page)
  const name = page.getByRole('banner').getByText('Pari e patta', { exact: true })
  /** Tells whether the name can be seen. */
  const isWide = async () => ((await name.boundingBox())?.width ?? 0) > 1
  for (const screen of ['files', 'movements']) {
    if (screen === 'movements') await page.getByRole('button', { name: 'Go to the movements' }).click()
    for (const width of [320, 360, 390, 479, 480]) {
      await page.setViewportSize({ width, height: 800 })
      expect(await countHeaderRows(page), `${screen}, ${width} pixels`).toBe(1)
      expect(await isWide()).toBe(width >= 480)
      await expect(findLogo(page)).toBeInViewport({ ratio: 1 })
      await expect(page.getByRole('banner')).toMatchAriaSnapshot('- heading "Pari e patta" [level=1]')
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    }
  }
})
