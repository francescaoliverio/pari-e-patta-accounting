import type { ExclusionReason } from './exclusions.ts'
import type { Person, Source } from './movement.ts'
import type { Row } from './row.ts'

/** What is needed to count a movement, or a part of it. */
type CountedRow = Pick<Row, 'file' | 'movementId' | 'amount' | 'reason'>

/** How many movements, and their sum in cents. */
type Total = { count: number; cents: number }

/** Where the money of an account went. Every movement is in exactly one of the totals. */
export type AccountSummary = { holder: Person; source: Source; moneyIn: Total; moneyOut: Total; excluded: Map<ExclusionReason, Total> }

/**
 * Adds up the movements of each account.
 * @param rows - Movements of all the files, with the reason of the excluded ones.
 */
export function summarizeAccounts(rows: readonly CountedRow[]): AccountSummary[] {
  return [...Map.groupBy(rows, ({ file }) => `${file.holder} ${file.source}`).values()].flatMap((group) => {
    const [first] = group
    if (!first) return []
    const included = group.filter(({ reason }) => reason === null)
    const excluded = new Map<ExclusionReason, Total>()
    for (const [reason, reasonRows] of Map.groupBy(group, (row) => row.reason)) if (reason !== null) excluded.set(reason, addUp(reasonRows))
    return [
      {
        holder: first.file.holder,
        source: first.file.source,
        moneyIn: addUp(included.filter(({ amount }) => amount > 0)),
        moneyOut: addUp(included.filter(({ amount }) => amount <= 0)),
        excluded,
      },
    ]
  })
}

/**
 * Counts movements and adds up their amounts. The parts of a split movement are one movement.
 * @param rows - Any movements or parts.
 */
function addUp(rows: readonly CountedRow[]): Total {
  return { count: new Set(rows.map(({ movementId }) => movementId)).size, cents: rows.reduce((total, { amount }) => total + amount, 0) }
}
