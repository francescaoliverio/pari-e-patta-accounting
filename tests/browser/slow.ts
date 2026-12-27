import type { Page } from '@playwright/test'

/**
 * Makes the browser take longer to read the files whose name starts with "slow", as if they were big.
 * @param page - Page that is not open yet.
 */
export async function slowFiles(page: Page): Promise<void> {
  await page.addInitScript(() => {
    /** Waits before reading a slow file. */
    File.prototype.bytes = async function (this: File) {
      if (this.name.startsWith('slow')) await new Promise((resolve) => setTimeout(resolve, 800))
      return new Response(this).bytes()
    }
  })
}

/**
 * Makes the code of the demo arrive late.
 * @param page - Any page.
 */
export async function slowDemo(page: Page): Promise<void> {
  await page.route(/demo-.*\.js$/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 500))
    await route.continue()
  })
}
