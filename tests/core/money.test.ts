import { describe, expect, it } from 'vitest'
import { amountFromNumber, formatAmount, parseAmount, parseTypedAmount } from '../../src/core/money.ts'
import { createRandom } from '../support/random.ts'

describe('parseAmount', () => {
  it.each([
    ['-58,39', -5839],
    ['+1.035,00', 103_500],
    ['1.234.567,89', 123_456_789],
    ['1035,00', 103_500],
    ['0,00', 0],
    ['-0,00', 0],
    ['+12', 1200],
    ['1.035', 103_500],
    ['12,5', 1250],
    ['0,05', 5],
    [' -58,39 ', -5839],
  ])('reads %j as %i cents', (text, cents) => {
    expect(parseAmount(text)).toBe(cents)
  })

  it.each([
    '',
    '-',
    ',50',
    '12,',
    '12,345',
    '12.34',
    '1.03,00',
    '10.35,00',
    '1,035.00',
    '1.0355,00',
    '1035.000,00',
    '0.500',
    '000.001',
    '--5,00',
    '+-5,00',
    '5,00-',
    '1 035,00',
    '€ 5,00',
    '1e3',
    'abc',
    '99999999999999999,00',
  ])('refuses %j', (text) => {
    expect(parseAmount(text)).toBeNull()
  })
})

describe('amountFromNumber', () => {
  it.each([
    [-12.34, -1234],
    [0.1 + 0.2, 30],
    [1.15, 115],
    [8.2 * 3, 2460],
    [1_234_567.89, 123_456_789],
    [0, 0],
    [-0, 0],
    [-1e-12, 0],
  ])('converts %d to %i cents', (value, cents) => {
    expect(amountFromNumber(value)).toBe(cents)
  })

  it.each([1.005, 12.345, 12.3401, 0.001, -0.004, Number.NaN, Number.POSITIVE_INFINITY, 1e15])('refuses %d', (value) => {
    expect(amountFromNumber(value)).toBeNull()
  })
})

describe('formatAmount', () => {
  it.each([
    [103_500, '1035,00'],
    [-5839, '-58,39'],
    [5, '0,05'],
    [-5, '-0,05'],
    [-100, '-1,00'],
    [0, '0,00'],
    [-0, '0,00'],
    [123_456_789, '1234567,89'],
  ])('writes %i cents as %s', (cents, text) => {
    expect(formatAmount(cents)).toBe(text)
  })

  it('writes amounts that are read back the same', () => {
    const random = createRandom(7)
    for (let round = 0; round < 1000; round++) {
      const cents = random.integer(-10_000_000, 10_000_000)
      expect(parseAmount(formatAmount(cents))).toBe(cents)
      expect(amountFromNumber(cents / 100)).toBe(cents)
    }
  })
})

describe('parseTypedAmount', () => {
  it.each([
    ['18.99', 1899],
    [' 18,99 ', 1899],
    ['18', 1800],
    ['18.9', 1890],
    ['0,01', 1],
    ['0', 0],
    ['1.234', null],
    ['1.234,50', null],
    ['-5', null],
    ['+5', null],
    ['5.', null],
    [',5', null],
    ['1e3', null],
    ['', null],
    ['99999999999999999999', null],
  ])('reads "%s" as %s', (text, cents) => {
    expect(parseTypedAmount(text)).toBe(cents)
  })
})
