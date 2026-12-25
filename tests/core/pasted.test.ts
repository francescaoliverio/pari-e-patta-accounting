import { expect, it } from 'vitest'
import { readPasted } from '../../src/core/pasted.ts'

it.each([
  [' groceries\n', { category: 'Groceries' }],
  ['f', { owner: 'A' }],
  ['2', { owner: 'both' }],
  ['Other', null],
  ['', null],
  ['Groceries\tF', null],
])('understands the pasted text %j', (text, expected) => {
  expect(readPasted(text, ['Bar', 'Groceries'], { A: 'F', B: 'M', both: '2' })).toEqual(expected)
})
