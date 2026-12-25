import { describe, expect, it } from 'vitest'
import { listSavedRules } from '../../src/core/names.ts'
import { EMPTY_HISTORY, takeConfig } from '../../src/core/session.ts'
import { editSettings, EMPTY_SETTINGS } from '../../src/core/settings.ts'
import { ingFile } from '../support/files.ts'
import { load, nameRule, rowOf, run, SETTINGS, shops, showAnswers, startWith } from '../support/session.ts'

const BAR = nameRule('Bar Sunny', 'bar sunny', { category: 'Bar', owner: 'both' })
const RENT = nameRule('Rent', 'rent', { exclude: true })

describe('editSettings', () => {
  it('changes only what the user wrote, without extra spaces and repeated lines', () => {
    expect(editSettings(SETTINGS, { both: ' AB ', categories: ['Bar', ' Bar ', 'Home'] })).toEqual({ settings: { ...SETTINGS, both: 'AB', categories: ['Bar', 'Home'] } })
  })

  it.each([
    [{ both: ' ' }, 'A letter cannot be empty.'],
    [{ people: { ...SETTINGS.people, A: { ...SETTINGS.people.A, letter: '' } } }, 'A letter cannot be empty.'],
    [{ both: 'm' }, 'different letters'],
    [{ incomeCategories: { always: ['Gifts'], onlyPositive: ['gifts'] } }, 'gifts'],
  ])('refuses %j, and says why', (changes, problem) => {
    const result = editSettings(SETTINGS, changes)
    expect('problem' in result && result.problem).toContain(problem)
  })
})

describe('changeSettings', () => {
  it('writes the first settings without any file, and undo takes them back', () => {
    const history = run(EMPTY_HISTORY, { type: 'changeSettings', settings: SETTINGS })
    expect(takeConfig(history.session).settings).toEqual(SETTINGS)
    expect(history.downloaded.settings).toEqual(EMPTY_SETTINGS)
    expect(run(history, { type: 'undo' }).session.settings).toEqual(EMPTY_SETTINGS)
    expect(run(history, { type: 'changeSettings', settings: { ...SETTINGS } })).toBe(history)
  })
})

describe('editRule', () => {
  const start = startWith([ingFile(shops('Bar Sunny'))], [BAR, RENT])

  it('changes a rule and saves it, in one step', () => {
    const history = run(start, { type: 'editRule', name: 'Bar Sunny', change: { type: 'setDefault', name: 'Bar Sunny', changes: { category: 'Dinners' } } })
    expect(listSavedRules(history.session.names)).toEqual([{ ...BAR, category: 'Dinners' }, RENT])
    expect(run(history, { type: 'undo' }).session).toBe(start.session)
  })

  it('saves a renamed rule only with its new name', () => {
    const history = run(start, { type: 'editRule', name: 'The Sun', change: { type: 'renameGroup', from: 'Bar Sunny', to: 'The Sun' } })
    expect(listSavedRules(history.session.names).map(({ name }) => name)).toEqual(['Rent', 'The Sun'])
  })

  it('takes a text from the saved rule that had it', () => {
    const history = run(start, { type: 'editRule', name: 'Bar Sunny', change: { type: 'addText', name: 'Bar Sunny', text: { match: 'contains', text: 'rent' } } })
    expect(listSavedRules(history.session.names)).toMatchObject([
      { name: 'Bar Sunny', recognizedBy: [{ text: 'bar sunny' }, { text: 'rent' }] },
      { name: 'Rent', recognizedBy: [] },
    ])
  })

  it('does nothing when the change does nothing', () => {
    expect(run(start, { type: 'editRule', name: 'Bar Sunny', change: { type: 'setDefault', name: 'Bar Sunny', changes: { category: 'Bar' } } })).toBe(start)
  })
})

describe('removeName', () => {
  it('stops applying the rule: its movements keep their answers, and the excluded ones count again', () => {
    const start = run(startWith([ingFile(shops('Bar Sunny 2', 'Rent'))], [BAR, RENT]), load({ settings: SETTINGS }))
    const history = run(start, { type: 'removeName', name: 'bar sunny' }, { type: 'removeName', name: 'Rent' })
    expect(history.session.names).toEqual([])
    expect(showAnswers(history)).toEqual(['Bar Sunny 2, Bar, both', 'Rent, -, -'])
    expect(rowOf(history, '1:3')).toMatchObject({ reason: null, state: 'review' })
    expect(run(history, { type: 'removeName', name: 'Rent' })).toBe(history)
  })
})
