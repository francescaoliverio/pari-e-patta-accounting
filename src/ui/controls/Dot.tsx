import styles from './Dot.module.css'

/** Small tangerine dot: something is not in the file of the user yet. What is next to it must say it too. */
export function Dot() {
  return <span className={styles.dot} aria-hidden="true" />
}
