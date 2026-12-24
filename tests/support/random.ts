/** Random choices that can be repeated: the same seed gives the same sequence, so a failing test fails again. */
export type Random = {
  integer: (min: number, max: number) => number
  chance: (probability: number) => boolean
  pick: <Item>(items: readonly Item[]) => Item
}

/**
 * Creates a source of repeatable random choices, with the mulberry32 algorithm.
 * @param seed - Any whole number.
 */
export function createRandom(seed: number): Random {
  let state = seed

  /** Moves to the next number of the sequence, from 0 included to 1 excluded. */
  const next = () => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32
  }

  /** Both limits are included. */
  const integer = (min: number, max: number) => min + Math.floor(next() * (max - min + 1))

  /** True as often as the probability says, from 0 to 1. */
  const chance = (probability: number) => next() < probability

  /** Every item has the same probability. */
  const pick = <Item>(items: readonly Item[]) => {
    const item = items[integer(0, items.length - 1)]
    if (item === undefined) throw new Error('Cannot pick from an empty list')
    return item
  }

  return { integer, chance, pick }
}
