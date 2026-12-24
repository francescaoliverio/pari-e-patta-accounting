import type { ComponentPropsWithRef } from 'react'
import styles from './Buttons.module.css'
import { Icon, type IconName } from './icons/Icon.tsx'

type Props = Omit<ComponentPropsWithRef<'button'>, 'disabled'> & {
  icon?: IconName
  /** Not the main action of the page. */
  isQuiet?: boolean
  isLarge?: boolean
  /** The button stays reachable with the keyboard. */
  isDisabled?: boolean
}

/** Button with words, for the main actions. */
export function MainButton({ icon, isQuiet = false, isLarge = false, isDisabled = false, onClick, children, ...props }: Props) {
  return (
    <button
      type="button"
      className={styles.main}
      data-quiet={isQuiet || undefined}
      data-large={isLarge || undefined}
      aria-disabled={isDisabled || undefined}
      onClick={isDisabled ? undefined : onClick}
      {...props}
    >
      {icon && <Icon name={icon} size={18} />}
      {children}
    </button>
  )
}
