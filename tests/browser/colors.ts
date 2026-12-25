import type { Page } from '@playwright/test'

/** Red, green and blue, from 0 to 255. */
type Point = readonly [number, number, number]

/** Where a color is used: element, property and value. */
type UsedColor = { place: string; color: string }

/** The nine colors of `src/styles/tokens.css`. */
const PALETTE = ['--jet', '--teal', '--ivory', '--lavender', '--periwinkle', '--violet', '--mauve', '--tangerine', '--lemony']

const PROPERTIES = [
  ...['color', 'background-color', 'background-image', 'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color', 'outline-color'],
  ...['box-shadow', 'text-shadow', 'text-decoration-color', 'column-rule-color', 'caret-color', 'accent-color', 'scrollbar-color'],
  ...['-webkit-text-fill-color', '-webkit-text-stroke-color'],
]

/** Parts of an element that have colors of their own, and the elements that have them. */
const PSEUDO_ELEMENTS = {
  '::before': '*',
  '::after': '*',
  '::marker': 'li, summary',
  '::placeholder': 'input',
  '::backdrop': 'dialog[open]',
  '::file-selector-button': 'input[type=file]',
  '::picker(select)': 'select',
  '::picker-icon': 'select',
  '::checkmark': 'option',
}

/**
 * Reads the computed colors of every element of the page, and gives the ones that are neither in the palette nor a mix of two of its colors.
 * @param page - Page as it is now, with the open dialog if there is one.
 */
export async function findStrangeColors(page: Page): Promise<string[]> {
  const palette = (await page.evaluate(readPalette, PALETTE)).map(toPoint).filter((point) => point !== null)
  if (palette.length !== PALETTE.length) throw new Error('A color of the palette is missing')
  const used = await page.evaluate(readColors, { properties: PROPERTIES, pseudoElements: PSEUDO_ELEMENTS })
  return used.filter(({ color }) => !isFromPalette(color, palette)).map(({ place, color }) => `${place} ${color}`)
}

/**
 * Writes the colors of the palette the way the browser computes them. It runs inside the page.
 * @param names - Custom properties.
 */
function readPalette(names: string[]): string[] {
  const probe = document.createElement('i')
  document.body.append(probe)
  const colors = names.map((name) => {
    probe.style.color = `var(${name}, transparent)`
    return getComputedStyle(probe).color
  })
  probe.remove()
  return colors
}

/**
 * Lists the colors of every element, each one once for kind of element. It runs inside the page.
 * @param options - What to read.
 * @param options.properties - Properties that hold a color.
 * @param options.pseudoElements - Selector of the elements that have each one.
 */
function readColors(options: { properties: string[]; pseudoElements: Record<string, string> }): UsedColor[] {
  const used = new Map<string, UsedColor>()
  for (const element of document.querySelectorAll('html, body, body *')) {
    const pseudoElements = Object.entries(options.pseudoElements).flatMap(([pseudo, selector]) => (element.matches(selector) ? [pseudo] : []))
    const properties = element instanceof SVGElement ? [...options.properties, 'fill', 'stroke'] : options.properties
    for (const pseudo of ['', ...pseudoElements]) {
      const style = getComputedStyle(element, pseudo)
      if (/before|after/.test(pseudo) && style.content === 'none') continue
      for (const property of properties) {
        for (const color of style.getPropertyValue(property).match(/[a-z]+\([^()]*\d[^()]*\)/g) ?? []) {
          const place = `${element.tagName.toLowerCase()}${pseudo} ${property}`
          used.set(`${place} ${color}`, { place, color })
        }
      }
    }
  }
  return [...used.values()]
}

/**
 * Tells whether a color is transparent, in the palette or on the line between two of its colors, where all their mixes are.
 * @param color - Color computed by the browser.
 * @param palette - Colors to compare with.
 */
function isFromPalette(color: string, palette: readonly Point[]): boolean {
  if (/^rgba\(.*, 0\)$|\/ 0\)$/.test(color)) return true
  const point = toPoint(color)
  return point !== null && palette.some((from) => palette.some((to) => measureDistance(point, from, to) < 1))
}

/**
 * Reads `rgb()` and `color(srgb)`, the two ways a browser writes the colors of the app.
 * @param color - Color computed by the browser.
 */
function toPoint(color: string): Point | null {
  const isSrgb = color.startsWith('color(srgb ')
  const [red, green, blue] = (color.match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []).map((part) => Number(part) * (isSrgb ? 255 : 1))
  if ((!isSrgb && !color.startsWith('rgb')) || red === undefined || green === undefined || blue === undefined) return null
  return [red, green, blue]
}

/**
 * Measures how far a color is from the line between two others.
 * @param point - Color to check.
 * @param from - First end of the line.
 * @param to - Second end of the line.
 */
function measureDistance(point: Point, from: Point, to: Point): number {
  const [x, y, z] = [to[0] - from[0], to[1] - from[1], to[2] - from[2]]
  const [a, b, c] = [point[0] - from[0], point[1] - from[1], point[2] - from[2]]
  const length = x * x + y * y + z * z
  const position = length === 0 ? 0 : Math.min(1, Math.max(0, (a * x + b * y + c * z) / length))
  return Math.hypot(a - x * position, b - y * position, c - z * position)
}
