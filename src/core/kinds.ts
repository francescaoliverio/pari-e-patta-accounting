import type { FileRow } from './movement.ts'
import type { OwnTransfer, Status } from './sources/source.ts'
import { SOURCES } from './sources/sources.ts'

/**
 * Says whether the money of a movement really moved. Returns `null` for a status never seen before.
 * @param row - Movement of any source.
 */
export function findStatus(row: FileRow): Status | null {
  const { file, movement } = row
  return SOURCES[file.source].statuses.get(movement.status) ?? null
}

/**
 * Tells whether the app knows what the type and the status mean. If it does not, the user must look at the movement.
 * @param row - Movement of any source.
 */
export function isKnownKind(row: FileRow): boolean {
  return SOURCES[row.file.source].types.has(row.movement.type) && findStatus(row) !== null
}

/**
 * Tells whether the movement is a transfer that can be to or from a person.
 * @param row - Movement of any source.
 */
export function isPersonTransfer(row: FileRow): boolean {
  const { file, movement } = row
  return SOURCES[file.source].personTypes.has(movement.type)
}

/**
 * Says which transfer between the two accounts of the same person a movement is, or `null`.
 * @param row - Movement of any source.
 */
export function findOwnTransfer(row: FileRow): OwnTransfer | null {
  const { file, movement } = row
  return SOURCES[file.source].findOwnTransfer(movement)
}
