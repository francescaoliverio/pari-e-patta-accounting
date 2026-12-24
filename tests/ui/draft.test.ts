import { describe, expect, it } from 'vitest'
import { findSharedAnswers, updateDraft } from '../../src/ui/draft.ts'

const ANSWERS = { name: 'Bar Turin', category: '', owner: null, note: 'dinner' }

describe('updateDraft', () => {
  it('keeps the changes of all the fields', () => {
    const draft = updateDraft(ANSWERS, updateDraft(ANSWERS, { name: '' }, { category: 'Bar' }), { owner: '2', note: '' })
    expect(draft).toEqual({ name: '', category: 'Bar', owner: '2', note: '' })
  })

  it('forgets a field that is back to its current answer', () => {
    const draft = { name: 'Other', category: 'B', owner: 'F' as const, note: 'x' }
    expect(updateDraft(ANSWERS, draft, { category: '' })).toEqual({ name: 'Other', owner: 'F', note: 'x' })
    expect(updateDraft(ANSWERS, draft, { ...ANSWERS })).toEqual({})
  })
})

describe('findSharedAnswers', () => {
  it('shows only what is the same in all the movements', () => {
    const first = { answers: { ...ANSWERS, category: 'Bar', owner: 'F' as const } }
    expect(findSharedAnswers([first])).toEqual({ name: 'Bar Turin', category: 'Bar', owner: 'F', note: '' })
    expect(findSharedAnswers([first, { answers: { ...first.answers, category: 'Dinners' } }])).toEqual({ name: 'Bar Turin', category: '', owner: 'F', note: '' })
    expect(findSharedAnswers([first, { answers: { ...first.answers, name: 'Other', owner: null } }])).toEqual({ name: '', category: 'Bar', owner: null, note: '' })
  })
})
