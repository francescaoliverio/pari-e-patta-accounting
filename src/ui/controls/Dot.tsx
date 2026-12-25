import styles from './Dot.module.css'

/** Small tangerine dot: something is not in the file of the user yet. What is next to it must say it too. */
export function Dot() {
  return <span className={styles.dot} aria-hidden="true" />
}

/** Says that something is not in the file of the user yet: with words, or only with the dot where the words are already near. A field can point to its id, to be described by it. */
export function NotDownloaded({ id, isShort = false }: { id?: string; isShort?: boolean }) {
  return (
    <span id={id} className={styles.words} title={isShort ? 'Not downloaded' : undefined}>
      <Dot />
      <span className={isShort ? 'visually-hidden' : undefined}>Not downloaded</span>
    </span>
  )
}
