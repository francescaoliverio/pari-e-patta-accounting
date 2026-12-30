import type { ComponentPropsWithRef } from 'react'
import styles from './Buttons.module.css'
import { Dot } from './Dot.tsx'
import { Icon, type IconName, type IconSize } from './icons/Icon.tsx'

type Props = Omit<ComponentPropsWithRef<'button'>, 'children' | 'disabled' | 'aria-label' | 'title'> & {
  icon: IconName
  /** What the button does. Also shown on hover. */
  label: string
  iconSize?: IconSize
  /** The button stays reachable with the keyboard, or the focus would be lost when it is turned off right after being used. */
  isDisabled?: boolean
  /** Small tangerine dot: something is not saved. The label must say it too. */
  hasDot?: boolean
}

/** Button with only an icon. */
export function IconButton({ icon, label, iconSize = 'm', isDisabled = false, hasDot = false, className, onClick, ...props }: Props) {
  return (
    <button
      type="button"
      className={[styles.icon, className].filter(Boolean).join(' ')}
      aria-label={label}
      title={label}
      aria-disabled={isDisabled || undefined}
      onClick={isDisabled ? undefined : onClick}
      {...props}
    >
      {/* The dot belongs to the square of the icon, not to the button around it */}
      <span className={styles.square}>
        <Icon name={icon} size={iconSize} />
        {hasDot && (
          <span className={styles.corner}>
            <Dot />
          </span>
        )}
      </span>
    </button>
  )
}

/** Icon that opens the choice of a file. The field is a native one, so it also works with the keyboard. */
export function IconFileField({ icon, label, onChoose }: { icon: IconName; label: string; onChoose: (file: File) => void }) {
  return (
    <label className={styles.icon} title={label}>
      <Icon name={icon} size="l" />
      <input
        type="file"
        accept=".json"
        className="visually-hidden"
        aria-label={label}
        onChange={(event) => {
          const file = event.currentTarget.files?.[0]
          if (file) onChoose(file)
          // Otherwise choosing the same file again, after correcting it, would do nothing
          event.currentTarget.value = ''
        }}
      />
    </label>
  )
}
