import { expect, test } from '@playwright/test'

test('each kind of button takes the color of the other one, and a disabled one does not change', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'View and change' }).click()
  await page.getByRole('region', { name: 'Rules' }).locator('summary').click()
  /** Reads the background of a button, before and with the mouse on it. */
  const read = async (name: string) => {
    const button = page.getByRole('button', { name })
    /** Reads it as it is now. */
    const readColor = () => button.evaluate((element) => getComputedStyle(element).backgroundColor)
    await page.mouse.move(0, 0)
    const before = await readColor()
    await button.hover()
    return [before, await readColor()]
  }
  const main = await read('Go to the files')
  expect(main[0]).not.toBe(main[1])
  expect(await read('Add the recommended rules')).toEqual(main.toReversed())
  const disabled = await read('Add a rule')
  expect(disabled[0]).toBe(disabled[1])
  expect(main).not.toContain(disabled[0])
})
