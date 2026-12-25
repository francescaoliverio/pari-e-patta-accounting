import { useEffect, useRef, type RefObject } from 'react'
import type { Group } from '../../core/view.ts'

/** Where the focus was: the element, and the movement or the group it was about. */
type LastFocus = { element: Element; rowId: string | null; isInDialog: boolean }

/** Writes the id of the element of a movement. */
export const rowElementId = (rowId: string): string => `row-${rowId}`

/** Writes the id of the element of a group, that is named after its first movement. */
export const groupElementId = (rowId: string): string => `group-${rowId}`

/** Finds a place for the focus when the element that had it leaves the page, for example because two groups join: the same movement, or its group, or the screen. */
export function useFocusRescue(screen: RefObject<HTMLElement | null>, groups: readonly Group[], selected: ReadonlySet<string>, namedRowId: string | undefined): void {
  const last = useRef<LastFocus | null>(null)
  const lastSelected = useRef<string | null>(null)
  const lastNamed = useRef<string | null>(null)

  useEffect(() => {
    /** Remembers what has the focus. */
    const handleFocus = ({ target }: FocusEvent) => {
      if (!(target instanceof Element) || !screen.current?.contains(target)) return
      const owner = target.closest('tr[id], section[id]')
      last.current = { element: target, rowId: owner ? owner.id.slice(owner.id.indexOf('-') + 1) : null, isInDialog: target.closest('dialog') !== null }
    }
    document.addEventListener('focusin', handleFocus)
    return () => document.removeEventListener('focusin', handleFocus)
  }, [screen])

  useEffect(() => {
    // After the browser has finished moving the focus by itself
    const timer = setTimeout(() => {
      const lost = last.current
      if (!lost || lost.element.isConnected || document.activeElement !== document.body) return
      const next = findPlace(lost.rowId ?? (lost.isInDialog ? lastNamed.current : lastSelected.current), groups) ?? screen.current
      next?.focus()
    })
    return () => clearTimeout(timer)
  })

  useEffect(() => {
    // The bar of the selection goes away with it: the work goes on from the first movement that was selected
    const [first] = selected
    if (first !== undefined) lastSelected.current = first
  }, [selected])

  useEffect(() => {
    if (namedRowId !== undefined) lastNamed.current = namedRowId
  }, [namedRowId])
}

/** Finds what to focus for a movement: its last button, or the box of its group. */
function findPlace(rowId: string | null, groups: readonly Group[]): HTMLElement | null {
  if (rowId === null) return null
  // A part that was joined is now in the row of the whole movement
  const [movementId = rowId] = rowId.split('/')
  const row = document.getElementById(rowElementId(rowId)) ?? document.getElementById(rowElementId(movementId))
  const button = [...(row?.querySelectorAll('button') ?? [])].at(-1)
  if (button) return button
  const group = groups.find(({ rows }) => rows.some(({ id }) => id === rowId || id === movementId))
  return group ? (document.getElementById(groupElementId(group.id))?.querySelector('input') ?? null) : null
}
