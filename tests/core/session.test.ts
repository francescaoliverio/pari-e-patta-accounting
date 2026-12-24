import { describe, expect, it } from 'vitest'
import type { Movement, SourceFile } from '../../src/core/movement.ts'
import type { Rule } from '../../src/core/rules.ts'
import { listSessionRows } from '../../src/core/session-rows.ts'
import { EMPTY_HISTORY, sessionReducer, type Edit, type SessionAction, type SessionHistory } from '../../src/core/session.ts'
import type { Settings } from '../../src/core/settings.ts'
import { ingFile, satispayFile } from '../support/files.ts'

const SETTINGS: Settings = { people: { F: ['Ada Neri'], M: ['Bianca Rossi'] }, excludedTexts: ['affitto'], incomeCategories: { always: ['Stipendio'], onlyPositive: ['Regali'] } }
const RULE: Rule = { match: 'exact', text: 'bar sport', name: 'Bar', category: 'Colazione', owner: '2' }

/** Applies actions one after the other. */
const run = (actions: readonly SessionAction[], start: SessionHistory = EMPTY_HISTORY) => actions.reduce(sessionReducer, start)

/** Imports files and loads the rules. */
const start = (files: SourceFile[], rules: Rule[] = [RULE]) =>
  run([...files.map((file) => ({ type: 'import' as const, file })), { type: 'loadSettings', settings: SETTINGS }, { type: 'loadRules', rules }])

/** Shows state, reason and answers of each movement. */
const show = (history: SessionHistory) => listSessionRows(history.session).map(({ state, reason, answers: { name, category, owner, note } }) => [state, reason, name, category, owner, note])

/** Shows only the first movement, after changing it. */
const showEdited = (movement: Partial<Movement>, changes: Partial<Edit>, rules = [RULE]) => show(run([{ type: 'edit', ids: ['1:2'], changes }], start([ingFile([movement])], rules)))[0]

describe('listSessionRows', () => {
  it('is ready when a rule gives every answer, and to review when one is missing', () => {
    expect(show(start([ingFile([{}, { name: 'Mercato' }])]))).toEqual([
      ['ready', null, 'Bar', 'Colazione', '2', ''],
      ['review', null, 'Mercato', '', null, ''],
    ])
  })

  it.each([{ name: null }, { category: null }, { owner: null }])('asks when the rule has %o', (missing) => {
    const [row] = show(start([ingFile([{}])], [{ ...RULE, ...missing }]))
    expect(row?.[0]).toBe('review')
  })

  it('prefers the answers of the user, and goes back to the rule when they are emptied', () => {
    expect(showEdited({}, { category: ' Cena ', owner: 'F', note: ' con Claudia ' })).toEqual(['ready', null, 'Bar', 'Cena', 'F', 'con Claudia'])
    expect(showEdited({}, { category: '  ' })).toEqual(['ready', null, 'Bar', 'Colazione', '2', ''])
  })

  it('never makes ready something unknown, unless the user answers', () => {
    const unknown = { type: 'Causale Mai Vista' }
    expect(showEdited(unknown, {})).toEqual(['review', null, 'Bar Sport', '', null, ''])
    expect(showEdited(unknown, { category: 'Bar', owner: '2' })?.[0]).toBe('ready')
    expect(show(start([satispayFile([{ status: 'Stato Nuovo' }])]))[0]?.[0]).toBe('review')
  })

  it('excludes for a reason, by hand, and recovers', () => {
    const rent = { description: 'affitto', name: 'Bar Sport' }
    expect(showEdited(rent, {})?.slice(0, 2)).toEqual(['excluded', 'excluded-text'])
    expect(showEdited(rent, { exclusion: 'recover' })?.slice(0, 2)).toEqual(['ready', null])
    expect(showEdited(rent, { exclusion: 'exclude' })?.slice(0, 2)).toEqual(['excluded', 'by-hand'])
    expect(showEdited({}, { exclusion: 'exclude' })?.slice(0, 2)).toEqual(['excluded', 'by-hand'])
  })

  it('counts once a movement that is in two files, and keeps what the user answered', () => {
    const first = run([{ type: 'edit', ids: ['1:2'], changes: { note: 'mine' } }], start([ingFile([{}])]))
    expect(show(run([{ type: 'import', file: ingFile([{}, {}]) }], first)).map((row) => [row[0], row[1], row[5]])).toEqual([
      ['ready', null, 'mine'],
      ['excluded', 'duplicate', ''],
      ['ready', null, ''],
    ])
  })

  it('works without settings and rules', () => {
    expect(show(run([{ type: 'import', file: ingFile([{ description: 'affitto' }]) }]))).toEqual([['review', null, 'Bar Sport', '', null, '']])
  })
})

describe('sessionReducer', () => {
  it('answers many movements, then changes one of them', () => {
    const files = [ingFile([{ name: 'Mercato' }, { name: 'Mercato' }])]
    const history = run(
      [
        { type: 'edit', ids: ['1:2', '1:3'], changes: { category: 'Spesa', owner: '2' } },
        { type: 'edit', ids: ['1:3'], changes: { owner: 'M' } },
      ],
      start(files),
    )
    expect(show(history)).toEqual([
      ['ready', null, 'Mercato', 'Spesa', '2', ''],
      ['ready', null, 'Mercato', 'Spesa', 'M', ''],
    ])
  })

  it('goes back one change at a time, to the very same sessions', () => {
    const states = [EMPTY_HISTORY]
    const actions: SessionAction[] = [
      { type: 'import', file: ingFile([{}]) },
      { type: 'loadSettings', settings: SETTINGS },
      { type: 'loadRules', rules: [RULE] },
      { type: 'edit', ids: ['1:2'], changes: { exclusion: 'exclude' } },
      { type: 'open', session: EMPTY_HISTORY.session },
    ]
    for (const action of actions) states.push(sessionReducer(states.at(-1) ?? EMPTY_HISTORY, action))
    let current = states.at(-1) ?? EMPTY_HISTORY
    for (const expected of states.toReversed().slice(1)) {
      current = sessionReducer(current, { type: 'undo' })
      expect(current.session).toBe(expected.session)
    }
    expect(sessionReducer(current, { type: 'undo' })).toBe(current)
  })

  it('does not add a step to undo when nothing changes', () => {
    const history = start([ingFile([{}])])
    expect(run([{ type: 'edit', ids: ['1:2'], changes: { category: ' ' } }], history)).toBe(history)
    expect(run([{ type: 'edit', ids: ['9:9'], changes: { category: 'Bar' } }], history)).toBe(history)
    expect(run([{ type: 'edit', ids: [], changes: { category: 'Bar' } }], history)).toBe(history)
  })

  it('clears everything, also the steps to undo', () => {
    expect(run([{ type: 'clear' }], start([ingFile([{}])]))).toEqual({ session: { files: [], settings: null, rules: [], edits: {} }, past: [] })
  })
})
