import { describe, expect, it } from 'vitest'
import { findUnlistedCategories, listCategories } from '../../src/core/categories.ts'
import { EMPTY_HISTORY, type Session } from '../../src/core/session.ts'
import { ingFile } from '../support/files.ts'
import { nameRule, run, startWith } from '../support/session.ts'

const SETTINGS = { people: { F: ['Alice Black'], M: ['Billie White'] }, excludedTexts: [], incomeCategories: { always: ['Extra'], onlyPositive: ['Gifts'] }, categories: ['Groceries', 'Bar', 'Gifts'] }

describe('categories', () => {
  const { session } = run(
    startWith([ingFile([{}])], [nameRule('A', 'a', { category: 'bar' }), nameRule('B', 'b', { category: 'Bar' }), nameRule('C', 'c')]),
    { type: 'edit', ids: ['1:2'], changes: { category: 'Other' } },
    { type: 'loadSettings', settings: SETTINGS },
  )

  it('come first in the order of the settings, then the others in use', () => {
    expect(listCategories(session)).toEqual(['Groceries', 'Bar', 'Gifts', 'bar', 'Extra', 'Other'])
    expect(listCategories(EMPTY_HISTORY.session)).toEqual([])
  })

  it('of the names are pointed out when the settings do not have them, capitals included', () => {
    expect(findUnlistedCategories(session)).toEqual(['bar'])
    const withoutList: Session = { ...session, settings: { ...SETTINGS, categories: [] } }
    expect(findUnlistedCategories(withoutList)).toEqual([])
  })
})
