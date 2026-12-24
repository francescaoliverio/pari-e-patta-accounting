import styles from './Header.module.css'
import { Icon } from './icons/Icon.tsx'
import { useDarkTheme } from './theme.ts'

/** Name of the app and theme switch. */
export function Header() {
  const [isDark, setDark] = useDarkTheme()
  return (
    <header className={styles.header}>
      <h1 className={styles.title} lang="it">
        Pari e patta
      </h1>
      <label className={styles.theme}>
        <Icon name={isDark ? 'moon' : 'sun'} />
        <input type="checkbox" role="switch" aria-label="Dark theme" checked={isDark} aria-checked={isDark} onChange={(event) => setDark(event.currentTarget.checked)} />
      </label>
    </header>
  )
}
