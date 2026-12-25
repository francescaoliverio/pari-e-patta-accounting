import { expect, test } from '@playwright/test'

test('serves every icon of the page as an image', async ({ page }) => {
  await page.goto('/')
  const icons = await page.locator('link[rel="icon"], link[rel="apple-touch-icon"]').evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''))
  expect(icons).toEqual(['/favicon.ico', '/favicon.svg', '/apple-touch-icon.png'])
  for (const icon of icons) {
    const response = await page.request.get(icon)
    // A missing file is answered with the page, and a good status
    expect(response.headers()['content-type'], icon).toMatch(/^image\//)
  }
})

test('describes the page and its image to who receives the link', async ({ page }) => {
  await page.goto('/')
  /** Reads a tag of the preview. */
  const read = async (property: string) => (await page.locator(`meta[property="og:${property}"]`).getAttribute('content')) ?? ''
  expect(await read('title')).toBe(await page.title())
  expect(await read('description')).toBe(await page.locator('meta[name="description"]').getAttribute('content'))
  expect(await read('image:alt')).not.toBe('')

  // The address must be the whole one of the real site: here only its path can be tried
  const image = new URL(await read('image'))
  expect(image.origin).toBe(new URL(await read('url')).origin)
  const response = await page.request.get(image.pathname)
  expect(response.headers()['content-type']).toBe('image/png')
  // A PNG has its width and height in the bytes from 16 to 23
  const bytes = await response.body()
  expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)].map(String)).toEqual([await read('image:width'), await read('image:height')])
})
