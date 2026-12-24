import type { FileRow } from './movement.ts'
import { normalizeText } from './text.ts'

/** Movements with the same shop or person, that can be answered together. The key stays the same when some of them leave the group. */
export type Group<Row extends FileRow> = { key: string; name: string; rows: Row[] }

/** Accents and case are where an Italian reader expects them. */
const NAME_ORDER = new Intl.Collator('it')

/**
 * Groups movements by the name in the file, in alphabetical order, so that a group stays in its place while its movements are answered. A movement without a name is in a group of its own, because nothing says that two of them are alike.
 * @param rows - Movements to group.
 */
export function groupByName<Row extends FileRow>(rows: readonly Row[]): Group<Row>[] {
  return Map.groupBy(rows, ({ id, movement }) => (movement.name === '' ? id : `name ${normalizeText(movement.name)}`))
    .entries()
    .map(([key, sameName]) => ({ key, name: sameName[0]?.movement.name ?? '', rows: sameName }))
    .toArray()
    .toSorted((first, second) => Number(first.name === '') - Number(second.name === '') || NAME_ORDER.compare(first.name, second.name))
}
