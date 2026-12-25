import { useMemo, useState } from 'react'
import { listRange } from '../../core/view.ts'

/** What is selected, and how to change it. */
export type Selection = {
  /** Only movements that are on the page, also the ones of a closed group. */
  selected: ReadonlySet<string>
  select: (ids: readonly string[], isOn: boolean) => void
  /** Selects everything between the last movement that was touched and this one. */
  selectRange: (id: string, isOn: boolean) => void
  clear: () => void
}

/** Keeps the selected movements. One that is no longer on the page is no longer selected, also if it comes back. */
export function useSelection(ids: readonly string[]): Selection {
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set())
  const [last, setLast] = useState<string | null>(null)
  const shown = useMemo(() => new Set(ids), [ids])
  if (!chosen.isSubsetOf(shown)) setChosen(chosen.intersection(shown))

  /** Adds or removes some movements. */
  const select = (changed: readonly string[], isOn: boolean) => {
    setChosen((current) => (isOn ? current.union(new Set(changed)) : current.difference(new Set(changed))))
    setLast(changed.at(-1) ?? null)
  }

  /** Selects from the last one to this one. */
  const selectRange = (id: string, isOn: boolean) => {
    select(listRange(ids, last, id), isOn)
    setLast(id)
    // Shift and click also selects the text in between
    getSelection()?.removeAllRanges()
  }

  /** Forgets the selection. */
  const clear = () => {
    setChosen(new Set())
    setLast(null)
  }

  return { selected: chosen, select, selectRange, clear }
}
