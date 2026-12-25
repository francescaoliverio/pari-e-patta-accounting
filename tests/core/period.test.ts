import { describe, expect, it } from 'vitest'
import { findCoverage, isInPeriod } from '../../src/core/period.ts'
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

describe('findCoverage', () => {
  it('goes from the first to the last movement of all the files, whatever their order', () => {
    expect(findCoverage([ingFile([{ date: SECOND }]), satispayFile([{ date: THIRD }, { date: FIRST }])])).toEqual({ from: FIRST, to: THIRD })
    expect(findCoverage([ingFile([])])).toEqual({ from: null, to: null })
  })
})
