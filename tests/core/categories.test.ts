import { describe, expect, it } from 'vitest'
import { findUnlistedCategories, listCategories } from '../../src/core/categories.ts'
import { EMPTY_HISTORY, type Session } from '../../src/core/session.ts'
import { EMPTY_SETTINGS } from '../../src/core/settings.ts'
import { ingFile } from '../support/files.ts'
import { load, SETTINGS, nameRule, run, startWith } from '../support/session.ts'

const MINE = { ...SETTINGS, incomeCategories: { always: ['Extra'], onlyPositive: ['Gifts'] }, categories: ['Groceries', 'Bar', 'Gifts'] }

describe('categories', () => {
  const { session } = run(
    startWith([ingFile([{}])], [nameRule('A', 'a', { category: 'bar' }), nameRule('B', 'b', { category: 'Bar' }), nameRule('C', 'c')]),
    { type: 'edit', ids: ['1:2'], changes: { category: 'Other' } },
    load({ settings: MINE }),
  )

  it('come first in the order of the settings, then the others in use', () => {
    expect(listCategories(session)).toEqual(['Groceries', 'Bar', 'Gifts', 'bar', 'Extra', 'Other'])
    expect(listCategories(EMPTY_HISTORY.session)).toEqual([])
  })

  it('of the names and of the income are pointed out when they are not in the whole list, capitals included', () => {
    expect(findUnlistedCategories(session)).toEqual(['bar', 'Extra'])
    const withoutList: Session = { ...session, settings: { ...MINE, categories: [] } }
    expect(findUnlistedCategories(withoutList)).toEqual(['bar', 'Bar', 'Extra', 'Gifts'])
    const withoutAny: Session = { ...session, settings: EMPTY_SETTINGS }
    expect(findUnlistedCategories(withoutAny)).toEqual([])
  })
})
