import { describe, expect, it, vi } from 'vitest'
import { dayFromSerial, formatDay, parseDay, parseTypedDay } from '../../src/core/day.ts'

describe('parseDay', () => {
  it.each([
    ['01/02/2026', '2026-02-01'],
    ['29/02/2028', '2028-02-29'],
    ['31/12/2025', '2025-12-31'],
    [' 31/12/2025 ', '2025-12-31'],
  ])('reads %j as %s', (text, day) => {
    expect(parseDay(text)?.toString()).toBe(day)
  })

  it.each(['31/02/2026', '29/02/2026', '00/01/2026', '01/13/2026', '2026-02-01', '1/2/2026', '01/02/26', '01/02/2026 10:00', 'x01/02/2026', ''])('refuses %j', (text) => {
    expect(parseDay(text)).toBeNull()
  })
})

describe('parseTypedDay', () => {
  const around = { from: Temporal.PlainDate.from('2025-11-15'), to: Temporal.PlainDate.from('2026-12-28') }

  it.each([
    ['20/12/2026', '2026-12-20'],
    [' 1/2/2026 ', '2026-02-01'],
    ['1.2.26', '2026-02-01'],
    ['1-2-2024', '2024-02-01'],
    ['1/2', '2026-02-01'],
    // In December the last year is too late, and in November both are good
    ['30/12', '2025-12-30'],
    ['20/11', '2026-11-20'],
  ])('reads %j as %s', (text, day) => {
    expect(parseTypedDay(text, around)?.toString()).toBe(day)
  })

  it('takes the last year when the day is not in the files', () => {
    const march = { from: Temporal.PlainDate.from('2026-03-01'), to: Temporal.PlainDate.from('2026-03-31') }
    expect(parseTypedDay('1/4', march)?.toString()).toBe('2026-04-01')
  })

  it.each(['', '31/2', '31/02/2026', '20', '2026-12-20', '1/13', '1/2/026', '20/12/0026', '20/12/1926', 'x1/2'])('refuses %j', (text) => {
    expect(parseTypedDay(text, around)).toBeNull()
  })

  it('needs the year when there are no movements', () => {
    expect(parseTypedDay('1/2', { from: null, to: null })).toBeNull()
    expect(parseTypedDay('1/2/2026', { from: null, to: null })?.toString()).toBe('2026-02-01')
  })
})

describe('parseDay in an old browser', () => {
  it('does not blame the day when Temporal is missing', () => {
    vi.stubGlobal('Temporal', undefined)
    expect(() => parseDay('01/02/2026')).toThrow(TypeError)
    vi.unstubAllGlobals()
  })
})

describe('dayFromSerial', () => {
  it.each([
    [61, '1900-03-01'],
    [25_569, '1970-01-01'],
    [46_054, '2026-02-01'],
    [46_054.999_99, '2026-02-01'],
    [46_081, '2026-02-28'],
    [46_082, '2026-03-01'],
    [2_958_465, '9999-12-31'],
  ])('converts %d to %s', (serial, day) => {
    expect(dayFromSerial(serial)?.toString()).toBe(day)
  })

  it.each([0, 60, -5, Number.NaN, Number.POSITIVE_INFINITY, 2_958_466])('refuses %d', (serial) => {
    expect(dayFromSerial(serial)).toBeNull()
  })
})

describe('formatDay', () => {
  it('writes day, month and year, with zeros in front', () => {
    expect(formatDay(Temporal.PlainDate.from('2026-02-01'))).toBe('01/02/2026')
  })

  it('writes days that are read back the same, across a leap year', () => {
    const start = Temporal.PlainDate.from('2027-12-01')
    for (let days = 0; days < 500; days++) {
      const day = start.add({ days })
      expect(parseDay(formatDay(day))?.toString()).toBe(day.toString())
    }
  })
})
