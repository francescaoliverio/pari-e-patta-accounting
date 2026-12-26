import { MainButton } from './controls/MainButton.tsx'
import styles from './DemoLine.module.css'

/** Says when the data on the page is invented, and takes it away. */
export function DemoLine({ isDemo, onLeave }: { isDemo: boolean; onLeave: () => void }) {
  if (!isDemo) return null
  return (
    <div className={`${styles.line} on-selection`}>
      <p>This is invented data.</p>
      <MainButton isQuiet onClick={onLeave}>
        Start with your files
      </MainButton>
    </div>
  )
}
