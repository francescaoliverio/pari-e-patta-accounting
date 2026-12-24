import type { Table } from './satispay.ts'

/** One of the files to put in a zip. Compressed unless `stored` is true. */
type Part = { path: string; content: string; stored?: boolean }

const XML = '<?xml version="1.0" encoding="UTF-8"?>'
const MAIN = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"'
const LINKS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'

/** Extra fields have two bytes of type and two of length. Their size is different in the two places on purpose. */
const LOCAL_EXTRA = Uint8Array.of(0xfe, 0xca, 4, 0, 1, 2, 3, 4)
const LIST_EXTRA = Uint8Array.of(0xfe, 0xca, 0, 0)
const COMMENT = new TextEncoder().encode('comment')

/**
 * Packs files into a zip in memory, with the extra fields and the comments that real programs write. The checksum comes from the gzip format of the platform, not from the code to test.
 * @param parts - Files to pack.
 */
export async function buildZip(parts: readonly Part[]): Promise<Uint8Array<ArrayBuffer>> {
  const files: BlobPart[] = []
  const list: BlobPart[] = []
  let offset = 0
  let listSize = 0
  for (const { path, content, stored = false } of parts) {
    const name = new TextEncoder().encode(path)
    const plain = new TextEncoder().encode(content)
    const gzip = await new Response(new Blob([plain]).stream().pipeThrough(new CompressionStream('gzip'))).bytes()
    // A gzip file is a header of 10 bytes, the compressed data, 4 bytes of checksum and 4 of size
    const packed = stored ? plain : gzip.slice(10, -8)
    const facts = [gzip.slice(-8, -4), uint32(packed.length), uint32(plain.length), uint16(name.length)]
    const method = uint16(stored ? 0 : 8)
    files.push(uint32(0x04034b50), uint16(20), uint16(0), method, uint32(0), ...facts, uint16(LOCAL_EXTRA.length), name, LOCAL_EXTRA, packed)
    list.push(
      uint32(0x02014b50),
      uint16(20),
      uint16(20),
      uint16(0),
      method,
      uint32(0),
      ...facts,
      uint16(LIST_EXTRA.length),
      uint16(COMMENT.length),
      new Uint8Array(8),
      uint32(offset),
      name,
      LIST_EXTRA,
      COMMENT,
    )
    offset += 30 + name.length + LOCAL_EXTRA.length + packed.length
    listSize += 46 + name.length + LIST_EXTRA.length + COMMENT.length
  }
  const count = uint16(parts.length)
  const end = [uint32(0x06054b50), uint32(0), count, count, uint32(listSize), uint32(offset), uint16(COMMENT.length), COMMENT]
  return new Blob([...files, ...list, ...end]).bytes()
}

/**
 * Gives the files of a workbook with one sheet, whose texts are kept in the cells like Satispay does.
 * @param rows - Content of `sheetData`.
 * @param sheetName - Name on the tab of the sheet.
 */
export function workbookParts(rows: string, sheetName = 'Transactions'): Part[] {
  return [
    {
      path: 'xl/workbook.xml',
      content: `${XML}<workbook ${MAIN} xmlns:r="${LINKS}"><sheets><sheet name="Legenda" sheetId="1" r:id="rId1"/><sheet name="${sheetName}" sheetId="2" r:id="rId2"/></sheets></workbook>`,
      stored: true,
    },
    {
      path: 'xl/_rels/workbook.xml.rels',
      content: `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="worksheets/sheet2.xml"/></Relationships>`,
    },
    { path: 'xl/worksheets/sheet1.xml', content: `${XML}<worksheet ${MAIN}><sheetData/></worksheet>` },
    { path: 'xl/worksheets/sheet2.xml', content: `${XML}<worksheet ${MAIN}><sheetData>${rows}</sheetData></worksheet>` },
  ]
}

/**
 * Writes a table as the rows of a sheet, without the empty cells.
 * @param table - Values by row and column.
 */
export function toXmlRows(table: Table): string {
  const rows = table.map((values, index) => {
    const cells = values.map((value, column) => {
      const reference = `${String.fromCodePoint(65 + column)}${index + 1}`
      if (value === null) return ''
      return typeof value === 'number' ? `<c r="${reference}"><v>${value}</v></c>` : `<c r="${reference}" t="str"><v>${escapeXml(value)}</v></c>`
    })
    return `<row r="${index + 1}">${cells.join('')}</row>`
  })
  return rows.join('')
}

/**
 * Replaces the characters that have a meaning in XML.
 * @param text - Any text.
 */
function escapeXml(text: string): string {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
}

/**
 * Writes a number in two bytes, the smallest first.
 * @param value - Number up to 65535.
 */
function uint16(value: number): Uint8Array<ArrayBuffer> {
  return Uint8Array.of(value & 0xff, value >>> 8)
}

/**
 * Writes a number in four bytes, the smallest first.
 * @param value - Number up to 4294967295.
 */
function uint32(value: number): Uint8Array<ArrayBuffer> {
  return Uint8Array.of(value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, value >>> 24)
}
