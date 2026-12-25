import { describe, expect, it } from 'vitest'
import { listSessionRows } from '../../src/core/session-rows.ts'
import { findSharedAnswers } from '../../src/core/shared-answers.ts'
import { ingFile } from '../support/files.ts'
import { nameRule, run, shops, startWith } from '../support/session.ts'

const START = startWith([ingFile(shops('Market 24', 'Market 24 Roma', 'Cinema Aurora'))], [nameRule('Market', 'market 24', { category: 'Groceries', owner: 'B' })])

describe('findSharedAnswers', () => {
  it('gives the values that all the movements have', () => {
    const { session } = run(START, { type: 'edit', ids: ['1:2', '1:3'], changes: { note: 'dinner in Milan' } })
    expect(findSharedAnswers(listSessionRows(session).slice(0, 2))).toEqual({ name: 'Market', category: 'Groceries', owner: 'B', note: 'dinner in Milan' })
  })

  it('leaves out only the values that are different', () => {
    const { session } = run(START, { type: 'edit', ids: ['1:3'], changes: { owner: 'both', note: 'dinner' } })
    expect(findSharedAnswers(listSessionRows(session).slice(0, 2))).toEqual({ name: 'Market', category: 'Groceries', owner: undefined, note: undefined })
  })

  it('tells a missing answer from a different one', () => {
    const rows = listSessionRows(START.session)
    expect(findSharedAnswers(rows.slice(2))).toEqual({ name: 'Cinema Aurora', category: '', owner: null, note: '' })
    expect(findSharedAnswers(rows)).toEqual({ name: undefined, category: undefined, owner: undefined, note: '' })
  })

  it('finds nothing in common without movements', () => {
    expect(findSharedAnswers([])).toEqual({ name: undefined, category: undefined, owner: undefined, note: undefined })
  })
})
