import { Icon, type IconName } from './icons/Icon.tsx'
import styles from './Tag.module.css'

const ICONS = { review: 'review', ready: 'check', done: 'locked', excluded: 'exclude', warning: 'warning', match: 'check' } as const satisfies Record<string, IconName>

/** State with its color, its icon and its word. */
export function Tag({ kind, children }: { kind: keyof typeof ICONS; children: string }) {
  return (
    <span className={`${styles.tag} ${styles[kind]}`}>
      <Icon name={ICONS[kind]} size={16} />
      {children}
    </span>
  )
}
