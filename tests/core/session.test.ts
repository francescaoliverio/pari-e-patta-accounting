import { describe, expect, it } from 'vitest'
import type { Movement, SourceFile } from '../../src/core/movement.ts'
import type { Rule } from '../../src/core/rules.ts'
import { canRecover, listSessionRows } from '../../src/core/session-rows.ts'
import { EMPTY_HISTORY, sessionReducer, type Edit, type SessionAction, type SessionHistory } from '../../src/core/session.ts'
import type { Settings } from '../../src/core/settings.ts'
import { ingFile, satispayFile } from '../support/files.ts'

const SETTINGS: Settings = { people: { F: ['Alice Black'], M: ['Billie White'] }, excludedTexts: ['rent'], incomeCategories: { always: ['Salary'], onlyPositive: ['Gifts'] } }
const RULE: Rule = { match: 'exact', text: 'bar turin', name: 'Bar', category: 'Breakfast', owner: '2' }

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
    expect(show(start([ingFile([{}, { name: 'Market' }])]))).toEqual([
      ['ready', null, 'Bar', 'Breakfast', '2', ''],
      ['review', null, 'Market', '', null, ''],
    ])
  })

  it.each([{ name: null }, { category: null }, { owner: null }])('asks when the rule has %o', (missing) => {
    const [row] = show(start([ingFile([{}])], [{ ...RULE, ...missing }]))
    expect(row?.[0]).toBe('review')
  })

  it('prefers the answers of the user, and goes back to the rule when they are emptied', () => {
    expect(showEdited({}, { category: ' Dinner ', owner: 'F', note: ' con Claude ' })).toEqual(['ready', null, 'Bar', 'Dinner', 'F', 'con Claude'])
    expect(showEdited({}, { category: '  ' })).toEqual(['ready', null, 'Bar', 'Breakfast', '2', ''])
  })

  it('never makes ready something unknown, unless the user answers', () => {
    const unknown = { type: 'Never Seen Type' }
    expect(showEdited(unknown, {})).toEqual(['review', null, 'Bar Turin', '', null, ''])
    expect(showEdited(unknown, { category: 'Bar', owner: '2' })?.[0]).toBe('ready')
    expect(show(start([satispayFile([{ status: 'New Status' }])]))[0]?.[0]).toBe('review')
  })

  it('excludes for a reason, by hand, and recovers', () => {
    const rent = { description: 'rent', name: 'Bar Turin' }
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

  it('counts once a payment that was waiting and is now approved, with the answers given before', () => {
    const waiting = start([satispayFile([{ status: 'In corso' }])])
    const answered = run([{ type: 'edit', ids: ['1:2'], changes: { category: 'Dinner', owner: 'F', note: 'mine', exclusion: 'recover' } }], waiting)
    const history = run([{ type: 'import', file: satispayFile([{}]) }], answered)
    expect(show(history)).toEqual([
      ['excluded', 'duplicate', 'Bar', 'Dinner', 'F', 'mine'],
      ['ready', null, 'Bar', 'Dinner', 'F', 'mine'],
    ])
    expect(show(run([{ type: 'edit', ids: ['1:2'], changes: { exclusion: 'recover' } }], history))[0]?.[1]).toBe('duplicate')
    const excluded = run(
      [
        { type: 'edit', ids: ['1:2'], changes: { exclusion: 'exclude' } },
        { type: 'import', file: satispayFile([{}]) },
      ],
      waiting,
    )
    expect(show(excluded).map(([, reason]) => reason)).toEqual(['duplicate', 'by-hand'])
  })

  it('excludes a payment that was waiting, recovered by the user and then cancelled', () => {
    const recovered = run([{ type: 'edit', ids: ['1:2'], changes: { exclusion: 'recover' } }], start([satispayFile([{ status: 'In corso' }])]))
    const history = run([{ type: 'import', file: satispayFile([{ status: 'Annullato' }]) }], recovered)
    expect(show(history).map(([state, reason]) => [state, reason])).toEqual([
      ['excluded', 'duplicate'],
      ['excluded', 'not-approved'],
    ])
  })

  it('does not change the other movements when an unrelated file is imported', () => {
    const history = run(
      [
        { type: 'edit', ids: ['2:2'], changes: { exclusion: 'recover' } },
        { type: 'edit', ids: ['2:2'], changes: { category: 'Gifts', note: 'mine' } },
        { type: 'edit', ids: ['2:2'], changes: { exclusion: 'exclude' } },
      ],
      start([ingFile([{}]), ingFile([{}])]),
    )
    expect(show(history)[0]).toEqual(['ready', null, 'Bar', 'Breakfast', '2', ''])
    expect(show(run([{ type: 'import', file: satispayFile([{}]) }], history)).slice(0, 2)).toEqual(show(history))
  })

  it('can recover a copy of an ING row, because without an id it could be another movement', () => {
    const history = run([{ type: 'edit', ids: ['2:2'], changes: { exclusion: 'recover' } }], start([ingFile([{}]), ingFile([{}])]))
    expect(show(history).map(([state]) => state)).toEqual(['ready', 'ready'])
    expect(listSessionRows(start([ingFile([{}]), ingFile([{}])]).session).map((row) => canRecover(row, row.reason))).toEqual([true, true])
    expect(listSessionRows(start([satispayFile([{}]), satispayFile([{}])]).session).map((row) => canRecover(row, row.reason))).toEqual([true, false])
  })

  it('goes back to the automatic exclusion after excluding and recovering', () => {
    const ids = ['1:2', '2:2']
    const history = start([ingFile([{}]), ingFile([{}])])
    const changed = run(
      [
        { type: 'edit', ids, changes: { exclusion: 'exclude' } },
        { type: 'edit', ids, changes: { exclusion: 'recover' } },
      ],
      history,
    )
    expect(show(changed)).toEqual(show(history))
  })

  it('never uses the note of the bank as the note of the user', () => {
    expect(showEdited({ note: 'from the bank' }, {})?.[5]).toBe('')
  })

  it('excludes the transfers with either person, and says first that a movement is a copy', () => {
    const files = [
      ingFile([
        { type: 'Bonifico In Uscita', name: 'Black Alice' },
        { type: 'Bonifico In Uscita', name: 'Billie White' },
      ]),
    ]
    expect(show(start(files)).map(([, reason]) => reason)).toEqual(['between-us', 'between-us'])
    expect(show(start([...files, ...files])).map(([, reason]) => reason)).toEqual(['between-us', 'between-us', 'duplicate', 'duplicate'])
  })

  it('works without settings and rules', () => {
    expect(show(run([{ type: 'import', file: ingFile([{ description: 'rent' }]) }]))).toEqual([['review', null, 'Bar Turin', '', null, '']])
  })
})

describe('sessionReducer', () => {
  it('answers many movements, then changes one of them', () => {
    const files = [ingFile([{ name: 'Market' }, { name: 'Market' }])]
    const history = run(
      [
        { type: 'edit', ids: ['1:2', '1:3'], changes: { category: 'Groceries', owner: '2' } },
        { type: 'edit', ids: ['1:3'], changes: { owner: 'M' } },
      ],
      start(files),
    )
    expect(show(history)).toEqual([
      ['ready', null, 'Market', 'Groceries', '2', ''],
      ['ready', null, 'Market', 'Groceries', 'M', ''],
    ])
  })

  it.each([
    [{ name: ' New ' }, 'New', 2],
    [{ category: ' New ' }, 'New', 3],
  ])('saves a change of %o alone', (changes, value, column) => {
    expect(showEdited({}, changes)?.[column]).toBe(value)
  })

  it('replaces the rules and the settings, and keeps the answers', () => {
    const answered = run([{ type: 'edit', ids: ['1:2'], changes: { note: 'mine' } }], start([ingFile([{}])]))
    const { session } = run(
      [
        { type: 'loadRules', rules: [{ ...RULE, name: 'Other' }] },
        { type: 'loadSettings', settings: { ...SETTINGS, excludedTexts: [] } },
      ],
      answered,
    )
    expect(session.rules).toHaveLength(1)
    expect(session.settings?.excludedTexts).toEqual([])
    expect(listSessionRows(session)[0]?.answers).toMatchObject({ name: 'Other', note: 'mine' })
  })

  it('opens a session without mixing it with the current one', () => {
    const other = start([satispayFile([{}])]).session
    expect(
      run(
        [
          { type: 'edit', ids: ['1:2'], changes: { note: 'mine' } },
          { type: 'open', session: other },
        ],
        start([ingFile([{}])]),
      ).session,
    ).toBe(other)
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
    expect(run([{ type: 'edit', ids: ['constructor'], changes: { category: 'Bar' } }], history)).toBe(history)
    expect(run([{ type: 'edit', ids: [], changes: { category: 'Bar' } }], history)).toBe(history)
  })

  it('clears everything, also the steps to undo', () => {
    expect(run([{ type: 'clear' }], start([ingFile([{}])]))).toEqual({ session: { files: [], settings: null, rules: [], edits: {} }, past: [] })
  })
})
