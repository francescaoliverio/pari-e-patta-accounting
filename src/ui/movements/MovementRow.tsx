import { memo } from 'react'
import { parseTypedAmount } from '../../core/money.ts'
import { OWNERS } from '../../core/owner.ts'
import { isSameRow, type Row } from '../../core/row.ts'
import { canRecover } from '../../core/session-rows.ts'
import { canSplit } from '../../core/splits.ts'
import { FOCUS_LINE } from '../controls/focus-group.ts'
import { IconButton } from '../controls/IconButton.tsx'
import { Icon } from '../controls/icons/Icon.tsx'
import { CategoryOptions, OwnerOptions } from '../controls/Options.tsx'
import { TextField } from '../controls/TextField.tsx'
import { SOURCES } from '../../core/sources/sources.ts'
import { describeRow, REASON_LABELS, showAmount, showDay } from '../labels.ts'
import { useLetters } from '../letters.ts'
import styles from './MovementsTable.module.css'
import { rowElementId } from './useFocusRescue.ts'
import type { MovementActions } from './useMovementActions.ts'

type Props = { row: Row; showsName: boolean; isSelected: boolean; isSplitFixed: boolean; categories: readonly string[]; actions: MovementActions }

type RowProps = Pick<Props, 'row' | 'actions'> & { label: string }

/** One movement, or a part of it. A locked or excluded one shows words in the place of the fields. It is drawn again only when something in it changes: with a thousand of them it matters. */
export const MovementRow = memo(function MovementRow({ row, showsName, isSelected, isSplitFixed, categories, actions }: Props) {
  const label = describeRow(row)
  const isFixed = row.isLocked || row.state === 'excluded'
  return (
    <tr id={rowElementId(row.id)} className={isSelected ? 'on-selection' : undefined}>
      <td>
        <input
          type="checkbox"
          aria-label={`Select ${label}`}
          checked={isSelected}
          onChange={({ currentTarget, nativeEvent }) => {
            if (nativeEvent instanceof MouseEvent && nativeEvent.shiftKey) actions.selectRange(row.id, currentTarget.checked)
            else actions.select([row.id], currentTarget.checked)
          }}
        />
      </td>
      <td className={styles.short}>{showDay(row.movement.date)}</td>
      {showsName && <NameCell row={row} label={label} actions={actions} />}
      <FileCells row={row} />
      {isFixed ? <FixedAnswers row={row} /> : <AnswerFields row={row} label={label} categories={categories} actions={actions} />}
      <td className={styles.amount}>{row.part > 1 && !isSplitFixed ? <PartField row={row} label={label} actions={actions} /> : showAmount(row.amount)}</td>
      <td className={styles.buttons} {...FOCUS_LINE}>
        {!isFixed && <SplitButton row={row} label={label} isSplitFixed={isSplitFixed} actions={actions} />}
        {!row.isLocked && <ExcludeButtons row={row} label={label} actions={actions} />}
        <LockButton row={row} label={label} actions={actions} />
      </td>
    </tr>
  )
}, isSameProps)

/** Name in the sheet, when the heading of the group does not already say it. An excluded movement can have another name too. */
function NameCell({ row, label, actions }: RowProps) {
  const { answers } = row
  if (row.isLocked) {
    return (
      <td>
        <span className={styles.fixed}>{answers.name}</span>
      </td>
    )
  }
  return (
    <td>
      <TextField aria-label={`Name of ${label}`} value={answers.name} onCommit={(name) => actions.nameRow(row, name)} />
    </td>
  )
}

/** What the file says, and where the movement comes from. */
function FileCells({ row }: { row: Row }) {
  const letters = useLetters()
  const { movement, file, isDisputed } = row
  return (
    <>
      <th scope="row">
        {movement.name || movement.description || movement.type}
        {movement.note !== '' && <span className={styles.more}>{movement.note}</span>}
        {isDisputed && (
          <span className={styles.disputed}>
            <Icon name="warning" size={14} />
            Cancelled in another file
          </span>
        )}
      </th>
      <td>{letters[file.holder]}</td>
      <td className={styles.short}>{SOURCES[file.source].label}</td>
    </>
  )
}

/** Locks a movement that was checked, or unlocks it. */
function LockButton({ row, label, actions }: RowProps) {
  const { id, isLocked, state } = row
  return (
    <IconButton
      icon={isLocked ? 'locked' : 'unlocked'}
      iconSize={18}
      label={`${isLocked ? 'Unlock' : 'Lock'} ${label}`}
      isDisabled={state === 'review'}
      onClick={() => actions.change({ type: isLocked ? 'unlock' : 'lock', ids: [id] }, isLocked ? 'Unlocked.' : 'Locked.')}
    />
  )
}

/** Tells whether a row would look the same. The categories are compared one by one, because their list is made again after each change. */
function isSameProps(before: Props, after: Props): boolean {
  return (
    isSameRow(before.row, after.row) &&
    before.showsName === after.showsName &&
    before.isSelected === after.isSelected &&
    before.isSplitFixed === after.isSplitFixed &&
    before.actions === after.actions &&
    before.categories.length === after.categories.length &&
    before.categories.every((category, index) => category === after.categories[index])
  )
}

/** Answers of a movement that cannot be changed now: for an excluded one, why it is excluded. */
function FixedAnswers({ row }: { row: Row }) {
  const letters = useLetters()
  const { answers, reason } = row
  return (
    <>
      {reason === null ? (
        <>
          <td className={styles.category}>
            <span className={styles.fixed}>{answers.category}</span>
          </td>
          <td>
            <span className={styles.fixed}>{answers.owner && letters[answers.owner]}</span>
          </td>
        </>
      ) : (
        <td colSpan={2}>
          <span className={styles.fixed}>Excluded, {REASON_LABELS[reason]}</span>
        </td>
      )}
      <td>
        <span className={styles.fixed}>{answers.note}</span>
      </td>
    </>
  )
}

/** Fields for category, "For" and note. */
function AnswerFields({ row, label, categories, actions }: RowProps & Pick<Props, 'categories'>) {
  const { category, owner, note } = row.answers
  const ids = [row.id]
  return (
    <>
      <td className={styles.category}>
        <select aria-label={`Category of ${label}`} value={category} onChange={(event) => actions.change({ type: 'edit', ids, changes: { category: event.currentTarget.value } }, 'Category changed.')}>
          <CategoryOptions categories={categories} empty="Choose" />
        </select>
      </td>
      <td>
        <select
          aria-label={`Who ${label} is for`}
          value={owner ?? ''}
          onChange={(event) => actions.change({ type: 'edit', ids, changes: { owner: OWNERS.find((value) => value === event.currentTarget.value) ?? null } }, '“For” changed.')}
        >
          <OwnerOptions empty="?" />
        </select>
      </td>
      <td>
        <span className={styles.fill}>
          <TextField aria-label={`Note of ${label}`} placeholder=" " value={note} onCommit={(text) => actions.change({ type: 'edit', ids, changes: { note: text } }, 'Note saved.')} />
          <Icon name="pencil" size={14} />
        </span>
      </td>
    </>
  )
}

/** Amount of a part after the first. The first one is what is left, so the total never changes. */
function PartField({ row, label, actions }: RowProps) {
  const { amount, movement } = row
  const text = showAmount(Math.abs(amount)).replace(/[€,]/g, '')

  /** Saves the amount, or says which ones are possible. */
  const save = (typed: string) => {
    const cents = parseTypedAmount(typed)
    // Only two parts for now. With more, this would be the only one to change
    const others = [Math.sign(movement.amount) * (cents ?? 0)]
    if (cents === null) actions.announce('Write the amount of this part like 18.99.')
    else if (canSplit(movement.amount, others)) actions.change({ type: 'split', movementId: row.movementId, others }, 'Amounts of the two parts changed.')
    else actions.announce(`The amount of this part can go from €0.01 to ${showAmount(Math.abs(movement.amount) - 1)}.`)
  }

  return (
    <span className={styles.part}>
      {amount < 0 ? '−€' : '€'}
      <TextField inputMode="decimal" autoComplete="off" aria-label={`Amount of ${label}`} value={text} onCommit={save} />
    </span>
  )
}

/** Splits a movement in two halves, or joins the two parts. */
function SplitButton({ row, label, isSplitFixed, actions }: RowProps & Pick<Props, 'isSplitFixed'>) {
  const { movementId, parts, movement } = row
  if (parts > 1) {
    return (
      <IconButton
        icon="undo"
        iconSize={18}
        label={isSplitFixed ? `Unlock both parts of ${label} to join them` : `Join the parts of ${label}`}
        isDisabled={isSplitFixed}
        onClick={() => actions.change({ type: 'split', movementId, others: [] }, 'The two parts are one movement again.')}
      />
    )
  }
  const others = [Math.trunc(movement.amount / 2)]
  return (
    <IconButton
      icon="split"
      iconSize={18}
      label={`Split ${label}`}
      isDisabled={!canSplit(movement.amount, others)}
      onClick={() => actions.change({ type: 'split', movementId, others }, 'Split in two parts. Write the amount of the second.')}
    />
  )
}

/** Excludes a movement or takes it back. When the files disagree on whether it was cancelled, both are there. */
function ExcludeButtons({ row, label, actions }: RowProps) {
  const isExcluded = row.reason !== null
  // Without the choice of the user, a movement can still be excluded for another reason
  const recovered = row.reason === 'by-hand' ? 'No longer excluded by hand.' : 'It counts again.'
  /** Saves the choice of the user. */
  const choose = (exclusion: 'exclude' | 'recover') => actions.change({ type: 'edit', ids: [row.id], changes: { exclusion } }, exclusion === 'exclude' ? 'Excluded.' : recovered)
  if (isExcluded && !canRecover(row, row.reason)) return null
  return (
    <>
      {row.isDisputed && <IconButton icon="check" iconSize={18} label={`Keep ${label}`} onClick={() => choose('recover')} />}
      <IconButton icon={isExcluded ? 'recover' : 'exclude'} iconSize={18} label={`${isExcluded ? 'Recover' : 'Exclude'} ${label}`} onClick={() => choose(isExcluded ? 'recover' : 'exclude')} />
    </>
  )
}
