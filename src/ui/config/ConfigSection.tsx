import { useId, useState, type ReactNode } from 'react'
import { NotDownloaded } from '../controls/Dot.tsx'
import { Icon } from '../controls/icons/Icon.tsx'
import styles from './ConfigScreen.module.css'

type Props = {
  title: string
  hint: string
  /** How many things there are, to know it also when it is closed. */
  count?: string
  /** Different from the last file loaded or downloaded. */
  isChanged: boolean
  /** Whether it is open the first time. Then the user opens and closes it. */
  isOpen?: boolean
  /** Why the last change was refused. It is there also when the section is closed. */
  problem?: string | null
  children: ReactNode
}

/** Part of the settings, that opens and closes from its heading. */
export function ConfigSection({ title, hint, count, isChanged, isOpen = false, problem = null, children }: Props) {
  const id = useId()
  const [isFirstOpen] = useState(isOpen)
  return (
    <section className={styles.section} aria-labelledby={id}>
      <details open={isFirstOpen}>
        <summary className={styles.heading}>
          <Icon name="caret" size={16} />
          <h2 id={id} className={styles.title}>
            {title}
          </h2>
          <span className={styles.facts}>
            {isChanged && <NotDownloaded />}
            {count && <span className={styles.count}>{count}</span>}
          </span>
          <span className={styles.hint}>{hint}</span>
        </summary>
        <div className={styles.content}>{children}</div>
      </details>
      {problem !== null && (
        <p className={styles.problem}>
          <Icon name="warning" />
          Not saved. {problem}
        </p>
      )}
    </section>
  )
}
