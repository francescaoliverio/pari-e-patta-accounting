import { describe, expect, it } from 'vitest'
import type { SessionAction } from '../../src/core/session.ts'
import { listSessionRows } from '../../src/core/session-rows.ts'
import { ingFile, satispayFile } from '../support/files.ts'
import { nameRule, rowOf, run, shops, startWith } from '../support/session.ts'

const BAR = nameRule('Bar Sunny', 'bar sunny', { category: 'Bar', owner: '2' })

describe('lock', () => {
  const history = startWith([ingFile([...shops('Bar Sunny', 'Market'), { type: 'Bonifico In Uscita', name: 'Alice Black' }])], [BAR])

  it('locks only what is complete or excluded', () => {
    const locked = run(history, { type: 'edit', ids: ['1:4'], changes: { exclusion: 'exclude' } }, { type: 'lock', ids: ['1:2', '1:3', '1:4', '9:9'] })
    expect(['1:2', '1:3', '1:4'].map((id) => [rowOf(locked, id).state, rowOf(locked, id).isLocked])).toEqual([
      ['done', true],
      ['review', false],
      ['excluded', true],
    ])
    expect(run(history, { type: 'lock', ids: ['1:3'] })).toBe(history)
  })

  it('stops every change of the answers, and unlocking keeps them', () => {
    const locked = run(history, { type: 'edit', ids: ['1:2'], changes: { note: 'mine' } }, { type: 'lock', ids: ['1:2'] })
    const before = rowOf(locked, '1:2')
    const attempts: SessionAction[] = [
      { type: 'edit', ids: ['1:2'], changes: { name: 'x', category: 'x', owner: 'F', note: 'x', exclusion: 'exclude' } },
      { type: 'setDefault', name: 'Bar Sunny', changes: { category: 'x', owner: 'M', exclude: true } },
      {
        type: 'loadSettings',
        settings: { people: { F: ['a'], M: ['b'] }, incomeCategories: { always: [], onlyPositive: [] }, categories: [] },
        exclusions: [nameRule('Bar Sunny', 'bar', { exclude: true })],
      },
      { type: 'split', movementId: '1:2', others: [-20] },
      { type: 'lock', ids: ['1:2'] },
    ]
    const after = run(locked, ...attempts)
    expect(rowOf(after, '1:2')).toEqual(before)
    expect(rowOf(run(locked, { type: 'unlock', ids: ['1:2'] }), '1:2')).toEqual({ ...before, state: 'ready', isLocked: false })
  })

  it('keeps an excluded row excluded, for the same reason', () => {
    const excluded = run(
      history,
      { type: 'setDefault', name: 'Bar Sunny', changes: { exclude: true } },
      { type: 'lock', ids: ['1:2'] },
      { type: 'setDefault', name: 'Bar Sunny', changes: { exclude: false } },
    )
    expect(rowOf(excluded, '1:2')).toMatchObject({ state: 'excluded', reason: 'by-default', isLocked: true })
  })

  it('is one step to undo, whatever the number of rows', () => {
    const many = startWith([ingFile(shops('Bar Sunny', 'Bar Sunny', 'Bar Sunny'))], [BAR])
    expect(run(many, { type: 'lock', ids: ['1:2', '1:3', '1:4'] }, { type: 'undo' }).session).toBe(many.session)
  })
})

describe('split', () => {
  const history = startWith([ingFile([{ amount: -5400 }, { amount: 101 }, { amount: -1 }, { amount: 0 }])], [])

  it('makes two parts with their own answers, that add up to the total', () => {
    const split = run(
      history,
      { type: 'edit', ids: ['1:2'], changes: { name: 'Mine', category: 'Bar', note: 'first' } },
      { type: 'split', movementId: '1:2', others: [-1800] },
      { type: 'edit', ids: ['1:2/2'], changes: { category: 'Other', owner: 'F' } },
    )
    expect(listSessionRows(split.session).slice(0, 2)).toMatchObject([
      { id: '1:2', movementId: '1:2', part: 1, parts: 2, amount: -3600, answers: { name: 'Mine', category: 'Bar', owner: null, note: 'first' } },
      { id: '1:2/2', movementId: '1:2', part: 2, parts: 2, amount: -1800, answers: { name: 'Mine', category: 'Other', owner: 'F', note: '' } },
    ])
    expect(rowOf(run(split, { type: 'split', movementId: '1:2', others: [-1] }), '1:2').amount).toBe(-5399)
  })

  it.each([
    ['1:2', [0]],
    ['1:2', [100]],
    ['1:2', [-5400]],
    ['1:2', [-5401]],
    ['1:2', [-0.5]],
    ['1:3', [-50]],
    ['1:4', [-1]],
    ['1:5', [1]],
    ['9:9', [1]],
  ])('refuses to split %s in %j', (movementId, others) => {
    expect(run(history, { type: 'split', movementId, others })).toBe(history)
  })

  it('joins the parts again, and forgets the answers of the second', () => {
    const split = run(history, { type: 'split', movementId: '1:3', others: [50] }, { type: 'edit', ids: ['1:3', '1:3/2'], changes: { note: 'mine' } })
    const joined = run(split, { type: 'split', movementId: '1:3', others: [] })
    expect(rowOf(joined, '1:3')).toMatchObject({ amount: 101, parts: 1, answers: { note: 'mine' } })
    expect(Object.keys(joined.session.edits)).toEqual(['1:3'])
    expect(run(joined, { type: 'undo' }).session).toBe(split.session)
    expect(run(joined, { type: 'split', movementId: '1:3', others: [] })).toBe(joined)
  })

  it('does not change when one part is locked', () => {
    const locked = run(history, { type: 'split', movementId: '1:2', others: [-1800] }, { type: 'edit', ids: ['1:2/2'], changes: { category: 'Bar', owner: 'F' } }, { type: 'lock', ids: ['1:2/2'] })
    expect(run(locked, { type: 'split', movementId: '1:2', others: [] })).toBe(locked)
    expect(run(locked, { type: 'split', movementId: '1:2', others: [-10] })).toBe(locked)
  })

  it('leaves out both parts of a movement that is a copy', () => {
    const copied = run(startWith([satispayFile([{ status: 'In corso' }])]), { type: 'split', movementId: '1:2', others: [-20] }, { type: 'import', file: satispayFile([{ externalId: 'other' }]) })
    expect(listSessionRows(copied.session).map(({ state, amount }) => [state, amount])).toEqual([
      ['excluded', -100],
      ['excluded', -20],
      ['review', -120],
    ])
  })

  it('gives the new part the choice to exclude or to keep the movement', () => {
    const waiting = startWith([satispayFile([{ status: 'In corso' }, {}])])
    const kept = run(waiting, { type: 'edit', ids: ['1:2'], changes: { exclusion: 'recover' } }, { type: 'split', movementId: '1:2', others: [-20] })
    expect(rowOf(kept, '1:2/2').reason).toBeNull()
    const excluded = run(waiting, { type: 'edit', ids: ['1:3'], changes: { exclusion: 'exclude' } }, { type: 'split', movementId: '1:3', others: [-20] })
    expect(rowOf(excluded, '1:3/2').reason).toBe('by-hand')
    const disputed = run(waiting, { type: 'import', file: satispayFile([{ externalId: 'id-1', status: 'Annullato' }]) }, { type: 'split', movementId: '1:3', others: [-20] })
    expect(rowOf(disputed, '1:3/2')).toMatchObject({ state: 'review', isDisputed: true })
  })

  it('keeps the answers of a part when its amount changes, and forgets the ones of a part that goes away', () => {
    const three = run(history, { type: 'split', movementId: '1:2', others: [-10, -20] }, { type: 'edit', ids: ['1:2', '1:2/2', '1:2/3'], changes: { name: 'Mine', note: 'mine' } })
    const two = run(three, { type: 'split', movementId: '1:2', others: [-30] })
    expect(Object.keys(two.session.edits)).toEqual(['1:2', '1:2/2'])
    expect(rowOf(two, '1:2/2').answers.note).toBe('mine')
  })
})
