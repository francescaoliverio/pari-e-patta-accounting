import { FileError } from '../core/file-error.ts'
import type { SheetRow } from '../core/sheet.ts'
import { isZip, listZipEntries, readZipEntry } from './zip.ts'

/** Reads an XML file of the workbook, or gives `null` if the workbook does not have it. */
type ReadPart = (path: string) => Promise<Document | null>

/**
 * Reads the rows of one sheet of an Excel file.
 * @param bytes - Content of the `.xlsx` file.
 * @param sheetName - Name on the tab of the sheet.
 */
export async function readSheet(bytes: Uint8Array, sheetName: string): Promise<SheetRow[]> {
  if (!isZip(bytes)) throw new FileError('This is not an Excel file (.xlsx).')
  try {
    const entries = listZipEntries(bytes)
    return await readRows(async (path) => {
      const entry = entries.get(path)
      return entry ? parseXml(await readZipEntry(bytes, entry)) : null
    }, sheetName)
  } catch (cause) {
    if (cause instanceof FileError) throw cause
    // Wrong positions inside a damaged zip, or data that cannot be decompressed
    throw new FileError('The Excel file is damaged. Download it again.', { cause })
  }
}

/**
 * Reads the rows of the sheet, each cell with its column.
 * @param readPart - Reads one of the files inside the workbook.
 * @param sheetName - Name on the tab of the sheet.
 */
async function readRows(readPart: ReadPart, sheetName: string): Promise<SheetRow[]> {
  const path = await findSheetPath(readPart, sheetName)
  const sheet = path === null ? null : await readPart(path)
  if (!sheet) throw new FileError(`The Excel file is damaged: the sheet “${sheetName}” is missing.`)
  const shared = await readPart('xl/sharedStrings.xml')
  const sharedTexts = shared ? findAll(shared, 'si').map(readText) : []
  return findAll(sheet, 'row').map((row) => ({
    line: readLine(row),
    cells: new Map(
      findAll(row, 'c').flatMap((cell) => {
        const value = readCell(cell, sharedTexts)
        return value === null ? [] : [[readColumn(cell), value]]
      }),
    ),
  }))
}

/**
 * Finds the file of a sheet. The workbook gives the sheet an id, and a second file says which path the id stands for.
 * @param readPart - Reads one of the files inside the workbook.
 * @param sheetName - Name on the tab of the sheet.
 */
async function findSheetPath(readPart: ReadPart, sheetName: string): Promise<string | null> {
  const workbook = await readPart('xl/workbook.xml')
  const links = await readPart('xl/_rels/workbook.xml.rels')
  if (!workbook || !links) throw new FileError('This is not an Excel file (.xlsx).')
  const countsFrom1904 = findAll(workbook, 'workbookPr').some((element) => ['1', 'true'].includes(element.getAttribute('date1904') ?? ''))
  if (countsFrom1904) throw new FileError('This Excel file counts the days from 1904, which this app does not support.')

  const sheet = findAll(workbook, 'sheet').find((element) => element.getAttribute('name') === sheetName)
  if (!sheet) throw new FileError(`The Excel file has no sheet named “${sheetName}”.`)
  const linkId = [...sheet.attributes].find(({ localName }) => localName === 'id')?.value
  const target = findAll(links, 'Relationship')
    .find((element) => element.getAttribute('Id') === linkId)
    ?.getAttribute('Target')
  // The target can be absolute (`/xl/worksheets/sheet1.xml`) or start from the folder of the workbook
  return target ? new URL(target, 'file:///xl/').pathname.slice(1) : null
}

/**
 * Reads the line number of a row. Files skip empty rows, so the position says nothing.
 * @param row - Element of the row.
 */
function readLine(row: Element): number {
  const line = Number(row.getAttribute('r'))
  if (!(line > 0)) throw new FileError('The Excel file has rows without a number, which this app does not support.')
  return line
}

/**
 * Reads the column letters from the reference of a cell, such as `B` from `B12`. Files skip empty cells, so the position says nothing.
 * @param cell - Element of the cell.
 */
function readColumn(cell: Element): string {
  const column = /^[A-Z]+/.exec(cell.getAttribute('r') ?? '')?.[0]
  if (!column) throw new FileError('The Excel file has cells without a reference, which this app does not support.')
  return column
}

/**
 * Reads the value of a cell, or `null` if it is empty.
 * @param cell - Element of the cell.
 * @param sharedTexts - Texts that the file keeps in one place, used by position.
 */
function readCell(cell: Element, sharedTexts: readonly string[]): string | number | null {
  const type = cell.getAttribute('t') ?? 'n'
  const content = type === 'inlineStr' ? readText(cell) : (findAll(cell, 'v')[0]?.textContent ?? '')
  if (content.trim() === '') return null
  if (type === 'n') return Number.isNaN(Number(content)) ? content : Number(content)
  return type === 's' ? readSharedText(content, sharedTexts) : content
}

/**
 * Reads a text that the file keeps apart from the cells, or `null` if it is empty.
 * @param position - Content of the cell, which is a number.
 * @param sharedTexts - Texts in the order of the file.
 */
function readSharedText(position: string, sharedTexts: readonly string[]): string | null {
  const text = sharedTexts[Number(position)]
  if (text === undefined) throw new FileError('The Excel file is damaged: some texts are missing.')
  return text || null
}

/**
 * Joins the pieces of a text, which is split when it has more than one style. Hints on pronunciation (`rPh`) are not part of it.
 * @param element - Element that contains the pieces.
 */
function readText(element: Element): string {
  return findAll(element, 't')
    .filter((piece) => piece.parentElement?.localName !== 'rPh')
    .map((piece) => piece.textContent)
    .join('')
}

/**
 * Finds the elements with a name, with or without a prefix such as `x:row`.
 * @param parent - Where to search.
 * @param name - Name without prefix.
 */
function findAll(parent: Document | Element, name: string): Element[] {
  return [...parent.getElementsByTagNameNS('*', name)]
}

/**
 * Reads an XML file.
 * @param bytes - Content of the file.
 */
function parseXml(bytes: Uint8Array): Document {
  const xml = new DOMParser().parseFromString(new TextDecoder().decode(bytes), 'application/xml')
  // Broken XML does not throw: it becomes a document that describes the error
  if (findAll(xml, 'parsererror').length > 0) throw new FileError('The Excel file is damaged: a part of it is not valid.')
  return xml
}
