import { useState, useSyncExternalStore } from 'react'

/** Also read by `public/theme.js`, before the page is drawn. */
const STORAGE_KEY = 'theme'

const systemDark = matchMedia('(prefers-color-scheme: dark)')

/** Tells whether the page is dark, and changes it. The page follows the system until the user chooses. */
export function useDarkTheme(): [isDark: boolean, setDark: (isDark: boolean) => void] {
  const isSystemDark = useSyncExternalStore(listenToSystem, () => systemDark.matches)
  const [chosen, setChosen] = useState(document.documentElement.style.colorScheme)

  /** Shows a theme and remembers it. */
  const setDark = (isDark: boolean) => {
    const theme = isDark ? 'dark' : 'light'
    document.documentElement.style.colorScheme = theme
    setChosen(theme)
    try {
      localStorage.setItem(STORAGE_KEY, theme)
    } catch {
      // The choice lasts until the page is closed
    }
  }
  return [chosen === '' ? isSystemDark : chosen === 'dark', setDark]
}

/**
 * Follows the changes of the system theme.
 * @param onChange - Called at each change.
 */
function listenToSystem(onChange: () => void): () => void {
  systemDark.addEventListener('change', onChange)
  return () => systemDark.removeEventListener('change', onChange)
}
