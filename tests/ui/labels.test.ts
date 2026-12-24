import { expect, it } from 'vitest'
import { showAmount } from '../../src/ui/labels.ts'

it.each([
  [1899, '€18.99'],
  [-680, '−€6.80'],
  [120_000, '€1,200.00'],
  [-123_456_789, '−€1,234,567.89'],
  [0, '€0.00'],
  [-1, '−€0.01'],
])('writes %i cents as %s', (cents, text) => {
  expect(showAmount(cents)).toBe(text)
})
