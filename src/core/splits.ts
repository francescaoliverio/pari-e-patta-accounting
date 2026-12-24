/** Cents of the parts after the first, by id of the movement. The first part is what is left, so the total is always the original one. */
export type Splits = Readonly<Record<string, readonly number[]>>

/**
 * Gives the amounts of all the parts of a movement.
 * @param total - Cents of the movement.
 * @param others - Cents of the parts after the first.
 */
export function listParts(total: number, others: readonly number[]): number[] {
  return [others.reduce((left, part) => left - part, total), ...others]
}

/**
 * Tells whether a movement can be split this way: no empty part, and all with the sign of the movement.
 * @param total - Cents of the movement.
 * @param others - Cents of the parts after the first.
 */
export function canSplit(total: number, others: readonly number[]): boolean {
  return others.length > 0 && listParts(total, others).every((part) => Number.isSafeInteger(part) && part !== 0 && Math.sign(part) === Math.sign(total))
}

/**
 * Makes the id of a part. The first one keeps the id of the movement, and so its answers.
 * @param movementId - Movement that is split.
 * @param part - Position of the part, from 1.
 */
export function partId(movementId: string, part: number): string {
  return part === 1 ? movementId : `${movementId}/${part}`
}
