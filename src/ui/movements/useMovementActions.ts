import { useLayoutEffect, useMemo, useRef, useState, type Dispatch } from 'react'
import { findEntry, type SavedState } from '../../core/names.ts'
import type { Row } from '../../core/row.ts'
import { resolveName } from '../../core/session-names.ts'
import type { Session, SessionAction } from '../../core/session.ts'
import { normalizeText } from '../../core/text.ts'
import type { Group, View } from '../../core/view.ts'
import type { Selection } from './useSelection.ts'

/** What the controls of the movements can do. It is always the same object, so a change of one row does not draw all the others again. */
export type MovementActions = {
  /** Applies a change, and says it. */
  change: (action: SessionAction, message: string) => void
  announce: (message: string) => void
  /** Gives a new name to a whole group, and keeps it open if it was. */
  rename: (from: string, typed: string) => void
  /** Saves a name for the next times, or forgets it when it is already saved as it is. */
  toggleSaved: (name: string, saved: SavedState) => void
  /** Gives a new name to one movement. */
  nameRow: (row: Row, typed: string) => void
  /** Opens the dialog of a name, from one of its movements. */
  openName: (rowId: string, name: string) => void
  select: Selection['select']
  selectRange: Selection['selectRange']
}

/** Name in the dialog, the one it had before the last renaming, and the movement it was opened from. */
export type NamedRow = { rowId: string; name: string; previous: string | null }

/** Which groups are open, by what they are made by and their value. */
type OpenGroups = Readonly<Record<string, boolean>>

type Props = { session: Session; selection: Selection; dispatch: Dispatch<SessionAction>; announce: (message: string) => void }

/** Prepares the actions, and keeps which groups are open and which name is in the dialog. */
export function useMovementActions({ session, selection, dispatch, announce }: Props) {
  const [open, setOpen] = useState<OpenGroups>({})
  const [named, setNamed] = useState<NamedRow | null>(null)
  const latest = useRef({ session, selection })
  useLayoutEffect(() => {
    latest.current = { session, selection }
  })

  const actions = useMemo<MovementActions>(() => {
    /** Applies a change, and says it. */
    const change = (action: SessionAction, message: string) => {
      dispatch(action)
      announce(message)
    }
    /** Renames a group. An empty name is refused by going back to the old one. */
    const rename = (from: string, typed: string) => {
      const { name, isUsed } = resolveName(latest.current.session, typed)
      if (name === '') announce('A name cannot be empty.')
      if (name === '' || (typed.trim() === from && isUsed)) return
      const isJoin = isUsed && normalizeText(name) !== normalizeText(from)
      const [oldKey, newKey] = [openKey('name', from), openKey('name', name)]
      setOpen((current) => ({ ...current, [newKey]: Boolean(current[oldKey] || current[newKey]) }))
      setNamed((current) => current && { ...current, name, previous: from })
      change({ type: 'renameGroup', from, to: typed }, isJoin ? describeJoin(latest.current.session, from, name) : `${from || 'The group'} is now ${typed.trim()}.`)
    }
    /** Names a movement. An empty name is refused by going back to the old one. */
    const nameRow = ({ id, answers }: Row, typed: string) => {
      const { name } = resolveName(latest.current.session, typed)
      if (name === '') announce('A name cannot be empty.')
      else if (name !== answers.name) change({ type: 'nameRows', ids: [id], name: typed, text: null }, 'Name changed.')
    }
    /** Saves or forgets a name. */
    const toggleSaved = (name: string, saved: SavedState) => {
      if (saved === 'same') change({ type: 'forgetName', name }, `${name} is no longer saved.`)
      else change({ type: 'saveNames', names: [name] }, `${name} is saved for the next times.`)
    }
    /** Selects some movements, or leaves them. */
    const select: Selection['select'] = (ids, isOn) => latest.current.selection.select(ids, isOn)
    /** Selects all the movements up to one. */
    const selectRange: Selection['selectRange'] = (id, isOn) => latest.current.selection.selectRange(id, isOn)
    /** Opens the dialog. */
    const openName = (rowId: string, name: string) => setNamed({ rowId, name, previous: null })
    return { change, announce, rename, nameRow, toggleSaved, openName, select, selectRange }
  }, [dispatch, announce])

  /** Tells whether a group is open. The ones by name are many, so at first they are closed. */
  const isOpen = (group: Group, groupBy: View['groupBy']) => open[openKey(groupBy, group.value)] ?? groupBy !== 'name'

  /** Opens or closes some groups. */
  const setGroups = (groups: readonly Group[], groupBy: View['groupBy'], isNowOpen: boolean) => {
    setOpen((current) => ({ ...current, ...Object.fromEntries(groups.map(({ value }) => [openKey(groupBy, value), isNowOpen])) }))
  }

  /** Closes the dialog. */
  const closeName = () => setNamed(null)

  return { actions, isOpen, setGroups, named, closeName }
}

/** Says that two names are one, and if the default of the one that stays excludes the movements of the other. */
function describeJoin({ names }: Session, from: string, name: string): string {
  const isExcluding = findEntry(names, name)?.exclude && !findEntry(names, from)?.exclude
  return `${from} joined to ${name}.${isExcluding ? ' Its movements are now excluded.' : ''}`
}

/** Makes the key of a group. A name with other capitals is the same group. */
function openKey(groupBy: View['groupBy'], value: string | null): string {
  return `${groupBy} ${normalizeText(value ?? '')}`
}
