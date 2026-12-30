import { findSavedState, type NameEntry, type SavedState } from '../../core/names.ts'
import type { Row } from '../../core/row.ts'
import { ROW_STATES, type Group } from '../../core/view.ts'
import { FOCUS_APART, FOCUS_LINE } from '../controls/focus-group.ts'
import { IconButton } from '../controls/IconButton.tsx'
import { Tag } from '../controls/Tag.tsx'
import { TextField } from '../controls/TextField.tsx'
import { showAmount, showCount, STATE_LABELS } from '../labels.ts'
import styles from './GroupSection.module.css'
import { MovementsTable } from './MovementsTable.tsx'
import { SelectBox } from './SelectBox.tsx'
import { groupElementId } from './useFocusRescue.ts'
import type { MovementActions } from './useMovementActions.ts'

type Props = {
  group: Group
  label: string
  /** The heading is the name of the movements, and can be changed. */
  isByName: boolean
  /** What is known about the name. */
  entry: NameEntry | null
  isOpen: boolean
  onToggle: () => void
  selected: ReadonlySet<string>
  /** Movements with a locked part: they cannot be split in another way. */
  fixedSplits: ReadonlySet<string>
  categories: readonly string[]
  actions: MovementActions
}

/** Movements that are together: a heading with what can be done to all of them, and their table when it is open. */
export function GroupSection({ group, label, isByName, entry, isOpen, onToggle, selected, fixedSplits, categories, actions }: Props) {
  const { rows } = group
  const state = ROW_STATES.find((candidate) => rows.some((row) => row.state === candidate)) ?? 'review'
  const chosen = rows.filter(({ id }) => selected.has(id)).length
  // Transfers and copies are excluded by themselves: a default would change nothing
  const hasDefault = rows.some(({ reason }) => reason === null || reason === 'by-hand' || reason === 'by-default')
  return (
    <section id={groupElementId(group.id)} className={styles.group} aria-label={label}>
      <div className={styles.heading} {...FOCUS_LINE}>
        <div className={styles.what}>
          <IconButton icon="caret" label={`${isOpen ? 'Close' : 'Open'} ${label}`} aria-expanded={isOpen} className={styles.toggle} onClick={onToggle} />
          <SelectBox
            label={`Select all of ${label}`}
            count={rows.length}
            selected={chosen}
            onSelect={(isOn) =>
              actions.select(
                rows.map(({ id }) => id),
                isOn,
              )
            }
          />
          {isByName ? <GroupName group={group} label={label} entry={entry} hasDefault={hasDefault} actions={actions} /> : <h2 className={styles.title}>{label}</h2>}
        </div>
        <div className={styles.how}>
          <Tag kind={state} isWide>
            {STATE_LABELS[state]}
          </Tag>
          <GroupLock rows={rows} label={label} actions={actions} />
          <strong className={styles.total}>{showAmount(rows.reduce((total, { amount }) => total + amount, 0))}</strong>
        </div>
      </div>
      {isOpen && <MovementsTable rows={rows} label={label} showsNames={!isByName} selected={selected} fixedSplits={fixedSplits} categories={categories} actions={actions} />}
    </section>
  )
}

/** Says what the bookmark does. */
function describeSaving(name: string, saved: SavedState): string {
  if (saved === 'none') return `Save the default of ${name} for the next times`
  return saved === 'same' ? `The default of ${name} is saved. Press to forget it` : `The default of ${name} has changed. Press to save it`
}

/** Name of the group, that looks like a title and can be written, with its default if it has one. */
function GroupName({ group, label, entry, hasDefault, actions }: Pick<Props, 'group' | 'label' | 'entry' | 'actions'> & { hasDefault: boolean }) {
  const name = group.value ?? ''
  const saved = findSavedState(entry)
  return (
    <>
      <h2 className={styles.name} {...FOCUS_APART}>
        <TextField aria-label={`Name in the sheet, ${label}`} title="Name in the sheet" value={name} placeholder={label} onCommit={(text) => actions.rename(name, text)} />
      </h2>
      {hasDefault && name !== '' && (
        <div className={styles.tools}>
          <IconButton icon="sliders" iconSize="l" label={`Default and texts of ${name}`} aria-haspopup="dialog" onClick={() => actions.openName(group.id, name)} />
          <IconButton
            icon={saved === 'none' ? 'bookmark' : 'bookmarkFilled'}
            iconSize="l"
            label={describeSaving(name, saved)}
            hasDot={saved === 'changed'}
            onClick={() => actions.toggleSaved(name, saved)}
          />
        </div>
      )}
    </>
  )
}

/** How many movements are locked, and the button that locks the complete ones or unlocks them all. */
function GroupLock({ rows, label, actions }: { rows: readonly Row[]; label: string; actions: MovementActions }) {
  const locked = rows.filter(({ isLocked }) => isLocked)
  const ready = rows.filter(({ isLocked, state }) => !isLocked && state !== 'review')
  const isAllLocked = locked.length === rows.length
  const ids = (isAllLocked ? locked : ready).map(({ id }) => id)
  return (
    <>
      <span className={styles.progress}>
        <span aria-hidden="true">
          {locked.length}/{rows.length}
        </span>
        <span className="visually-hidden">
          {locked.length} locked of {rows.length}
        </span>
      </span>
      <IconButton
        icon={isAllLocked ? 'locked' : 'unlocked'}
        iconSize="l"
        label={isAllLocked ? `Unlock ${label}` : `Lock the complete ones of ${label}`}
        isDisabled={ids.length === 0}
        onClick={() => actions.change({ type: isAllLocked ? 'unlock' : 'lock', ids }, `${showCount(ids.length, 'movement')} ${isAllLocked ? 'unlocked' : 'locked'}.`)}
      />
    </>
  )
}
