import type { Person, Source } from './movement.ts'
import { OWNERS, type Owner } from './owner.ts'
import { isInPeriod, type Period } from './period.ts'
import type { Row, RowState } from './row.ts'
import { normalizeText } from './text.ts'

/** In the order in which they are shown. The first one found in a group is the state of the group. */
export const ROW_STATES: readonly RowState[] = ['review', 'ready', 'done', 'excluded']

export const GROUP_KEYS = ['name', 'state', 'category', 'holder', 'owner', 'none'] as const
export const SORT_KEYS = ['date', 'name', 'amount', 'owner'] as const

/** Which movements to show, and how. */
export type View = {
  state: RowState | 'unlocked' | 'all'
  holder: Person | 'all'
  owner: Owner | 'all'
  source: Source | 'all'
  search: string
  groupBy: (typeof GROUP_KEYS)[number]
  sortBy: (typeof SORT_KEYS)[number]
}

/** Part of the view that chooses the movements. */
export type Filters = Pick<View, 'state' | 'holder' | 'owner' | 'source'>

export const NO_FILTERS: Filters = { state: 'all', holder: 'all', owner: 'all', source: 'all' }

export const FIRST_VIEW: View = { ...NO_FILTERS, search: '', groupBy: 'name', sortBy: 'date' }

/** Movements that are together on the page. */
export type Group = {
  /** Id of the first movement: it stays the same when the group changes name. */
  id: string
  /** What the movements have in common. `null` when they do not have it, or when nothing is asked. */
  value: string | null
  /** When grouping by category or by "For", the excluded movements are on their own. */
  isExcluded: boolean
  rows: readonly Row[]
}

/** Movements as they were when the view was chosen, by id. */
export type Places = ReadonlyMap<string, Row>

const NAME_ORDER = new Intl.Collator('it')

/**
 * Counts the filters that are chosen. The two days are one filter, and the search is not one.
 * @param filters - Chosen filters.
 * @param period - Chosen days.
 */
export function countFilters(filters: Filters, period: Period): number {
  const { state, holder, owner, source } = filters
  const hasDays = period.from !== null || period.to !== null
  return [state, holder, owner, source].filter((choice) => choice !== 'all').length + (hasDays ? 1 : 0)
}

/**
 * Remembers where the movements are, so that they do not move when they change.
 * @param rows - Movements when the view is chosen.
 */
export function rememberPlaces(rows: readonly Row[]): Places {
  return new Map(rows.map((row) => [row.id, row]))
}

/**
 * Chooses, sorts and groups the movements. Each one is placed by how it was when the view was chosen: a movement that has just changed stays where it is. Only the groups by name follow the changes, because their heading is the name itself.
 * @param rows - All the movements, as they are now.
 * @param view - What to show and how.
 * @param period - Days to show.
 * @param places - Movements when the view was chosen.
 */
export function arrangeRows(rows: readonly Row[], view: View, period: Period, places: Places): Group[] {
  const { groupBy, sortBy } = view
  const shown = rows
    // A new part takes the place of the movement it comes from
    .map((row) => ({ row, place: places.get(row.id) ?? places.get(row.movementId) ?? row }))
    .filter(({ place }) => isInPeriod(place.movement.date, period) && hasText(place, view.search) && isChosen(place, view))
    .toSorted((first, second) => compareRows(first.place, second.place, sortBy))
  const groups = new Map<string, Group & { rows: Row[] }>()
  for (const { row, place } of shown) {
    const heading = findHeading(groupBy === 'name' ? row : place, groupBy)
    const key = JSON.stringify(heading)
    const group = groups.get(key)
    if (group) group.rows.push(row)
    else groups.set(key, { ...heading, id: row.id, rows: [row] })
  }
  return groupBy === 'name' ? [...groups.values()] : [...groups.values()].toSorted((first, second) => compareGroups(first, second, groupBy))
}

/**
 * Tells whether a movement passes the filters. An excluded one is for nobody.
 * @param row - Movement to check.
 * @param filters - What the user wants to see.
 */
export function isChosen(row: Row, filters: Filters): boolean {
  const { state, holder, owner, source } = filters
  const hasState = state === 'all' || (state === 'unlocked' ? !row.isLocked : row.state === state)
  const hasOwner = owner === 'all' || (row.state !== 'excluded' && row.answers.owner === owner)
  return hasState && hasOwner && (holder === 'all' || row.file.holder === holder) && (source === 'all' || row.file.source === source)
}

/**
 * Looks for a text in what is shown of a movement: its name, its texts in the file and the note.
 * @param row - Movement to check.
 * @param search - Text written by the user. An empty one is in every movement.
 */
function hasText(row: Row, search: string): boolean {
  const { movement, answers } = row
  return [answers.name, movement.name, movement.note, movement.description, answers.note].some((text) => normalizeText(text).includes(normalizeText(search)))
}

/**
 * Says which group a movement is in.
 * @param row - Movement to place.
 * @param groupBy - Chosen grouping.
 */
function findHeading(row: Row, groupBy: View['groupBy']): Pick<Group, 'value' | 'isExcluded'> {
  if (groupBy === 'none') return { value: null, isExcluded: false }
  if (groupBy === 'name') return { value: row.answers.name || null, isExcluded: false }
  if (groupBy === 'state') return { value: row.state, isExcluded: false }
  if (groupBy === 'holder') return { value: row.file.holder, isExcluded: false }
  if (row.state === 'excluded') return { value: null, isExcluded: true }
  return { value: (groupBy === 'owner' ? row.answers.owner : row.answers.category) || null, isExcluded: false }
}

/**
 * Puts the groups in order: first the ones without a value, that need an answer, and at the end the excluded ones.
 * @param first - Any group.
 * @param second - Any group.
 * @param groupBy - Chosen grouping.
 */
function compareGroups(first: Group, second: Group, groupBy: View['groupBy']): number {
  /** Gives the position of a group whose values have an order of their own. */
  const rank = ({ value, isExcluded }: Group) => {
    if (isExcluded) return Infinity
    if (value === null) return -1
    return groupBy === 'state' ? ROW_STATES.findIndex((state) => state === value) : OWNERS.findIndex((owner) => owner === value)
  }
  const [firstRank, secondRank] = [rank(first), rank(second)]
  return firstRank === secondRank ? NAME_ORDER.compare(first.value ?? '', second.value ?? '') : firstRank - secondRank
}

/**
 * Compares two movements by one of their values. With the same value they stay in the order of the files.
 * @param first - Any movement.
 * @param second - Any movement.
 * @param sortBy - Value to compare.
 */
function compareRows(first: Row, second: Row, sortBy: View['sortBy']): number {
  if (sortBy === 'date') return Temporal.PlainDate.compare(first.movement.date, second.movement.date)
  if (sortBy === 'name') return NAME_ORDER.compare(first.answers.name, second.answers.name)
  if (sortBy === 'amount') return first.amount - second.amount
  return rankOwner(first.answers.owner) - rankOwner(second.answers.owner)
}

/**
 * Gives the position of a value of "For". A missing one comes first.
 * @param owner - Value, or `null`.
 */
function rankOwner(owner: Owner | null): number {
  return owner === null ? -1 : OWNERS.indexOf(owner)
}

/**
 * Lists the movements between two of them, both included, in the order of the page.
 * @param ids - All the movements on the page.
 * @param from - Last movement that was selected. If it is no longer on the page only the other one is given.
 * @param to - Movement selected now.
 */
export function listRange(ids: readonly string[], from: string | null, to: string): string[] {
  const start = from === null ? -1 : ids.indexOf(from)
  const end = ids.indexOf(to)
  if (start === -1 || end === -1) return [to]
  return ids.slice(Math.min(start, end), Math.max(start, end) + 1)
}
