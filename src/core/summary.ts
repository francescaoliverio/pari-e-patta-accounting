import type { ExclusionReason } from './exclusions.ts'
import type { FileRow, Person, Source } from './movement.ts'

/** How many movements, and their sum in cents. */
type Total = { count: number; cents: number }

/** Where the money of an account went. Every movement is in exactly one of the totals. */
export type AccountSummary = { holder: Person; source: Source; moneyIn: Total; moneyOut: Total; excluded: Map<ExclusionReason, Total> }

/**
 * Adds up the movements of each account.
 * @param rows - Movements of all the files, with the reason of the excluded ones.
 */
export function summarizeAccounts(rows: readonly (FileRow & { reason: ExclusionReason | null })[]): AccountSummary[] {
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
        moneyIn: addUp(included.filter(({ movement }) => movement.amount > 0)),
        moneyOut: addUp(included.filter(({ movement }) => movement.amount <= 0)),
        excluded,
      },
    ]
  })
}

/**
 * Counts movements and adds up their amounts.
 * @param rows - Any movements.
 */
function addUp(rows: readonly FileRow[]): Total {
  return { count: rows.length, cents: rows.reduce((total, { movement }) => total + movement.amount, 0) }
}
