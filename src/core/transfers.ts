import { isApproved, isTopUpFromBank, isWithdrawalToBank } from './kinds.ts'
import type { FileRow } from './movement.ts'

/** The bank can record a transfer some days after Satispay, also because of weekends. */
const MAX_DAYS = 5

/**
 * Finds the transfers between bank and Satispay that are in one account and not in the other. This is not always an error: the other file can be missing, or start a day later.
 * @param rows - Movements of all the files, without duplicates.
 */
export function findUnmatchedTransfers(rows: readonly FileRow[]): FileRow[] {
  const approved = rows.filter(isApproved)
  /** Finds the transfers of one type in the Satispay files. */
  const fromSatispay = (type: string) => approved.filter(({ file, movement }) => file.source === 'satispay' && movement.type === type)
  return [...matchTransfers(approved.filter(isTopUpFromBank), fromSatispay('Dalla Banca')), ...matchTransfers(approved.filter(isWithdrawalToBank), fromSatispay('Verso la Banca'))].toSorted(
    (first, second) => Temporal.PlainDate.compare(first.movement.date, second.movement.date),
  )
}

/**
 * Pairs the transfers of the two accounts and returns the ones left alone. With the same amount every week the number is right, but the one left alone can be a neighbor of the missing one.
 * @param bank - Transfers seen by the bank.
 * @param satispay - Same transfers seen by Satispay, with the opposite sign.
 */
function matchTransfers(bank: readonly FileRow[], satispay: readonly FileRow[]): FileRow[] {
  const groups = Map.groupBy([...bank, ...satispay], ({ file, movement }) => `${file.holder} ${Math.abs(movement.amount)}`)
  return [...groups.values()].flatMap((group) => {
    const alone: FileRow[] = []
    // From the oldest: each transfer goes with the first one still waiting in the other account, if it is close enough
    let waiting: FileRow[] = []
    for (const row of group.toSorted((first, second) => Temporal.PlainDate.compare(first.movement.date, second.movement.date))) {
      const isClose = Map.groupBy(waiting, ({ movement }) => movement.date.until(row.movement.date).days <= MAX_DAYS)
      alone.push(...(isClose.get(false) ?? []))
      waiting = isClose.get(true) ?? []
      const match = waiting.findIndex(({ file }) => file.source !== row.file.source)
      if (match === -1) waiting.push(row)
      else waiting.splice(match, 1)
    }
    return [...alone, ...waiting]
  })
}
