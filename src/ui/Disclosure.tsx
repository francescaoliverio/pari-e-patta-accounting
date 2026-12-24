import { useState, type ReactNode } from 'react'

/** Content that can be opened and closed. It is on the page only while it is open, because thousands of hidden fields make the browser slow. */
export function Disclosure({ summary, isOpenAtFirst = false, children }: { summary: string; isOpenAtFirst?: boolean; children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(isOpenAtFirst)
  return (
    <details open={isOpen} onToggle={(event) => setIsOpen(event.currentTarget.open)}>
      <summary>{summary}</summary>
      {isOpen && children}
    </details>
  )
}
