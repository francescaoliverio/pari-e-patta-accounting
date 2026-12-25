import { useState } from 'react'
import type { SourceFile } from '../../core/movement.ts'
import type { Row } from '../../core/row.ts'
import { FIRST_VIEW, rememberPlaces, type Places, type View } from '../../core/view.ts'

type Chosen = { view: View; places: Places; files: readonly SourceFile[] }

/** Keeps the view, and where the movements were when it was chosen: they do not move until it is chosen again, or until the files change. */
export function useView(rows: readonly Row[], files: readonly SourceFile[]): { view: View; places: Places; chooseView: (changes: Partial<View>) => void } {
  const [chosen, setChosen] = useState<Chosen>(() => ({ view: FIRST_VIEW, places: rememberPlaces(rows), files }))
  let current = chosen
  if (chosen.files !== files) {
    current = { ...chosen, places: rememberPlaces(rows), files }
    setChosen(current)
  }
  /** Changes the view, and with it the places. */
  const chooseView = (changes: Partial<View>) => setChosen({ view: { ...current.view, ...changes }, places: rememberPlaces(rows), files })
  return { view: current.view, places: current.places, chooseView }
}
