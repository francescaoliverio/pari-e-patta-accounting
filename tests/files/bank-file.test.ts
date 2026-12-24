import { JSDOM } from 'jsdom'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { FileError } from '../../src/core/file-error.ts'
import { readBankFile } from '../../src/files/bank-file.ts'
import { toIngExport } from '../support/ing.ts'
import { inventMovements } from '../support/movements.ts'
import { createRandom } from '../support/random.ts'
import { toSatispayTable } from '../support/satispay.ts'
import { buildZip, toXmlRows, workbookParts } from '../support/xlsx.ts'

const MOVEMENTS = inventMovements(createRandom(1), 100)

beforeAll(() => {
  vi.stubGlobal('DOMParser', new JSDOM().window.DOMParser)
})

afterAll(() => {
  vi.unstubAllGlobals()
})

describe('readBankFile', () => {
  it('recognizes ING and Satispay from the content', async () => {
    const ing = await readBankFile(new TextEncoder().encode(toIngExport(MOVEMENTS)))
    const satispay = await readBankFile(await buildZip(workbookParts(toXmlRows(toSatispayTable(MOVEMENTS)))))
    expect([ing.source, ing.movements.length, ing.balanceRows.length]).toEqual(['ing', 100, 2])
    expect([satispay.source, satispay.movements.length]).toEqual(['satispay', 100])
  })

  it.each([
    ['another text', new TextEncoder().encode('{"a":1}')],
    ['an image', Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)],
    ['nothing', new Uint8Array()],
  ])('refuses %s', async (_, bytes) => {
    await expect(readBankFile(bytes)).rejects.toThrow(FileError)
  })
})
