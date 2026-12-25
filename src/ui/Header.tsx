import { IconButton } from './controls/IconButton.tsx'
import { Icon } from './controls/icons/Icon.tsx'
import styles from './Header.module.css'
import { useDarkTheme } from './theme.ts'

type Props = {
  /** Goes to the files. Missing when they are already on the page. */
  onFiles: (() => void) | undefined
  /** Some saved names are not in the downloaded file yet. */
  hasUnsavedRules: boolean
  canUndo: boolean
  onUndo: () => void
}

/** Name of the app, files, undo and theme. */
export function Header({ onFiles, hasUnsavedRules, canUndo, onUndo }: Props) {
  const [isDark, setDark] = useDarkTheme()
  return (
    <header className={styles.header}>
      <h1 className={styles.title} lang="it">
        Pari e patta
      </h1>
      {onFiles && (
        <IconButton
          icon="files"
          iconSize={22}
          label={hasUnsavedRules ? 'Files, settings and rules. Some saved names are not downloaded' : 'Files, settings and rules'}
          hasDot={hasUnsavedRules}
          onClick={onFiles}
        />
      )}
      <IconButton icon="undo" iconSize={22} label="Undo" isDisabled={!canUndo} onClick={onUndo} />
      <label className={styles.theme}>
        <Icon name={isDark ? 'moon' : 'sun'} />
        <input type="checkbox" role="switch" aria-label="Dark theme" checked={isDark} aria-checked={isDark} onChange={(event) => setDark(event.currentTarget.checked)} />
      </label>
    </header>
  )
}
