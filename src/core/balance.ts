import type { Movement, SourceFile } from './movement.ts'

/** Compares the balance the file ends with and the one its movements lead to. All in cents. */
export type BalanceCheck = { opening: number; moved: number; closing: number; /** Zero when everything matches. */ difference: number }

/**
 * Checks that opening balance + movements = closing balance. Returns `null` when the file does not say the balances.
 * @param file - Imported file, with all its movements.
 */
export function checkBalance(file: SourceFile): BalanceCheck | null {
  const facts = file.source === 'ing' ? readIngBalance(file) : readSatispayBalance(file.movements)
  if (!facts) return null
  const { opening, closing, amounts } = facts
  const moved = sum(amounts)
  return { opening, moved, closing, difference: closing - opening - moved }
}

/**
 * ING writes the two balances in their own rows.
 * @param file - File with at most one balance of each kind.
 */
function readIngBalance(file: SourceFile) {
  const { balanceRows, movements } = file
  const opening = balanceRows.find(({ kind }) => kind === 'opening')
  const closing = balanceRows.find(({ kind }) => kind === 'closing')
  return opening && closing ? { opening: opening.amount, closing: closing.amount, amounts: movements.map(({ amount }) => amount) } : null
}

/**
 * Satispay writes the balance after most of the movements, so the check goes from the oldest to the newest that has it. Some neighbors are swapped in the file: if they are the first two or the last two, the difference is not zero even if nothing is wrong.
 * @param movements - Movements from newest to oldest, like in the file.
 */
function readSatispayBalance(movements: readonly Movement[]) {
  const newest = movements.findIndex(({ balanceAfter }) => balanceAfter !== null)
  const oldest = movements.findLastIndex(({ balanceAfter }) => balanceAfter !== null)
  const closing = movements[newest]?.balanceAfter ?? null
  const firstBalance = movements[oldest]?.balanceAfter ?? null
  if (closing === null || firstBalance === null) return null
  // A cancelled movement never changed the balance, while one in progress already did
  const amounts = movements.slice(newest, oldest + 1).map(({ status, amount }) => (status === 'Annullato' ? 0 : amount))
  return { opening: firstBalance - (amounts.at(-1) ?? 0), closing, amounts }
}

/**
 * Adds up amounts.
 * @param amounts - Cents.
 */
function sum(amounts: readonly number[]): number {
  return amounts.reduce((total, amount) => total + amount, 0)
}
