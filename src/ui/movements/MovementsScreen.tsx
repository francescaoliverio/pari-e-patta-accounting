import { useMemo, useRef, useState, type Dispatch } from 'react'
import { listCategories } from '../../core/categories.ts'
import { findEntry } from '../../core/names.ts'
import { findCoverage, isInPeriod, type Period } from '../../core/period.ts'
import type { Row } from '../../core/row.ts'
import type { Session, SessionAction, SessionHistory } from '../../core/session.ts'
import { isSameText } from '../../core/text.ts'
import { arrangeRows } from '../../core/view.ts'
import { MainButton } from '../controls/MainButton.tsx'
import { describeGroup, type Message } from '../labels.ts'
import { useLetters } from '../letters.ts'
import { BalanceChecks } from './BalanceChecks.tsx'
import barStyles from './BottomBar.module.css'
import { CopyBar } from './CopyBar.tsx'
import { Filters } from './Filters.tsx'
import { GroupSection } from './GroupSection.tsx'
import styles from './MovementsScreen.module.css'
import { NameDialog } from '../controls/NameDialog.tsx'
import { SelectionBar } from './SelectionBar.tsx'
import { Toolbar } from './Toolbar.tsx'
import { useClipboard } from './useClipboard.ts'
import { useFocusRescue } from './useFocusRescue.ts'
import { useMovementActions, type NamedRow } from './useMovementActions.ts'
import { useSelection } from './useSelection.ts'
import { useView } from './useView.ts'

type Props = {
  history: SessionHistory
  rows: readonly Row[]
  dispatch: Dispatch<SessionAction>
  announce: (message: string) => void
  /** Last thing that was said. */
  message: Message
  onFiles: () => void
}

/** Screen to check the movements one by one, change them and copy them. */
export function MovementsScreen({ history, rows, dispatch, announce, message, onFiles }: Props) {
  const { session, period } = history
  const letters = useLetters()
  // Kept here and not in the bar, that goes away during a selection
  const [firstNumber] = useState(message.number)
  const { view, places, chooseView } = useView(rows, session.files)
  const groups = useMemo(() => arrangeRows(rows, view, period, places), [rows, view, period, places])
  const shownIds = useMemo(() => groups.flatMap((group) => group.rows.map(({ id }) => id)), [groups])
  const selection = useSelection(shownIds)
  const { actions, isOpen, setGroups, named, closeName } = useMovementActions({ session, selection, dispatch, announce })
  const fixedSplits = useMemo(() => new Set(rows.filter(({ parts, isLocked }) => parts > 1 && isLocked).map(({ movementId }) => movementId)), [rows])
  const categories = listCategories(session)
  const picked = rows.filter(({ id }) => selection.selected.has(id))
  useClipboard({ picked, categories, actions })
  const screen = useRef<HTMLDivElement>(null)
  useFocusRescue(screen, groups, selection.selected, named?.rowId)

  /** Changes the days. It is also a new view, so the movements take their place again. */
  const choosePeriod = (next: Period) => {
    dispatch({ type: 'setPeriod', period: next })
    chooseView({})
  }

  if (session.files.length === 0) {
    return (
      <div className={styles.nothing}>
        <p>There are no movements yet. Add the bank files first.</p>
        <MainButton onClick={onFiles}>Go to the files</MainButton>
      </div>
    )
  }

  const { groupBy } = view
  const isAnyOpen = groups.some((group) => isOpen(group, groupBy))
  const name = named ? findNameInUse(session, rows, named) : ''
  return (
    <div ref={screen} className={styles.screen} tabIndex={-1}>
      <BalanceChecks files={session.files} rows={rows} />
      <div className={styles.body}>
        <div className={styles.tools}>
          <Toolbar
            view={view}
            chooseView={chooseView}
            isAnyOpen={isAnyOpen}
            onToggleAll={() => setGroups(groups, groupBy, !isAnyOpen)}
            count={shownIds.length}
            selected={picked.length}
            onSelectAll={(isOn) => selection.select(shownIds, isOn)}
          />
        </div>
        <Filters
          rows={rows.filter(({ movement }) => isInPeriod(movement.date, period))}
          view={view}
          chooseView={chooseView}
          period={period}
          coverage={findCoverage(session.files)}
          choosePeriod={choosePeriod}
          announce={announce}
        />
        <div className={styles.list}>
          {groups.map((group) => (
            <GroupSection
              key={group.id}
              group={group}
              label={describeGroup(group, groupBy, letters)}
              isByName={groupBy === 'name'}
              entry={groupBy === 'name' && group.value ? findEntry(session.names, group.value) : null}
              isOpen={isOpen(group, groupBy)}
              onToggle={() => setGroups([group], groupBy, !isOpen(group, groupBy))}
              selected={selection.selected}
              fixedSplits={fixedSplits}
              categories={categories}
              actions={actions}
            />
          ))}
          {groups.length === 0 && <p className={styles.empty}>No movements match these filters.</p>}
        </div>
      </div>
      <section aria-label={picked.length > 0 ? 'Selected movements' : 'Copy'} className={`${barStyles.bar} ${picked.length > 0 ? 'on-selection' : ''}`}>
        {picked.length > 0 ? (
          <SelectionBar picked={picked} session={session} search={view.search} categories={categories} actions={actions} message={message} onClear={selection.clear} />
        ) : (
          <CopyBar rows={rows} settings={session.settings} period={period} announce={announce} message={message} firstNumber={firstNumber} />
        )}
      </section>
      {name !== '' && <NameDialog name={name} session={session} actions={actions} message={message} onClose={closeName} />}
    </div>
  )
}

/** Gives the name the dialog is about. The one before the last renaming is in use again only after an undo. */
function findNameInUse(session: Session, rows: readonly Row[], { rowId, name, previous }: NamedRow): string {
  /** Finds a name with the capitals it has now. */
  const find = (text: string) => findEntry(session.names, text)?.name ?? rows.find(({ answers }) => isSameText(answers.name, text))?.answers.name
  return (previous && find(previous)) || find(name) || (rows.find(({ id }) => id === rowId)?.answers.name ?? '')
}
