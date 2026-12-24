import { describe, expect, it } from 'vitest'
import { fillPeriod, findCoverage, isInOrder, isInPeriod } from '../../src/core/period.ts'
import { ingFile, satispayFile } from '../support/files.ts'

const FIRST = Temporal.PlainDate.from('2026-02-01')
const SECOND = FIRST.add({ days: 1 })
const THIRD = FIRST.add({ days: 2 })

describe('isInPeriod', () => {
  it('includes the first and the last day, and has no limit where there is none', () => {
    expect([FIRST, SECOND, THIRD].map((day) => isInPeriod(day, { from: SECOND, to: SECOND }))).toEqual([false, true, false])
    expect([FIRST, SECOND, THIRD].map((day) => isInPeriod(day, { from: null, to: SECOND }))).toEqual([true, true, false])
    expect([FIRST, SECOND, THIRD].map((day) => isInPeriod(day, { from: SECOND, to: null }))).toEqual([false, true, true])
  })
})

describe('isInOrder', () => {
  it('refuses only a first day after the last one', () => {
    expect(isInOrder({ from: FIRST, to: SECOND })).toBe(true)
    expect(isInOrder({ from: SECOND, to: SECOND })).toBe(true)
    expect(isInOrder({ from: THIRD, to: SECOND })).toBe(false)
    expect([isInOrder({ from: null, to: FIRST }), isInOrder({ from: THIRD, to: null })]).toEqual([true, true])
  })
})

describe('fillPeriod', () => {
  it('takes from the files only the days that are not chosen', () => {
    const coverage = { from: FIRST, to: THIRD }
    expect(fillPeriod({ from: null, to: null }, coverage)).toEqual(coverage)
    expect(fillPeriod({ from: SECOND, to: null }, coverage)).toEqual({ from: SECOND, to: THIRD })
    // A first day after the end of the files is not in order with the last day on the page
    expect(isInOrder(fillPeriod({ from: THIRD.add({ days: 1 }), to: null }, coverage))).toBe(false)
  })
})

describe('findCoverage', () => {
  it('goes from the first to the last movement of all the files, whatever their order', () => {
    expect(findCoverage([ingFile([{ date: SECOND }]), satispayFile([{ date: THIRD }, { date: FIRST }])])).toEqual({ from: FIRST, to: THIRD })
    expect(findCoverage([ingFile([])])).toEqual({ from: null, to: null })
  })
})
