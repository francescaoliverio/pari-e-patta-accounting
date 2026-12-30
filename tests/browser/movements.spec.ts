import { expect, test } from '@playwright/test'
import { loadMonth } from './month.ts'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await loadMonth(page)
  await page.getByRole('button', { name: 'Go to the movements' }).click()
})

test('the bar at the bottom says only what happens on this screen', async ({ page }) => {
  const bar = page.getByRole('region', { name: 'Copy', exact: true })
  const start = bar.getByText('Copy the movements marked as done, then paste them in the sheet.')
  await expect(start).toBeVisible()
  await page.getByRole('button', { name: 'Lock the complete ones of Bar Turin' }).click()
  await expect(bar.getByText('3 movements locked.')).toBeVisible()
  // What was said before a selection is still there after it, and no longer when the screen opens again
  await page.getByLabel('Select all of Market 24').check()
  await page.getByRole('button', { name: 'Clear the selection' }).click()
  await expect(bar.getByText('3 movements locked.')).toBeVisible()
  await page.getByRole('button', { name: /^Files, settings and rules/ }).click()
  await page.getByRole('button', { name: 'Go to the movements' }).click()
  await expect(start).toBeVisible()
})

test('a letter on a menu of the selection does not change the movements', async ({ page }) => {
  await page.getByLabel('Select all of Bar Turin').check()
  await page.getByLabel('Category for the selected movements').press('s')
  await expect(page.getByText('3 movements selected')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible()
  await expect(page.getByText(/changed to/)).toHaveCount(0)
})

test('the dialog stays on its name when a text is removed', async ({ page }) => {
  await page.getByLabel('Name in the sheet, Emp Digital').fill('Digital')
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Default and texts of Digital' }).click()
  await page.getByRole('button', { name: 'Stop recognizing emp digital' }).click()
  await expect(page.getByRole('dialog', { name: 'Digital', exact: true })).toBeVisible()
})

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 900, height: 700 },
  { width: 390, height: 844 },
]) {
  test(`the focus is never under the bar at the bottom, on a page of ${viewport.width} pixels`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.getByLabel('Group by').selectOption('none')
    await page
      .getByLabel(/^Select Bar Turin/)
      .first()
      .check()
    await page.getByLabel('Sort by').focus()
    const bar = page.getByRole('region', { name: 'Selected movements' })
    /** Says where the focus is: in the bar, under it, or where it can be seen. */
    const findFocus = () =>
      bar.evaluate((element) => {
        const focused = document.activeElement ?? document.body
        if (element.contains(focused)) return 'bar'
        return focused.getBoundingClientRect().bottom > element.getBoundingClientRect().top + 1 ? 'under' : 'list'
      })
    // Every movement has some stops, and then comes the bar
    let stops = 0
    for (let place = 'list'; place !== 'bar'; stops += 1) {
      await page.keyboard.press('Tab')
      place = await findFocus()
      expect(place).not.toBe('under')
    }
    expect(stops).toBeGreaterThan(50)
  })
}

test('the filters are in columns above the list, or beside it, and never narrower than 10rem', async ({ page }) => {
  const [filters, status, source, list] = [page.getByLabel('Filters'), ...['Status', 'Source'].map((name) => page.getByRole('group', { name })), page.getByLabel('Find a movement')]
  /** Reads where an element is. */
  const place = async (element = filters) => (await element?.boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 }
  await page.getByRole('button', { name: 'Filters', exact: true }).click()
  for (const width of [1440, 1024, 1023, 893, 640, 390, 360]) {
    await page.setViewportSize({ width, height: 900 })
    const [all, last, other, field] = [await place(filters), await place(status), await place(source), await place(list)]
    if (width >= 1024) expect(field.x + field.width).toBeLessThan(all.x)
    else {
      // Between the toolbar and the movements
      expect(field.y + field.height).toBeLessThan(all.y)
      expect(all.y + all.height).toBeLessThan((await place(page.getByRole('region', { name: 'Bar Turin' }))).y)
      // No column is narrower than 10rem: where two of them and the space between do not fit, there is one
      expect(other.width).toBeGreaterThanOrEqual(160)
      if (all.width >= 344) expect(all.width).toBeGreaterThan(other.width * 1.9)
      // The status comes last, as wide as the others
      expect(last.width).toBeCloseTo(other.width, 0)
      expect(last.y > other.y || last.x > other.x).toBe(true)
      // The whole day can be read
      expect(await page.getByLabel('From', { exact: true }).evaluate((day) => day.scrollWidth <= day.clientWidth)).toBe(true)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
})

test('Tab goes from a group of buttons to the next one, and the arrows move inside it', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Where focusgroup does not exist, Tab stops at every button')
  await page.getByRole('button', { name: 'Filters', exact: true }).click()
  /** Finds a choice of a filter. */
  const option = (filter: string, name: RegExp) => page.getByRole('group', { name: filter }).getByRole('button', { name })
  await option('Status', /^To review/).click()
  await page.keyboard.press('ArrowDown')
  await expect(option('Status', /^Ready/)).toBeFocused()
  // Moving is not choosing
  await expect(option('Status', /^To review/)).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Tab')
  await expect(option('Account of', /^All/)).toBeFocused()
  await option('Status', /^All/).click()

  await page.getByRole('button', { name: 'Open Cinema Aurora' }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByLabel('Select all of Cinema Aurora')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByLabel('Name in the sheet, Cinema Aurora')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Default and texts of Cinema Aurora' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Expenses F' })).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('button', { name: 'Income F' })).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('button', { name: 'Expenses M' })).toBeFocused()
})

test('the bar keeps its buttons together, at any width', async ({ page }) => {
  await page.getByLabel('Select all of Bar Turin').check()
  for (const width of [1440, 1200, 960, 700, 390]) {
    await page.setViewportSize({ width, height: 900 })
    const tops = await Promise.all(['Done', 'Exclude', 'Clear the selection'].map(async (name) => (await page.getByRole('button', { name, exact: true }).boundingBox())?.y))
    expect(new Set(tops).size).toBe(1)
  }
})

test('a dialog stays inside a low page, scrolls, and closes with Esc', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 500 })
  await page.getByRole('button', { name: /^Files, settings and rules/ }).click()
  const opener = page.getByRole('button', { name: 'Which files to add for M' })
  await opener.click()
  const dialog = page.getByRole('dialog')
  const box = await dialog.boundingBox()
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(500)
  const end = dialog.getByText('Settings and rules are in a file made by this app')
  await expect(end).not.toBeInViewport()
  await page.keyboard.press('Tab')
  await page.keyboard.press('End')
  await expect(end).toBeInViewport()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(opener).toBeFocused()
})

test('a dialog with a long title can be used on a very low page', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 256 })
  const name = 'Cinema Aurora, the one near the station that is open also on Mondays'
  await page.getByLabel('Name in the sheet, Cinema Aurora').fill(name)
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: `Default and texts of ${name}` }).click()
  const dialog = page.getByRole('dialog')
  const field = dialog.getByLabel('Name', { exact: true })
  await field.evaluate((element) => element.scrollIntoView({ block: 'center' }))
  const isInside = await field.evaluate((element) => {
    const [shape, box] = [element.closest('dialog')?.getBoundingClientRect(), element.getBoundingClientRect()]
    return shape !== undefined && box.top >= shape.top && box.bottom <= shape.bottom
  })
  expect(isInside).toBe(true)
})

test('Esc in a field of the dialog closes it without saving what was being written', async ({ page }) => {
  const opener = page.getByRole('button', { name: 'Default and texts of Cinema Aurora' })
  await opener.click()
  await page.getByRole('dialog').getByLabel('Name', { exact: true }).fill('Wrong name')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(opener).toBeFocused()
  await expect(page.getByLabel('Name in the sheet, Wrong name')).toHaveCount(0)
})

test('the groups show their whole name and total on a small phone', async ({ page }) => {
  for (const width of [390, 360, 320]) {
    await page.setViewportSize({ width, height: 800 })
    const group = page.getByRole('region', { name: 'Market 24' })
    const cut = await group.evaluate((element) => {
      const { right } = element.getBoundingClientRect()
      const name = element.querySelector<HTMLInputElement>('h2 input')
      return [...element.querySelectorAll('strong, button')].filter((item) => item.getBoundingClientRect().right > right).length + (name && name.scrollWidth <= name.clientWidth ? 0 : 1)
    })
    expect(cut).toBe(0)
  }
})

test('a long name keeps its buttons next to it on a wide page', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 800 })
  await page.getByLabel('Name in the sheet, Cinema Aurora').fill('Cinema Aurora, the one near the station')
  await page.keyboard.press('Enter')
  const [name, button] = await Promise.all(
    [page.getByLabel('Name in the sheet, Cinema Aurora, the'), page.getByRole('button', { name: 'Default and texts of Cinema' })].map((item) => item.boundingBox()),
  )
  expect(button?.y).toBeLessThan((name?.y ?? 0) + (name?.height ?? 0))
})

test('the page does not move while a note is written', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 600 })
  await page.getByLabel('Group by').selectOption('none')
  const field = page.getByLabel(/^Note of/).nth(4)
  // In the lower half of the page, with other rows below
  await field.evaluate((element) => window.scrollBy(0, element.getBoundingClientRect().top - 380))
  const before = await page.evaluate(() => scrollY)
  expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight - scrollY)).toBeGreaterThan(100)
  await field.click()
  await page.keyboard.type('dinner')
  expect(await page.evaluate(() => scrollY)).toBe(before)
})

test('Esc closes an open menu of the dialog, and not the dialog', async ({ page }) => {
  await page.getByRole('button', { name: 'Default and texts of Cinema Aurora' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Where to look').click()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
})

test('undoing a join brings the dialog back to the name it was opened for', async ({ page }) => {
  await page.getByRole('button', { name: 'Default and texts of Emp Digital' }).click()
  await page.getByRole('dialog').getByLabel('Name', { exact: true }).fill('Bar Turin')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog', { name: 'Bar Turin' })).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).focus()
  await page.keyboard.press('ControlOrMeta+z')
  await expect(page.getByRole('dialog', { name: 'Emp Digital' })).toBeVisible()
})

test('a selected row stays inside the shape of its group', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 900 })
  await page.getByRole('button', { name: 'Open Market 24' }).click()
  await page.getByLabel('Select all of Market 24').check()
  const group = page.getByRole('region', { name: 'Market 24' })
  const isOut = await group.evaluate((element) => {
    const [shape, row] = [element.getBoundingClientRect(), [...element.querySelectorAll('tr')].at(-1)?.getBoundingClientRect()]
    return row !== undefined && element.contains(document.elementFromPoint(shape.right - 2, row.bottom - 2))
  })
  expect(isOut).toBe(false)
})

test('excluded movements can have another name, one by one or as a group', async ({ page }) => {
  await page.getByLabel('Name in the sheet, Rent').fill('House')
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Name in the sheet, House')).toBeFocused()
  await page.getByRole('button', { name: /^Filters/ }).click()
  await page
    .getByRole('group', { name: 'Status' })
    .getByRole('button', { name: /^Excluded/ })
    .click()
  await page.getByLabel('Group by').selectOption('none')
  const field = page.getByLabel('Name of Claude Smith, 10/12')
  await expect(field).toHaveValue('House')
  await field.fill('Home')
  await page.keyboard.press('Enter')
  await expect(field).toHaveValue('Home')
  await expect(page.getByRole('row').filter({ hasText: 'Claude Smith' }).getByText('Excluded, by you')).toBeVisible()
})

test('one box selects all the movements that pass the filters', async ({ page }) => {
  const box = page.getByLabel('Select all the movements shown')
  await page.getByLabel('Find a movement').fill('market')
  await box.check()
  await expect(page.getByText('2 movements selected')).toBeVisible()
  await page.getByRole('button', { name: 'Clear the search' }).click()
  expect(await box.evaluate((element: HTMLInputElement) => element.indeterminate)).toBe(true)
  await box.check()
  await expect(page.getByText('13 movements selected')).toBeVisible()
  await box.uncheck()
  await expect(page.getByText(/movements selected/)).toHaveCount(0)
})

test('the bar shows what the selected movements have in common, and stays while it changes', async ({ page }) => {
  const [name, category, owner, note] = ['Name', 'Category', 'For,', 'Note'].map((field) => page.getByLabel(new RegExp(`^${field} for the selected movements`)))
  if (!name || !category || !owner || !note) throw new Error('A field is missing')
  await page.getByLabel('Select all of Bar Turin').check()
  await expect(name).toHaveValue('Bar Turin')
  await expect(category).toHaveValue('Bar')
  await expect(owner.locator('option:checked')).toHaveText('2')
  await expect(note).toHaveValue('')

  await note.fill('dinner in Milan')
  await page.keyboard.press('Enter')
  await expect(note).toBeFocused()
  const bar = page.getByRole('region', { name: 'Selected movements' })
  for (const [choice, said] of [
    ['', '3 movements without a “For” of their own.'],
    ['2', '“For” is now 2 in 3 movements.'],
    ['M', '“For” is now M in 3 movements.'],
  ] as const) {
    await owner.selectOption(choice === '' ? '' : { label: choice })
    await expect(bar.getByText(said, { exact: true })).toBeVisible()
  }
  await expect(page.getByText('3 movements selected')).toBeVisible()
  await expect(note).toHaveValue('dinner in Milan')
  await expect(owner.locator('option:checked')).toHaveText('M')

  await page.getByLabel('Select all of Market 24').check()
  await expect(name).toHaveAttribute('placeholder', 'Several names')
  await expect(name).toHaveValue('')
  await expect(category).toHaveValue('')
  await expect(category.getByRole('option').first()).toHaveText('Several categories')
  await expect(note).toHaveAttribute('placeholder', 'Several notes')

  await page.getByRole('button', { name: 'Exclude', exact: true }).click()
  await expect(page.getByText(/movements selected/)).toHaveCount(0)
})

test('a rule can look for the type of the movements', async ({ page }) => {
  await page.getByRole('button', { name: 'Default and texts of Cinema Aurora' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Where to look').selectOption('in the type')
  await expect(dialog.getByText(/^Types in these files: .*Dalla Banca/)).toBeVisible()
  await dialog.getByLabel('Text that contains').fill('a un Negozio')
  await expect(dialog.getByText('Takes 2 movements in these files.')).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(dialog.getByRole('listitem').filter({ hasText: 'contains “a un negozio” in the type' })).toBeVisible()
})
