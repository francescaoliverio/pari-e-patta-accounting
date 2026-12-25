import type { Row } from '../../core/row.ts'
import { MovementRow } from './MovementRow.tsx'
import styles from './MovementsTable.module.css'
import type { MovementActions } from './useMovementActions.ts'

type Props = {
  rows: readonly Row[]
  label: string
  showsNames: boolean
  selected: ReadonlySet<string>
  fixedSplits: ReadonlySet<string>
  categories: readonly string[]
  actions: MovementActions
}

/** Table of some movements. On a narrow page it scrolls inside its box. */
export function MovementsTable({ rows, label, showsNames, selected, fixedSplits, categories, actions }: Props) {
  return (
    <div className={styles.box}>
      <table className={styles.table} aria-label={label}>
        <thead>
          <tr>
            <th scope="col" className={styles.select}>
              <span className="visually-hidden">Selected</span>
            </th>
            <th scope="col" className={styles.date}>
              Date
            </th>
            {showsNames && (
              <th scope="col" className={styles.named}>
                Name
              </th>
            )}
            <th scope="col" className={styles.text}>
              In the file
            </th>
            <th scope="col" className={styles.holder}>
              Account of
            </th>
            <th scope="col" className={styles.source}>
              Source
            </th>
            <th scope="col" className={styles.category}>
              Category
            </th>
            <th scope="col" className={styles.owner}>
              For
            </th>
            <th scope="col" className={styles.note}>
              Note
            </th>
            <th scope="col" className={styles.amount}>
              Amount
            </th>
            <th scope="col" className={styles.actions}>
              <span className="visually-hidden">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <MovementRow key={row.id} row={row} showsName={showsNames} isSelected={selected.has(row.id)} isSplitFixed={fixedSplits.has(row.movementId)} categories={categories} actions={actions} />
          ))}
        </tbody>
      </table>
    </div>
  )
}
