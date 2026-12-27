import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'
import { findStrangeColors } from './colors.ts'

/**
 * Checks the accessibility and the colors of the page as it is now.
 * @param page - Any screen, with the open dialog if there is one.
 */
export async function checkPage(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze()
  expect.soft(violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ html }) => html).join(', ')}`)).toEqual([])
  expect.soft(await findStrangeColors(page)).toEqual([])
}
