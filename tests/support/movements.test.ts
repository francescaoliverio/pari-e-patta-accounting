import { describe, expect, it } from 'vitest'
import { inventMovements } from './movements.ts'
import { createRandom } from './random.ts'

/** Writes movements as text, because two different `Temporal` objects can look equal to a matcher. */
const asText = (seed: number, count: number) => JSON.stringify(inventMovements(createRandom(seed), count))

describe('inventMovements', () => {
  it('gives the same movements for the same seed, and others for another seed', () => {
    expect(asText(1, 1000)).toBe(asText(1, 1000))
    expect(asText(1, 1000)).not.toBe(asText(2, 1000))
  })

  it('covers every kind, repeated rows and special amounts', () => {
    const movements = inventMovements(createRandom(1), 1000)
    expect(movements).toHaveLength(1000)
    expect(new Set(movements.map(({ kind }) => kind)).size).toBe(6)
    expect(new Set(movements.map((movement) => JSON.stringify(movement))).size).toBeLessThan(1000)
    expect(movements.some(({ cents }) => cents === 0)).toBe(true)
  })

  it('goes from the oldest day to the newest', () => {
    const days = inventMovements(createRandom(3), 500).map(({ day }) => day.toString())
    expect(days).toEqual(days.toSorted())
  })
})

describe('matchers', () => {
  it('tells two different days apart, so that comparing movements is a real check', () => {
    expect({ day: Temporal.PlainDate.from('2026-01-01') }).not.toEqual({ day: Temporal.PlainDate.from('2026-01-02') })
  })
})
