import { exportRows, type Block } from '../../core/export.ts'
import { PEOPLE } from '../../core/owner.ts'
import type { Period } from '../../core/period.ts'
import type { Row } from '../../core/row.ts'
import { hasAccountNames, type Settings } from '../../core/settings.ts'
import buttonStyles from '../controls/Buttons.module.css'
import { FOCUS_LINE } from '../controls/focus-group.ts'
import { MainButton } from '../controls/MainButton.tsx'
import { showCount, type Message } from '../labels.ts'
import { useLetters } from '../letters.ts'
import styles from './BottomBar.module.css'

const TAB_LABELS = { expenses: 'Expenses', income: 'Income' }

type Props = {
  rows: readonly Row[]
  settings: Settings
  period: Period
  announce: (message: string) => void
  /** Last thing that was said. */
  message: Message
  /** Number of the message when the screen opened. What was said until then is about another screen. */
  firstNumber: number
}

/** Copies the locked movements of the period, in four blocks to paste in the sheet. */
export function CopyBar({ rows, settings, period, announce, message, firstNumber }: Props) {
  const { blocks, unlocked } = exportRows(rows, settings, period)
  const letters = useLetters()
  const canCopy = hasAccountNames(settings)
  const start = canCopy
    ? 'Copy the movements marked as done, then paste them in the sheet.'
    : 'Write the names of the two people in the settings to copy: without them, the transfers between you would be expenses.'

  const said = message.number > firstNumber ? message.text : ''

  /** Copies a block, and says how many movements are left out. */
  const copy = ({ holder, count, text }: Block) => {
    const left = unlocked[holder]
    const leftOut = left > 0 ? ` ${showCount(left, 'movement')} of ${letters[holder]} left out, because ${left === 1 ? 'it is' : 'they are'} not locked.` : ''
    if (count === 0) {
      announce(`Nothing to copy here yet.${leftOut}`)
      return
    }
    navigator.clipboard.writeText(text).then(
      () => announce(`${showCount(count, 'row')} copied.${leftOut}`),
      () => announce('The browser did not let the page copy. Nothing was copied.'),
    )
  }

  return (
    <div className={styles.copy}>
      <p>{canCopy ? said || start : start}</p>
      <div className={styles.buttons} {...FOCUS_LINE}>
        {/* The two buttons of a person stay together, so that they are four in a line, two by two, or one above the other */}
        {PEOPLE.map((holder) => (
          <div key={holder} className={styles.pair}>
            {blocks
              .filter((block) => block.holder === holder)
              .map((block) => (
                <MainButton key={block.tab} icon="copy" isDisabled={!canCopy} onClick={() => copy(block)}>
                  <span>
                    <span className="visually-hidden">Copy </span>
                    {TAB_LABELS[block.tab]} {letters[block.holder]}
                  </span>
                  {canCopy && (
                    <>
                      <span className="visually-hidden">, </span>
                      {/* Nothing to copy needs no badge, but is still said */}
                      <span className={block.count > 0 ? buttonStyles.badge : 'visually-hidden'}>{block.count}</span>
                      <span className="visually-hidden">{block.count === 1 ? ' row' : ' rows'}</span>
                    </>
                  )}
                </MainButton>
              ))}
          </div>
        ))}
      </div>
    </div>
  )
}
