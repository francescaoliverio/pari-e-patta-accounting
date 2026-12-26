import { expect, test, type Page } from '@playwright/test'
import { loadMonth } from './month.ts'

/** What has to be read in one line: the days, the sources and the categories. */
const WORDS = ['01/12', 'Satispay', 'Groceries']

/**
 * Lists what does not fit in the open tables: the ones that scroll sideways, and the words that are cut in the middle or not there.
 * @param page - Movements screen.
 */
function findProblems(page: Page): Promise<string[]> {
  return page.getByRole('main').evaluate((main, words) => {
    /** Counts the lines of the words of an element. */
    const countLines = (element: Element) => {
      const range = document.createRange()
      range.selectNodeContents(element)
      return new Set([...range.getClientRects()].map(({ top }) => top)).size
    }
    const tables = [...main.querySelectorAll('section table')]
    const wide = tables.flatMap((table) => {
      const box = table.parentElement
      return box && box.scrollWidth > box.clientWidth ? [`${table.getAttribute('aria-label')} is ${box.scrollWidth - box.clientWidth} pixels too wide`] : []
    })
    const cells = [...main.querySelectorAll('section td')].filter((cell) => cell.childElementCount === 0)
    const menus = [...main.querySelectorAll<HTMLSelectElement>('section td select')]
    const lowest = Math.min(...menus.map((menu) => menu.offsetHeight))
    const cut = words.filter((word) => {
      const [places, fields] = [cells.filter((cell) => cell.textContent === word), menus.filter((menu) => menu.selectedOptions[0]?.text === word)]
      return places.length + fields.length === 0 || places.some((place) => countLines(place) > 1) || fields.some((field) => field.offsetHeight > lowest)
    })
    return [...wide, ...cut.map((word) => `${word} is not on one line`)]
  }, WORDS)
}

// A scrollbar that is always there takes 15 of the 1280 pixels
for (const width of [1280, 1265]) {
  test(`the tables fit in ${width} pixels, with their short words on one line`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/')
    await loadMonth(page)
    await page.getByRole('button', { name: 'Go to the movements' }).click()
    await page.getByRole('button', { name: 'Open all' }).click()
    expect(await findProblems(page)).toEqual([])
    // With the column of the name
    for (const grouping of ['none', 'category', 'owner', 'state']) {
      await page.getByLabel('Group by').selectOption(grouping)
      expect(await findProblems(page), grouping).toEqual([])
      const cut = await page.getByLabel(/^Name of/).evaluateAll((fields: HTMLInputElement[]) => fields.filter((field) => field.scrollWidth > field.clientWidth).map(({ value }) => value))
      expect(cut).not.toContain('Market 24')
    }
    // Locked movements have words in the place of the menus
    await page.getByLabel('Select all the movements shown').check()
    await page.getByRole('button', { name: 'Done', exact: true }).click()
    expect((await findProblems(page)).filter((problem) => problem.includes('wide'))).toEqual([])
  })
}
