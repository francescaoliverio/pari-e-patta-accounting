import { describe, expect, it } from 'vitest'
import { inventMovements } from './movements.ts'
import { createRandom } from './random.ts'

/** Writes movements as text, days included. */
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
    const cents = movements.map((movement) => movement.cents)
    expect(Math.min(...cents)).toBe(0)
    expect(Math.max(...cents)).toBe(123_456_789)
  })

  it('covers names and notes with separators, and both shops and people', () => {
    const movements = inventMovements(createRandom(1), 1000)
    expect(movements.some(({ name }) => name.includes(';'))).toBe(true)
    expect(movements.some(({ note }) => note.includes(';'))).toBe(true)
    expect(movements.filter(({ kind }) => kind === 'sent').map(({ name }) => name)).toContain('Alice Black')
  })

  it('goes from the oldest day to the newest', () => {
    const days = inventMovements(createRandom(3), 500).map(({ day }) => day.toString())
    expect(days).toEqual(days.toSorted())
  })
})

describe('createRandom', () => {
  it('gives every number between the two limits, and no others', () => {
    const random = createRandom(1)
    expect(new Set(Array.from({ length: 200 }, () => random.integer(5, 7)))).toEqual(new Set([5, 6, 7]))
  })
})

describe('matchers', () => {
  it('tells two different days apart, so that comparing movements is a real check', () => {
    expect({ day: Temporal.PlainDate.from('2026-01-01') }).not.toEqual({ day: Temporal.PlainDate.from('2026-01-02') })
  })
})
