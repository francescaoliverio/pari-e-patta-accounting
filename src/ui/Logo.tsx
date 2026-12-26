import styles from './Logo.module.css'

/** Logo and name of the app, as the heading of the page. The name can have a style of its own. */
export function Title({ size, nameClass }: { size: number; nameClass?: string | undefined }) {
  return (
    <h1 className={styles.title} lang="it">
      <Logo size={size} />
      <span className={nameClass}>Pari e patta</span>
    </h1>
  )
}

/** Draws the logo. It is only a decoration: the name of the app is always next to it, or in the same heading for who listens. Its eyes need at least 32 pixels. */
function Logo({ size }: { size: number }) {
  return (
    <svg className={styles.logo} width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <path className={styles.top} d="M24 4h18a18 18 0 0 1 0 36H24z" />
      <path className={styles.bottom} d="M40 60H22a18 18 0 0 1 0-36h18z" />
      <path className={styles.shared} d="M24 24h16v16H24z" />
      <circle className={styles.eye} cx="44.5" cy="19.5" r="5.6" />
      <circle className={styles.pupil} cx="42.7" cy="21.3" r="2.9" />
      <circle className={styles.eye} cx="19.5" cy="44.5" r="5.6" />
      <circle className={styles.pupil} cx="21.3" cy="42.7" r="2.9" />
    </svg>
  )
}
