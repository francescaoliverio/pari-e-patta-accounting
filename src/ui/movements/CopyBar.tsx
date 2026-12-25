import { exportRows, type Block } from '../../core/export.ts'
import type { Period } from '../../core/period.ts'
import type { Row } from '../../core/row.ts'
import { hasAccountNames, type Settings } from '../../core/settings.ts'
import { FOCUS_LINE } from '../controls/focus-group.ts'
import { MainButton } from '../controls/MainButton.tsx'
import { showCount } from '../labels.ts'
import { useLetters } from '../letters.ts'
import styles from './BottomBar.module.css'

const TAB_LABELS = { expenses: 'Expenses', income: 'Income' }

type Props = { rows: readonly Row[]; settings: Settings; period: Period; announce: (message: string) => void; message: string }

/** Copies the locked movements of the period, in four blocks to paste in the sheet. */
export function CopyBar({ rows, settings, period, announce, message }: Props) {
  const { blocks, unlocked } = exportRows(rows, settings, period)
  const letters = useLetters()
  const canCopy = hasAccountNames(settings)
  const start = canCopy
    ? 'Copy the movements marked as done, then paste them in the sheet.'
    : 'Write the names of the two people in the settings to copy: without them, the transfers between you would be expenses.'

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
      <p>{canCopy ? message || start : start}</p>
      <div className={styles.buttons} {...FOCUS_LINE}>
        {blocks
          .toSorted((first, second) => first.tab.localeCompare(second.tab))
          .map((block) => (
            <MainButton key={`${block.tab} ${block.holder}`} icon="copy" isDisabled={!canCopy} onClick={() => copy(block)}>
              <span>
                <span className="visually-hidden">Copy </span>
                {TAB_LABELS[block.tab]} {letters[block.holder]}
              </span>
              {canCopy && (
                <span className={styles.number}>
                  {block.count}
                  <span className="visually-hidden">{block.count === 1 ? ' row' : ' rows'}</span>
                </span>
              )}
            </MainButton>
          ))}
      </div>
    </div>
  )
}
