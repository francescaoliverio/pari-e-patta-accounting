import { useState, type ReactNode } from 'react'

/** Content that can be opened and closed. It is added to the page only the first time it is opened, because thousands of hidden fields make the browser slow. Then it stays, to keep what the user typed. */
export function Disclosure({ summary, isOpenAtFirst = false, children }: { summary: string; isOpenAtFirst?: boolean; children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(isOpenAtFirst)
  const [wasOpened, setWasOpened] = useState(isOpenAtFirst)
  return (
    <details
      open={isOpen}
      onToggle={(event) => {
        setIsOpen(event.currentTarget.open)
        if (event.currentTarget.open) setWasOpened(true)
      }}
    >
      <summary>{summary}</summary>
      {wasOpened && children}
    </details>
  )
}
