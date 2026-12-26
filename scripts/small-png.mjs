import { crc32, deflateSync } from 'node:zlib'

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

/** The most colors a PNG with a palette can have. */
const MAX_COLORS = 256

/**
 * Writes a PNG with a palette of 256 colors, that takes much less room for a page with few flat colors. The rarer colors, on the edges of the letters, become the nearest of the others.
 * @param {number} width - Pixels of a line.
 * @param {Uint8Array} pixels - Red, green, blue and transparency of each pixel. The transparency is ignored, because a page has none.
 */
export function writeSmallPng(width, pixels) {
  const bytes = Buffer.from(pixels.buffer, pixels.byteOffset, pixels.byteLength)
  const colors = Array.from({ length: bytes.length / 4 }, (_, index) => bytes.readUIntBE(index * 4, 3))
  const height = colors.length / width
  const { palette, places } = choosePalette(colors)

  // Each line starts with a zero, for a line without filter: with a palette it is the smallest
  const lines = Buffer.alloc((width + 1) * height)
  for (const [index, color] of colors.entries()) lines[index + Math.floor(index / width) + 1] = places.get(color) ?? 0

  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  // 8 bits for each pixel, with a palette
  header.set([8, 3], 8)
  return Buffer.concat([
    SIGNATURE,
    writeChunk('IHDR', header),
    writeChunk('PLTE', Buffer.from(palette.flatMap(splitColor))),
    writeChunk('IDAT', deflateSync(lines, { level: 9 })),
    writeChunk('IEND', Buffer.alloc(0)),
  ])
}

/**
 * Gives the most used colors, and for every color its place among them.
 * @param {readonly number[]} colors - Color of each pixel.
 */
function choosePalette(colors) {
  /** @type {Map<number, number>} */
  const counts = new Map()
  for (const color of colors) counts.set(color, (counts.get(color) ?? 0) + 1)
  const sorted = [...counts].toSorted(([, first], [, second]) => second - first).map(([color]) => color)
  const palette = sorted.slice(0, MAX_COLORS)
  return { palette, places: new Map(sorted.map((color, index) => [color, index < MAX_COLORS ? index : findNearest(color, palette)])) }
}

/**
 * Finds the place of the color of the palette that is more like another one.
 * @param {number} color - Color to replace.
 * @param {readonly number[]} palette - Colors that stay.
 */
function findNearest(color, palette) {
  const parts = splitColor(color)
  const distances = palette.map((other) => splitColor(other).reduce((total, part, index) => total + (part - (parts[index] ?? 0)) ** 2, 0))
  return distances.indexOf(Math.min(...distances))
}

/**
 * Splits a color into red, green and blue.
 * @param {number} color - Color as one number.
 */
function splitColor(color) {
  return [color >> 16, (color >> 8) & 0xff, color & 0xff]
}

/**
 * Writes a part of a PNG, with its length and its checksum.
 * @param {string} name - Four letters that say what it is.
 * @param {Buffer} data - Content of the part.
 */
function writeChunk(name, data) {
  const content = Buffer.concat([Buffer.from(name, 'latin1'), data])
  const [length, checksum] = [Buffer.alloc(4), Buffer.alloc(4)]
  length.writeUInt32BE(data.length)
  checksum.writeUInt32BE(crc32(content))
  return Buffer.concat([length, content, checksum])
}
