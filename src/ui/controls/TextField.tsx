import { useState, type ComponentPropsWithRef } from 'react'

type Props = Omit<ComponentPropsWithRef<'input'>, 'value' | 'onChange' | 'onBlur' | 'type'> & {
  value: string
  /** Receives the text when the user presses Enter or leaves the field, only if it is different. */
  onCommit: (text: string) => void
  /** Receives each letter, and `null` when nothing is being written any more. */
  onDraft?: (text: string | null) => void
}

/** Text field that saves on Enter or when it loses the focus, not at each letter. Esc goes back to the saved text. */
export function TextField({ value, onCommit, onDraft, onKeyDown, ...props }: Props) {
  const [draft, setDraft] = useState<string | null>(null)

  /** Keeps what is being written. */
  const write = (text: string | null) => {
    setDraft(text)
    onDraft?.(text)
  }

  /** Saves the text. If it is refused, the field shows the old one again. */
  const commit = () => {
    if (draft === null) return
    write(null)
    if (draft !== value) onCommit(draft)
  }

  return (
    <input
      {...props}
      type="text"
      value={draft ?? value}
      onChange={(event) => write(event.currentTarget.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        onKeyDown?.(event)
        if (event.key === 'Enter') commit()
        if (event.key === 'Escape') write(null)
      }}
    />
  )
}
