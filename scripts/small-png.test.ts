import { inflateSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { writeSmallPng } from './small-png.mjs'

/** Splits a PNG into its parts, by name. */
function readChunks(png: Buffer): Map<string, Buffer> {
  const chunks = new Map<string, Buffer>()
  for (let start = 8; start < png.length; start += png.readUInt32BE(start) + 12) {
    chunks.set(png.toString('latin1', start + 4, start + 8), png.subarray(start + 8, start + 8 + png.readUInt32BE(start)))
  }
  return chunks
}

/** Gives the colors of a PNG with a palette, line by line. */
function readColors(png: Buffer): string[][] {
  const chunks = readChunks(png)
  const width = chunks.get('IHDR')?.readUInt32BE(0) ?? 0
  const palette = chunks.get('PLTE')?.toString('hex').match(/.{6}/g) ?? []
  const lines = inflateSync(chunks.get('IDAT') ?? Buffer.alloc(0))
  return Array.from({ length: lines.length / (width + 1) }, (_, line) => [...lines.subarray(line * (width + 1) + 1, (line + 1) * (width + 1))].map((place) => palette[place] ?? 'missing'))
}

/** Writes the bytes of some opaque pixels. */
const paint = (...colors: string[]) => new Uint8Array(Buffer.from(colors.map((color) => `${color}ff`).join(''), 'hex'))

describe('writeSmallPng', () => {
  it('keeps every color and its place when they are few', () => {
    const png = writeSmallPng(3, paint('6a3df5', 'ffffff', '000000', 'ffffff', 'ffffff', '00ff7f'))
    expect(readColors(png)).toEqual([
      ['6a3df5', 'ffffff', '000000'],
      ['ffffff', 'ffffff', '00ff7f'],
    ])
  })

  it('gives the rarest colors the nearest of the 256 that stay', () => {
    // Every gray twice, then a color that has no more room
    const grays = Array.from({ length: 256 }, (_, index) => index.toString(16).padStart(2, '0').repeat(3))
    const [line] = readColors(writeSmallPng(513, paint(...grays, ...grays, '818080')))
    expect(line?.slice(0, 256)).toEqual(grays)
    expect(line?.at(-1)).toBe('808080')
  })

  it('writes the size and the end that a reader looks for', () => {
    const png = writeSmallPng(2, paint('000000', 'ffffff', '000000', 'ffffff'))
    expect(png.subarray(0, 8).toString('latin1')).toBe('\x89PNG\r\n\x1A\n')
    expect(readChunks(png).get('IHDR')?.toString('hex')).toBe('00000002000000020803000000')
    expect(png.subarray(-12).toString('hex')).toBe('0000000049454e44ae426082')
  })
})
