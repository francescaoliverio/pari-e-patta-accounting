import { FileError } from '../core/file-error.ts'

/** Where a file is inside a zip, and what is needed to read it and check it. */
type ZipEntry = { method: number; checksum: number; compressedSize: number; size: number; offset: number }

/** The four bytes that start each part of a zip, read as a little-endian number. */
const SIGNATURES = { file: 0x04034b50, listItem: 0x02014b50, end: 0x06054b50 }

/** Fixed sizes of the same parts, before names and comments. */
const SIZES = { file: 30, listItem: 46, end: 22 }

const STORED = 0
const DEFLATED = 8

/** The comment after the end part can be this long at most. */
const MAX_COMMENT = 0xffff

/**
 * Tells whether a file starts like a zip, as every `.xlsx` does.
 * @param bytes - Content of the file.
 */
export function isZip(bytes: Uint8Array): boolean {
  return bytes.length > SIZES.end && viewOf(bytes).getUint32(0, true) === SIGNATURES.file
}

/**
 * Lists the files inside a zip by path. The list is at the end of the zip, and the last part says where it starts.
 * @param bytes - Content of the zip.
 */
export function listZipEntries(bytes: Uint8Array): Map<string, ZipEntry> {
  const view = viewOf(bytes)
  const end = findEnd(view)
  const entries = new Map<string, ZipEntry>()
  let position = view.getUint32(end + 16, true)
  for (let left = view.getUint16(end + 10, true); left > 0; left--) {
    if (view.getUint32(position, true) !== SIGNATURES.listItem) throw new FileError('The Excel file is damaged: its list of contents cannot be read.')
    const nameLength = view.getUint16(position + 28, true)
    const nameStart = position + SIZES.listItem
    entries.set(new TextDecoder().decode(bytes.subarray(nameStart, nameStart + nameLength)), {
      method: view.getUint16(position + 10, true),
      checksum: view.getUint32(position + 16, true),
      compressedSize: view.getUint32(position + 20, true),
      size: view.getUint32(position + 24, true),
      offset: view.getUint32(position + 42, true),
    })
    position = nameStart + nameLength + view.getUint16(position + 30, true) + view.getUint16(position + 32, true)
  }
  return entries
}

/**
 * Extracts one file and checks that it is whole.
 * @param bytes - Content of the zip.
 * @param entry - File to extract, from the list.
 */
export async function readZipEntry(bytes: Uint8Array, entry: ZipEntry): Promise<Uint8Array> {
  const view = viewOf(bytes)
  if (view.getUint32(entry.offset, true) !== SIGNATURES.file) throw new FileError('The Excel file is damaged: a part of it is not where it should be.')
  const start = entry.offset + SIZES.file + view.getUint16(entry.offset + 26, true) + view.getUint16(entry.offset + 28, true)
  const packed = bytes.slice(start, start + entry.compressedSize)
  const content = await unpack(packed, entry.method)
  if (content.length !== entry.size || checksumOf(content) !== entry.checksum) throw new FileError('The Excel file is damaged: a part of it has changed.')
  return content
}

/**
 * Undoes the compression.
 * @param packed - Bytes as they are in the zip.
 * @param method - Number that the zip gives to the kind of compression.
 */
async function unpack(packed: Uint8Array<ArrayBuffer>, method: number): Promise<Uint8Array> {
  if (method === STORED) return packed
  if (method !== DEFLATED) throw new FileError('The Excel file is compressed in a way that this app does not know.')
  return new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).bytes()
}

/**
 * Finds the end part, searching backwards because a comment of any length can follow it.
 * @param view - Content of the zip.
 */
function findEnd(view: DataView): number {
  const last = view.byteLength - SIZES.end
  for (let position = last; position >= Math.max(0, last - MAX_COMMENT); position--) {
    if (view.getUint32(position, true) === SIGNATURES.end) return position
  }
  throw new FileError('The Excel file is not complete. Download it again.')
}

/**
 * Calculates the CRC-32 checksum, which changes if even one bit of the content changes.
 * @param content - Extracted bytes.
 */
function checksumOf(content: Uint8Array): number {
  let checksum = ~0
  for (const byte of content) {
    checksum ^= byte
    for (let bit = 0; bit < 8; bit++) checksum = (checksum >>> 1) ^ (checksum & 1 ? 0xedb88320 : 0)
  }
  return ~checksum >>> 0
}

/**
 * Gives access to the numbers written in the bytes.
 * @param bytes - Any part of a larger buffer.
 */
function viewOf(bytes: Uint8Array): DataView {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
}
