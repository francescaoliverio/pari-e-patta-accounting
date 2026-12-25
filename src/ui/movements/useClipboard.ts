import { useEffect, useEffectEvent } from 'react'
import { readPasted } from '../../core/pasted.ts'
import type { Row } from '../../core/row.ts'
import { showCount } from '../labels.ts'
import { useLetters } from '../letters.ts'
import { isTextField } from '../text-field.ts'
import type { MovementActions } from './useMovementActions.ts'

type Props = { picked: readonly Row[]; categories: readonly string[]; actions: MovementActions }

/** Copies the value of the menu that has the focus, and pastes a category or a "For" in the selected movements. Text fields and dialogs keep the copy and paste of the browser. */
export function useClipboard({ picked, categories, actions }: Props): void {
  const letters = useLetters()
  const handleCopy = useEffectEvent((event: ClipboardEvent) => {
    const field = document.activeElement
    if (!(field instanceof HTMLSelectElement) || field.value === '') return
    const text = field.selectedOptions[0]?.text ?? ''
    event.clipboardData?.setData('text/plain', text)
    event.preventDefault()
    actions.announce(`Copied: ${text}. Select some movements, then paste.`)
  })

  const handlePaste = useEffectEvent((event: ClipboardEvent) => {
    if (isTextField(document.activeElement) || document.querySelector('dialog[open]')) return
    const text = event.clipboardData?.getData('text/plain').trim() ?? ''
    if (text === '') return
    event.preventDefault()
    const changes = readPasted(text, categories, letters)
    const ids = picked.filter(({ isLocked }) => !isLocked).map(({ id }) => id)
    if (!changes) actions.announce('What you pasted is not a category or a “For”.')
    else if (picked.length === 0) actions.announce('Select some movements first, then paste.')
    else if (ids.length === 0) actions.announce('The selected movements are locked.')
    else actions.change({ type: 'edit', ids, changes }, `${changes.category ?? text} pasted in ${showCount(ids.length, 'movement')}.${describeLocked(picked)}`)
  })

  useEffect(() => {
    /** Passes on the event, because the handlers always change. */
    const onCopy = (event: ClipboardEvent) => handleCopy(event)
    /** Passes on the event. */
    const onPaste = (event: ClipboardEvent) => handlePaste(event)
    document.addEventListener('copy', onCopy)
    document.addEventListener('paste', onPaste)
    return () => {
      document.removeEventListener('copy', onCopy)
      document.removeEventListener('paste', onPaste)
    }
  }, [])
}

/** Says how many movements a change did not touch, because they are locked. */
export function describeLocked(rows: readonly Row[]): string {
  const count = rows.filter(({ isLocked }) => isLocked).length
  return count > 0 ? ` ${count} locked left as ${count === 1 ? 'it was' : 'they were'}.` : ''
}
