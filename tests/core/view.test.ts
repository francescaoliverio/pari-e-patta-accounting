import { describe, expect, it } from 'vitest'
import { listSessionRows } from '../../src/core/session-rows.ts'
import type { SessionAction, SessionHistory } from '../../src/core/session.ts'
import { WHOLE_PERIOD } from '../../src/core/period.ts'
import { arrangeRows, countFilters, FIRST_VIEW, listRange, NO_FILTERS, rememberPlaces, type View } from '../../src/core/view.ts'
import { ingFile, satispayFile } from '../support/files.ts'
import { nameRule, run, startWith } from '../support/session.ts'

/** Reads a day. */
const day = (text: string) => Temporal.PlainDate.from(text)

const START = startWith(
  [
    ingFile([
      { name: 'Emporium 1', date: day('2026-12-03'), amount: -300 },
      { name: 'Bar Sunny', date: day('2026-12-01'), amount: -100 },
      { name: 'Emporium 2', date: day('2026-12-02'), amount: -500 },
    ]),
    satispayFile([{ name: 'Alice Black', date: day('2026-12-04'), amount: 900, note: 'Pizza  on Friday' }], { holder: 'B' }),
  ],
  [nameRule('Emporium', 'emporium', { category: 'Groceries', owner: 'both' }), nameRule('Bar Sunny', 'bar', { exclude: true })],
)

/** Shows the groups with their movements, in one text for each. The places are the ones before the actions. */
function show(view: Partial<View> = {}, history: SessionHistory = START, actions: SessionAction[] = [], period = WHOLE_PERIOD): string[] {
  const places = rememberPlaces(listSessionRows(history.session))
  const rows = listSessionRows(run(history, ...actions).session)
  return arrangeRows(rows, { ...FIRST_VIEW, ...view }, period, places).map(({ value, isExcluded, rows: group }) => `${isExcluded ? 'excluded' : value}: ${group.map(({ id }) => id).join(' ')}`)
}

describe('movements on the page', () => {
  it('are in groups by name, in the order of the sorting', () => {
    expect(show()).toEqual(['Bar Sunny: 1:3', 'Emporium: 1:4 1:2', 'Alice Black: 2:2'])
    expect(show({ sortBy: 'name' })).toEqual(['Alice Black: 2:2', 'Bar Sunny: 1:3', 'Emporium: 1:2 1:4'])
    expect(show({ sortBy: 'amount' })).toEqual(['Emporium: 1:4 1:2', 'Bar Sunny: 1:3', 'Alice Black: 2:2'])
    expect(show({ sortBy: 'owner', groupBy: 'none' })).toEqual(['null: 1:3 2:2 1:2 1:4'])
  })

  it('can be grouped by the other values, first what needs an answer and last what is excluded', () => {
    expect(show({ groupBy: 'state' })).toEqual(['review: 2:2', 'ready: 1:4 1:2', 'excluded: 1:3'])
    expect(show({ groupBy: 'category' })).toEqual(['null: 2:2', 'Groceries: 1:4 1:2', 'excluded: 1:3'])
    expect(show({ groupBy: 'owner' })).toEqual(['null: 2:2', 'both: 1:4 1:2', 'excluded: 1:3'])
    expect(show({ groupBy: 'holder' })).toEqual(['A: 1:3 1:4 1:2', 'B: 2:2'])
  })

  it.each<[Partial<View>, string]>([
    [{ state: 'ready' }, '1:4 1:2'],
    [{ state: 'excluded' }, '1:3'],
    [{ holder: 'B' }, '2:2'],
    [{ source: 'ing' }, '1:3 1:4 1:2'],
    [{ owner: 'both' }, '1:4 1:2'],
    [{ owner: 'A' }, ''],
    [{ search: ' EMP' }, '1:4 1:2'],
    [{ search: 'pizza on' }, '2:2'],
    [{ search: 'emporium 2' }, '1:4'],
    [{ search: 'nothing' }, ''],
  ])('can be chosen with %o', (view, ids) => {
    expect(show({ groupBy: 'none', ...view })).toEqual(ids === '' ? [] : [`null: ${ids}`])
  })

  it('are only the ones of the period, first and last day included', () => {
    expect(show({ groupBy: 'none' }, START, [], { from: day('2026-12-02'), to: day('2026-12-03') })).toEqual(['null: 1:4 1:2'])
  })

  it('stay where they are when they change, until the view changes', () => {
    const lock: SessionAction = { type: 'lock', ids: ['1:4'] }
    expect(show({ state: 'unlocked' }, START, [lock])).toEqual(show({ state: 'unlocked' }))
    expect(show({ state: 'unlocked' }, run(START, lock))).toEqual(['Bar Sunny: 1:3', 'Emporium: 1:2', 'Alice Black: 2:2'])
    const edit: SessionAction = { type: 'edit', ids: ['1:4'], changes: { category: 'Other', owner: 'A', name: 'Other' } }
    expect(show({ groupBy: 'category', sortBy: 'owner' }, START, [edit])).toEqual(show({ groupBy: 'category', sortBy: 'owner' }))
    expect(show({ search: 'emporium', groupBy: 'none' }, START, [edit])).toEqual(['null: 1:4 1:2'])
  })

  it('follow a new name at once when they are grouped by name', () => {
    expect(show({}, START, [{ type: 'renameGroup', from: 'Emporium', to: 'Bar Sunny' }])).toEqual(['Bar Sunny: 1:3 1:4 1:2', 'Alice Black: 2:2'])
  })

  it('keep a new part next to the movement it comes from', () => {
    const split: SessionAction = { type: 'split', movementId: '1:4', others: [-200] }
    expect(show({ sortBy: 'amount', groupBy: 'none', state: 'ready' }, START, [split])).toEqual(['null: 1:4 1:4/2 1:2'])
  })
})

describe('listRange', () => {
  it('goes in both directions, and gives one movement when there is no start', () => {
    const ids = ['a', 'b', 'c', 'd']
    expect(listRange(ids, 'b', 'd')).toEqual(['b', 'c', 'd'])
    expect(listRange(ids, 'c', 'a')).toEqual(['a', 'b', 'c'])
    expect(listRange(ids, null, 'c')).toEqual(['c'])
    expect(listRange(ids, 'gone', 'c')).toEqual(['c'])
  })
})

it('shows an excluded movement for nobody, also if it has an answer', () => {
  const [first] = listSessionRows(START.session).filter(({ state }) => state !== 'excluded')
  const id = first?.id ?? ''
  const after = run(START, { type: 'edit', ids: [id], changes: { owner: 'A' } })
  expect(show({ owner: 'A' }, after).join(' ')).toContain(id)
  expect(show({ owner: 'A' }, run(after, { type: 'edit', ids: [id], changes: { exclusion: 'exclude' } })).join(' ')).not.toContain(id)
})

it('finds a movement by the note of the user', () => {
  const [first] = listSessionRows(START.session)
  const id = first?.id ?? ''
  expect(show({ search: 'birthday' }, run(START, { type: 'edit', ids: [id], changes: { note: 'Birthday' } })).join(' ')).toContain(id)
})

it('counts the chosen filters, whatever the search, the groups and the order', () => {
  const other: View = { ...FIRST_VIEW, search: 'bar', groupBy: 'state', sortBy: 'amount' }
  expect(countFilters(other, WHOLE_PERIOD)).toBe(0)
  const chosen: Partial<View>[] = [{ state: 'review' }, { holder: 'A' }, { owner: 'both' }, { source: 'ing' }]
  for (const changes of chosen) {
    const view: View = { ...other, ...changes }
    expect(countFilters(view, WHOLE_PERIOD)).toBe(1)
    expect({ ...view, ...NO_FILTERS }).toEqual(other)
  }
  // The two days are one filter, the period
  const days = [
    { from: day('2026-12-02'), to: null },
    { from: null, to: day('2026-12-02') },
    { from: day('2026-12-02'), to: day('2026-12-03') },
  ]
  for (const period of days) expect(countFilters(FIRST_VIEW, period)).toBe(1)
  expect(countFilters({ ...FIRST_VIEW, state: 'review', source: 'ing' }, days[0] ?? WHOLE_PERIOD)).toBe(3)
})
