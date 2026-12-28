import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { preview } from 'vite'
import { writeSmallPng } from './small-png.mjs'

/** @typedef {import('@playwright/test').Page} Page */

/** Where the README looks for the pictures. */
const FOLDER = 'assets'

/** The most bytes of a picture, so that the README opens quickly. */
const MAX_BYTES = 150_000

const COMPUTER = { width: 1440, height: 1000 }
const PHONE = { width: 390, height: 844 }

/** @type {{ name: string, theme: 'light' | 'dark', viewport: { width: number, height: number }, open: (page: Page) => Promise<void> }[]} */
const PICTURES = [
  { name: 'movements-light', theme: 'light', viewport: COMPUTER, open: openGroup },
  { name: 'movements-dark', theme: 'dark', viewport: COMPUTER, open: openGroup },
  { name: 'filters-light', theme: 'light', viewport: COMPUTER, open: openFilters },
  { name: 'filters-dark', theme: 'dark', viewport: COMPUTER, open: openFilters },
  { name: 'files', theme: 'light', viewport: COMPUTER, open: openFiles },
  { name: 'files-dark', theme: 'dark', viewport: COMPUTER, open: openFiles },
  { name: 'settings-and-rules', theme: 'light', viewport: COMPUTER, open: openConfig },
  { name: 'settings-and-rules-dark', theme: 'dark', viewport: COMPUTER, open: openConfig },
  { name: 'movements-phone', theme: 'light', viewport: PHONE, open: openMovements },
  { name: 'movements-phone-dark', theme: 'dark', viewport: PHONE, open: filterBySource },
]

/**
 * Loads the invented data in the empty app.
 * @param {Page} page - Empty app.
 */
async function openFiles(page) {
  await page.getByRole('button', { name: 'Try it with invented data' }).click()
  await page.getByRole('button', { name: 'Go to the movements' }).waitFor()
}

/**
 * Opens the settings of the invented data, with the list of the rules.
 * @param {Page} page - Empty app.
 */
async function openConfig(page) {
  await openFiles(page)
  await page.getByRole('button', { name: 'View and change' }).click()
  await page.getByRole('region', { name: 'Rules', exact: true }).locator('summary').click()
}

/**
 * Opens the invented movements.
 * @param {Page} page - Empty app.
 */
async function openMovements(page) {
  await openFiles(page)
  await page.getByRole('button', { name: 'Go to the movements' }).click()
}

/**
 * Opens the invented movements, with the rows of the first group.
 * @param {Page} page - Empty app.
 */
async function openGroup(page) {
  await openMovements(page)
  await page.getByRole('button', { name: 'Open Market 24' }).click()
}

/**
 * Opens the first group of the invented movements, and the filters.
 * @param {Page} page - Empty app.
 */
async function openFilters(page) {
  await openGroup(page)
  await page.getByRole('button', { name: 'Filters', exact: true }).click()
}

/**
 * Keeps only the movements of ING, then closes the filters, so that their button shows the count.
 * @param {Page} page - Empty app.
 */
async function filterBySource(page) {
  await openMovements(page)
  const filters = page.getByRole('button', { name: /^Filters/ })
  await filters.click()
  await page.getByRole('button', { name: /^ING/ }).click()
  await filters.click()
  // The clicks moved the page down
  await page.evaluate(() => window.scrollTo(0, 0))
}

/**
 * Reads the pixels of a picture. The browser does it, so no library is needed.
 * @param {Page} page - Empty page.
 * @param {Buffer} png - Picture as the browser took it.
 */
async function readPixels(page, png) {
  const pixels = await page.evaluate(
    async (source) => {
      const image = await createImageBitmap(await (await fetch(source)).blob())
      const context = new OffscreenCanvas(image.width, image.height).getContext('2d')
      context?.drawImage(image, 0, 0)
      return new Uint8Array(context?.getImageData(0, 0, image.width, image.height).data ?? []).toBase64()
    },
    `data:image/png;base64,${png.toString('base64')}`,
  )
  return Buffer.from(pixels, 'base64')
}

const server = await preview({ preview: { port: 4181, strictPort: true } })
const browser = await chromium.launch()
try {
  const reader = await browser.newPage()
  mkdirSync(FOLDER, { recursive: true })
  for (const { name, theme, viewport, open } of PICTURES) {
    const context = await browser.newContext({ baseURL: 'http://localhost:4181', viewport, deviceScaleFactor: 1.5, colorScheme: theme, reducedMotion: 'reduce' })
    const page = await context.newPage()
    await page.goto('/')
    await open(page)
    // Away from the button that was clicked last, that has another color under the pointer
    await page.mouse.move(0, 0)
    const png = await page.screenshot({ animations: 'disabled' })
    const small = writeSmallPng(viewport.width * 1.5, await readPixels(reader, png))
    if (small.length > MAX_BYTES) throw new Error(`${name}.png is ${small.length} bytes, more than ${MAX_BYTES}`)
    writeFileSync(`${FOLDER}/${name}.png`, small)
    console.log(`${FOLDER}/${name}.png: ${small.length} bytes`)
    await context.close()
  }
} finally {
  await browser.close()
  await server.close()
}
