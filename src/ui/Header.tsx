import { IconButton } from './controls/IconButton.tsx'
import { Icon } from './controls/icons/Icon.tsx'
import styles from './Header.module.css'
import { Title } from './Logo.tsx'
import { useDarkTheme } from './theme.ts'

type Props = {
  /** Goes to the files. Missing when they are already on the page. */
  onFiles: (() => void) | undefined
  /** Some settings or saved names are not in the downloaded file yet. */
  hasUnsavedConfig: boolean
  canUndo: boolean
  onUndo: () => void
}

/** Logo and name of the app, files, undo and theme. The logo is larger on the files screen, and alone on a phone. */
export function Header({ onFiles, hasUnsavedConfig, canUndo, onUndo }: Props) {
  const [isDark, setDark] = useDarkTheme()
  return (
    <header className={styles.header}>
      <Title size={onFiles ? 40 : 64} nameClass={styles.name} />
      {onFiles && (
        <IconButton
          icon="files"
          iconSize="l"
          label={hasUnsavedConfig ? 'Files, settings and rules. Some changes are not downloaded' : 'Files, settings and rules'}
          hasDot={hasUnsavedConfig}
          onClick={onFiles}
        />
      )}
      <IconButton icon="undo" iconSize="l" label="Undo" isDisabled={!canUndo} onClick={onUndo} />
      <label className={styles.theme}>
        <Icon name={isDark ? 'moon' : 'sun'} size="l" />
        <input type="checkbox" role="switch" aria-label="Dark theme" checked={isDark} aria-checked={isDark} onChange={(event) => setDark(event.currentTarget.checked)} />
      </label>
    </header>
  )
}
