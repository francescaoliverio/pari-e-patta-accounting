import { JSDOM } from 'jsdom'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { FileError } from '../../src/core/file-error.ts'
import { readSheet } from '../../src/files/xlsx.ts'
import { inventMovements } from '../support/movements.ts'
import { createRandom } from '../support/random.ts'
import { toSatispayTable, toSheetRows } from '../support/satispay.ts'
import { buildZip, toXmlRows, workbookParts } from '../support/xlsx.ts'

/** Reads the sheet of a workbook that has the given rows. */
const readRows = async (rows: string) => readSheet(await buildZip(workbookParts(rows)), 'Transactions')

/** Replaces the content of one of the files of a workbook. */
const replacePart = (path: string, change: (content: string) => string) => workbookParts('').map((part) => (part.path === path ? { ...part, content: change(part.content) } : part))

beforeAll(() => {
  vi.stubGlobal('DOMParser', new JSDOM().window.DOMParser)
})

afterAll(() => {
  vi.unstubAllGlobals()
})

describe('readSheet', () => {
  it('reads texts and numbers by cell reference, not by position', async () => {
    const rows = await readRows('<row r="1"><c r="B1"><v>-12.34</v></c><c r="AA1" t="str"><v>Caffè &amp; tè</v></c></row><row r="4"><c r="C4" t="str"><v>x</v></c></row>')
    expect(rows).toEqual([
      {
        line: 1,
        cells: new Map<string, string | number>([
          ['B', -12.34],
          ['AA', 'Caffè & tè'],
        ]),
      },
      { line: 4, cells: new Map([['C', 'x']]) },
    ])
  })

  it('leaves out empty cells', async () => {
    const rows = await readRows('<row r="1"><c r="A1"/><c r="B1" t="str"><v></v></c><c r="C1" t="inlineStr"><is><t></t></is></c><c r="D1"><v> </v></c></row>')
    expect(rows).toEqual([{ line: 1, cells: new Map() }])
  })

  it('reads inline and shared texts, joining the pieces with different styles', async () => {
    const parts = workbookParts('<row r="1"><c r="A1" t="inlineStr"><is><t>in</t></is></c><c r="B1" t="s"><v>1</v></c></row>')
    const shared = '<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><si><t>no</t></si><si><r><t>sha</t></r><r><t>red</t></r><rPh sb="0" eb="1"><t>hint</t></rPh></si></sst>'
    const rows = await readSheet(await buildZip([...parts, { path: 'xl/sharedStrings.xml', content: shared }]), 'Transactions')
    expect([...(rows[0]?.cells.values() ?? [])]).toEqual(['in', 'shared'])
  })

  it('keeps what is not a number in a cell of numbers', async () => {
    expect(await readRows('<row r="1"><c r="A1"><v>12,5</v></c></row>')).toEqual([{ line: 1, cells: new Map([['A', '12,5']]) }])
  })

  it('reads a file that is only a part of a larger buffer', async () => {
    const bytes = await buildZip(workbookParts('<row r="1"><c r="A1"><v>5</v></c></row>'))
    const buffer = new Uint8Array(bytes.length + 10)
    buffer.set(bytes, 10)
    expect(await readSheet(buffer.subarray(10), 'Transactions')).toEqual([{ line: 1, cells: new Map([['A', 5]]) }])
  })

  it('reads elements with a prefix and absolute links between files', async () => {
    const parts = workbookParts('').map((part) => {
      if (part.path.endsWith('.rels')) return { ...part, content: part.content.replaceAll('"worksheets', '"/xl/worksheets') }
      return part.path.endsWith('sheet2.xml') ? { ...part, content: '<x:worksheet xmlns:x="urn:x"><x:row r="1"><x:c r="A1"><x:v>5</x:v></x:c></x:row></x:worksheet>' } : part
    })
    expect(await readSheet(await buildZip(parts), 'Transactions')).toEqual([{ line: 1, cells: new Map([['A', 5]]) }])
  })

  it('refuses files that are not a zip', async () => {
    await expect(readSheet(new TextEncoder().encode('DATA CONTABILE;DATA VALUTA;USCITE'), 'Transactions')).rejects.toThrow('not an Excel file')
    await expect(readSheet(new Uint8Array(), 'Transactions')).rejects.toThrow(FileError)
  })

  it('refuses a zip that is not a workbook, and a workbook without the sheet', async () => {
    await expect(readSheet(await buildZip([{ path: 'a.txt', content: 'x' }]), 'Transactions')).rejects.toThrow('not an Excel file')
    await expect(readSheet(await buildZip(workbookParts('', 'Other')), 'Transactions')).rejects.toThrow('no sheet named “Transactions”')
  })

  it.each([
    ['broken XML', 'xl/worksheets/sheet2.xml', () => '<worksheet><row>', 'not valid'],
    ['a missing shared text', 'xl/worksheets/sheet2.xml', () => '<worksheet><row r="1"><c r="A1" t="s"><v>9</v></c></row></worksheet>', 'some texts are missing'],
    ['a cell without reference', 'xl/worksheets/sheet2.xml', () => '<worksheet><row r="1"><c><v>9</v></c></row></worksheet>', 'without a reference'],
    ['days counted from 1904', 'xl/workbook.xml', (content: string) => content.replace('<sheets>', '<workbookPr date1904="1"/><sheets>'), '1904'],
    ['days counted from 1904, in words', 'xl/workbook.xml', (content: string) => content.replace('<sheets>', '<workbookPr date1904="true"/><sheets>'), '1904'],
    ['a row without a number', 'xl/worksheets/sheet2.xml', () => '<worksheet><row><c r="A1"><v>9</v></c></row></worksheet>', 'rows without a number'],
    ['a link to nothing', 'xl/_rels/workbook.xml.rels', (content: string) => content.replace('sheet2', 'sheet9'), 'is missing'],
  ])('refuses a workbook with %s', async (_, path, change, message) => {
    await expect(readSheet(await buildZip(replacePart(path, change)), 'Transactions')).rejects.toThrow(message)
  })

  it('never gives rows from a file that is cut or has a changed byte', async () => {
    const bytes = await buildZip(workbookParts(toXmlRows(toSatispayTable(inventMovements(createRandom(1), 30)))))
    const expected = await readSheet(bytes, 'Transactions')
    // Without the last bytes, which are only a comment, nothing is lost
    const needed = bytes.length - 'comment'.length
    for (const length of [...Array.from({ length: Math.ceil(needed / 97) }, (_, index) => index * 97), needed - 1])
      await expect(readSheet(bytes.slice(0, length), 'Transactions')).rejects.toThrow(FileError)
    const results: unknown[] = []
    for (let index = 0; index < bytes.length; index += 7) {
      const damaged = bytes.with(index, (bytes[index] ?? 0) ^ 0x10)
      results.push(await readSheet(damaged, 'Transactions').catch((error: unknown) => error))
    }
    const [refused, accepted] = [results.filter((result) => result instanceof FileError), results.filter((result) => !(result instanceof FileError))]
    expect(refused.length).toBeGreaterThan(100)
    // Some bytes, such as the dates of the files, do not matter: then the rows must be the same
    expect(accepted).toEqual(accepted.map(() => expected))
  })

  it('reads back a whole generated sheet', async () => {
    const table = toSatispayTable(inventMovements(createRandom(2), 1000))
    expect(await readRows(toXmlRows(table))).toEqual(toSheetRows(table))
  })
})
