import type { ReactNode, Ref } from 'react'
import { Icon } from '../controls/icons/Icon.tsx'
import styles from './DataCard.module.css'

type Props = {
  /** To move the focus here when what had it goes away. */
  ref?: Ref<HTMLElement>
  title: string
  status: string
  /** Something needs attention: shown with an icon. */
  isWarning?: boolean
  /** What to know about it, one line each. */
  notes?: readonly string[]
  /** Icon buttons. */
  actions: ReactNode
  children?: ReactNode
}

/** Card for the settings, the rules or the session: how they are and what can be done. */
export function DataCard({ ref, title, status, isWarning = false, notes = [], actions, children }: Props) {
  return (
    <section ref={ref} tabIndex={-1} className={styles.card} aria-label={title}>
      <div className={styles.main}>
        <div className={styles.words}>
          <h2 className={styles.title}>{title}</h2>
          <p>{status}</p>
        </div>
        {isWarning && <Icon name="warning" size={22} />}
        {actions}
      </div>
      {notes.length > 0 && (
        <div className={styles.notes}>
          {[...new Set(notes)].map((note) => (
            <p key={note}>{note}</p>
          ))}
        </div>
      )}
      {children}
    </section>
  )
}

/** Row of buttons at the end of a dialog. */
export function Choices({ children }: { children: ReactNode }) {
  return <div className={styles.choices}>{children}</div>
}
