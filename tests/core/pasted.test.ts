import { expect, it } from 'vitest'
import { readPasted } from '../../src/core/pasted.ts'

it.each([
  [' groceries\n', { category: 'Groceries' }],
  ['f', { owner: 'F' }],
  ['2', { owner: '2' }],
  ['Other', null],
  ['', null],
  ['Groceries\tF', null],
])('understands the pasted text %j', (text, expected) => {
  expect(readPasted(text, ['Bar', 'Groceries'])).toEqual(expected)
})
