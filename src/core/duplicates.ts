import { isApproved, isWaitingOrCancelled } from './kinds.ts'
import type { FileRow } from './movement.ts'

/**
 * Finds the movements that are in more than one file, because the files cover some of the same days. Returns the id of each repeated row with the id of the one to keep.
 * @param rows - Movements of all the files.
 */
export function findDuplicates(rows: readonly FileRow[]): Map<string, string> {
  const duplicates = new Map<string, string>()
  for (const copies of groupCopies(rows).values()) {
    // A payment can be waiting in an old file and approved in a newer one: the approved row is the one that counts.
    // One that was waiting can also be cancelled later. A status never seen before comes first, because the user must see it
    const unknown = copies.find((copy) => !isApproved(copy) && !isWaitingOrCancelled(copy))
    const kept = unknown ?? copies.find(isApproved) ?? copies.find(({ movement }) => movement.status === 'Annullato') ?? copies[0]
    for (const copy of copies) if (kept && copy !== kept) duplicates.set(copy.id, kept.id)
  }
  return duplicates
}

/**
 * Groups the rows that describe the same movement. ING gives no id, so identical rows are counted inside each file: the second coffee of a file is a copy only of the second coffee of another file.
 * @param rows - Movements of all the files.
 */
function groupCopies(rows: readonly FileRow[]): Map<string, FileRow[]> {
  const positions = new Map<string, number>()
  return Map.groupBy(rows, ({ file, movement }) => {
    const account = [file.source, file.holder]
    if (movement.externalId !== null) return JSON.stringify([...account, movement.externalId])
    const content = [...account, movement.date, movement.bookedOn, movement.amount, movement.type, movement.description]
    const counter = JSON.stringify([file.id, ...content])
    const position = (positions.get(counter) ?? 0) + 1
    positions.set(counter, position)
    return JSON.stringify([...content, position])
  })
}
