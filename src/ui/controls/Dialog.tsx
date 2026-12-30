import { useId, useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import type { Message } from '../labels.ts'
import styles from './Dialog.module.css'
import { IconButton } from './IconButton.tsx'

type Props = {
  title: string
  /** Last thing that was said. With the dialog open, what is outside it is not read. */
  message?: Message
  /** There is nothing to press inside, so the text itself must be reachable to scroll it with the keyboard. */
  isText?: boolean
  onClose: () => void
  children: ReactNode
}

/** Modal window. The browser keeps the focus inside, closes it with Esc or with a click outside, and gives the focus back. It is open as long as it is on the page. */
export function Dialog({ title, message, isText = false, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useLayoutEffect(() => {
    const element = dialog.current
    element?.showModal()
    // Closing before it leaves the page gives the focus back to the button that opened it. A plain effect would be too late
    return () => element?.close()
  }, [])

  /** Tells the page, unless the dialog has already been opened again: React does it in development, to find mistakes. */
  const handleClose = () => {
    if (!dialog.current?.open) onClose()
  }

  /** Closes with Esc without waiting for the browser, that in some cases only shows where the focus is. A menu is left to the browser, because there Esc can close only the menu. */
  const handleKey = (event: KeyboardEvent<HTMLDialogElement>) => {
    // In an open menu, the focus is on one of its options
    const isInMenu = event.target instanceof Element && event.target.closest('select') !== null
    if (event.key !== 'Escape' || event.nativeEvent.isComposing || isInMenu) return
    event.preventDefault()
    // The field has just dropped what was being written. If the page does not know it before the closing, the field saves it when it loses the focus
    flushSync(() => {})
    dialog.current?.close()
  }

  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby={titleId} closedby="any" onKeyDown={handleKey} onClose={handleClose}>
      <div className={styles.heading}>
        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>
        <IconButton icon="close" iconSize="l" label="Close" onClick={() => dialog.current?.close()} />
      </div>
      <div className={styles.body} tabIndex={isText ? 0 : undefined} role={isText ? 'group' : undefined} aria-labelledby={isText ? titleId : undefined}>
        {children}
      </div>
      {message && (
        <output className="visually-hidden">
          <span key={message.number}>{message.text}</span>
        </output>
      )}
    </dialog>
  )
}
