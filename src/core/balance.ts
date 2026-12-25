import type { SourceFile } from './movement.ts'
import { SOURCES } from './sources/sources.ts'

/** Compares the balance the file ends with and the one its movements lead to. All in cents. */
export type BalanceCheck = { opening: number; moved: number; closing: number; /** Zero when everything matches. */ difference: number }

/**
 * Checks that opening balance + movements = closing balance. Returns `null` when the file does not say the balances.
 * @param file - Imported file, with all its movements.
 */
export function checkBalance(file: SourceFile): BalanceCheck | null {
  const facts = SOURCES[file.source].readBalance(file)
  if (!facts) return null
  const { opening, closing, amounts } = facts
  const moved = amounts.reduce((total, amount) => total + amount, 0)
  return { opening, moved, closing, difference: closing - opening - moved }
}
