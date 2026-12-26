import { expect, test } from '@playwright/test'
import { checkPage } from './check-page.ts'

test('a browser without Temporal sees the logo, the name and which versions it needs', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
  await page.addInitScript(() => {
    Reflect.deleteProperty(globalThis, 'Temporal')
  })
  await page.goto('/')
  await expect(page.getByText('It needs Safari 27.3, Chrome 144, Firefox 139, or a newer version.')).toBeVisible()
  await expect(page.getByRole('main')).toMatchAriaSnapshot('- heading "Pari e patta" [level=1]')
  for (const width of [1440, 320]) {
    await page.setViewportSize({ width, height: 800 })
    const [logo, name] = [await page.locator('h1 svg').boundingBox(), await page.getByText('Pari e patta', { exact: true }).boundingBox()]
    if (!logo || !name) throw new Error('The logo or the name is not on the page')
    expect(logo).toMatchObject({ width: 64, height: 64 })
    // Next to each other, with the name in the middle of the logo
    expect(name.x).toBeGreaterThan(logo.x + logo.width)
    expect(Math.abs(name.y + name.height / 2 - (logo.y + logo.height / 2))).toBeLessThan(2)
    expect(name.x + name.width).toBeLessThanOrEqual(width)
  }
  await checkPage(page)
  expect(errors).toEqual([])
})
