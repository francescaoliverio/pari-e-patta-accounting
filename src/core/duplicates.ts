import { isApproved, isWaitingOrCancelled } from './kinds.ts'
import type { FileRow, SourceFile } from './movement.ts'

/** Part of the movements that two files must share to be the same export. Two people can have a few identical rows, never half of them. */
const SAME_EXPORT_SHARE = 0.5

/**
 * Finds the movements that are in more than one file, because the files cover some of the same days. Returns the id of each repeated row with the id of the one to keep.
 * @param rows - Movements of all the files.
 */
export function findDuplicates(rows: readonly FileRow[]): Map<string, string> {
  const duplicates = new Map<string, string>()
  for (const copies of groupCopies(rows)) {
    const kept = chooseCopy(copies)
    for (const copy of copies) if (kept && copy !== kept) duplicates.set(copy.id, kept.id)
  }
  return duplicates
}

/**
 * Chooses which of the copies of a movement counts.
 * @param copies - Rows about the same movement, in the order of the files.
 */
export function chooseCopy(copies: readonly FileRow[]): FileRow | undefined {
  // A payment can be waiting in an old file and approved in a newer one: the approved row is the one that counts.
  // One that was waiting can also be cancelled later. A status never seen before comes first, because the user must see it
  const unknown = copies.find((copy) => !isApproved(copy) && !isWaitingOrCancelled(copy))
  return unknown ?? copies.find(isApproved) ?? copies.find(({ movement }) => movement.status === 'Annullato') ?? copies[0]
}

/**
 * Groups the rows that describe the same movement. ING gives no id, so identical rows are counted inside each file: the second coffee of a file is a copy only of the second coffee of another file.
 * @param rows - Movements of all the files.
 */
export function groupCopies(rows: readonly FileRow[]): FileRow[][] {
  const positions = new Map<string, number>()
  const groups = Map.groupBy(rows, (row) => {
    const { file, movement } = row
    const account = [file.source, file.holder]
    if (movement.externalId !== null) return JSON.stringify([...account, movement.externalId])
    const content = [...account, describeContent(row)]
    const counter = JSON.stringify([file.id, ...content])
    const position = (positions.get(counter) ?? 0) + 1
    positions.set(counter, position)
    return JSON.stringify([...content, position])
  })
  return [...groups.values()]
}

/**
 * Finds the files that look like the same export imported for both people, as pairs of the older and the newer.
 * @param files - Imported files.
 */
export function findSharedFiles(files: readonly SourceFile[]): [SourceFile, SourceFile][] {
  /** Counts how many movements of a file are in another one. */
  const countShared = (file: SourceFile, other: SourceFile) => {
    const contents = new Set(other.movements.map((movement) => describeContent({ file: other, movement })))
    return file.movements.filter((movement) => contents.has(describeContent({ file, movement }))).length
  }
  return files.flatMap((newer, index) =>
    files
      .slice(0, index)
      .filter((older) => older.source === newer.source && older.holder !== newer.holder)
      .filter((older) => countShared(newer, older) > Math.min(newer.movements.length, older.movements.length) * SAME_EXPORT_SHARE)
      .map((older): [SourceFile, SourceFile] => [older, newer]),
  )
}

/**
 * Writes in one text what tells a movement apart, without who owns the account.
 * @param row - Movement with its file.
 */
function describeContent(row: Pick<FileRow, 'file' | 'movement'>): string {
  const { file, movement } = row
  const { externalId, date, bookedOn, amount, type, description } = movement
  return JSON.stringify(file.source === 'satispay' ? externalId : [date, bookedOn, amount, type, description])
}
