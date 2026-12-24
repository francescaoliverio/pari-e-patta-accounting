import { exportRows } from '../core/export.ts'
import type { Row } from '../core/row.ts'
import type { Period } from '../core/period.ts'
import type { Settings } from '../core/settings.ts'
import { showCount } from './labels.ts'

const TAB_LABELS = { expenses: 'Expenses', income: 'Income' }

/** The four blocks of rows to paste in the sheet. */
export function SheetBlocks({ rows, settings, period, onCopy }: { rows: readonly Row[]; settings: Settings | null; period: Period; onCopy: (text: string, title: string) => void }) {
  return (
    <section>
      <h2>Rows for the sheet</h2>
      {settings ? <Blocks rows={rows} settings={settings} period={period} onCopy={onCopy} /> : <p>Load the settings first: they say which categories are income.</p>}
    </section>
  )
}

/** Shows each block as text, with a button to copy it. */
function Blocks({ rows, settings, period, onCopy }: { rows: readonly Row[]; settings: Settings; period: Period; onCopy: (text: string, title: string) => void }) {
  const { blocks, unlocked } = exportRows(rows, settings.incomeCategories, period)
  return (
    <>
      <p>
        Left out because they are not locked: {unlocked.F} of F, {unlocked.M} of M.
      </p>
      {blocks.map(({ holder, tab, count, text }) => {
        const title = `${TAB_LABELS[tab]} of ${holder}`
        return (
          <div key={title}>
            <h3>
              {title}: {showCount(count, 'row')}
            </h3>
            {count > 0 && (
              <>
                <textarea aria-label={title} readOnly cols={100} rows={5} value={text} />
                <p>
                  <button type="button" onClick={() => onCopy(text, title)}>
                    Copy {tab} of {holder}
                  </button>
                </p>
              </>
            )}
          </div>
        )
      })}
    </>
  )
}
