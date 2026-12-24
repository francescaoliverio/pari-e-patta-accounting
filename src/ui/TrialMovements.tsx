import { useRef, type Dispatch } from 'react'
import { flushSync } from 'react-dom'
import { listCategories } from '../core/categories.ts'
import type { ExclusionReason } from '../core/exclusions.ts'
import type { Row } from '../core/row.ts'
import type { SessionAction, SessionHistory } from '../core/session.ts'
import { CategoryList } from './AnswerFields.tsx'
import { Disclosure } from './Disclosure.tsx'
import { FilesReport } from './FilesReport.tsx'
import { REASON_LABELS, showCount } from './labels.ts'
import { MovementItem, type OnEdit } from './MovementItem.tsx'
import { ReviewList } from './ReviewList.tsx'
import { SheetBlocks } from './SheetBlocks.tsx'

/** Bare lists of the movements, until the real screen takes their place. */
export function TrialMovements({ history, rows, dispatch, announce }: { history: SessionHistory; rows: readonly Row[]; dispatch: Dispatch<SessionAction>; announce: (text: string) => void }) {
  const reviewHeading = useRef<HTMLHeadingElement>(null)
  const { session, period } = history

  /** Applies a change. A movement can leave its list with the button that had the focus: go on from the title of the list to review. */
  const change = (action: SessionAction, message: string) => {
    const focused = document.activeElement
    flushSync(() => {
      dispatch(action)
      announce(message)
    })
    if (focused && !focused.isConnected) reviewHeading.current?.focus({ preventScroll: true })
  }

  /** Changes some movements. */
  const editMovements: OnEdit = (ids, changes) => change({ type: 'edit', ids, changes }, `${showCount(ids.length, 'movement')} saved.`)

  /** Copies a block. */
  const copy = (text: string, title: string) => {
    navigator.clipboard.writeText(text).then(
      () => announce(`${title}: copied.`),
      () => announce(`${title}: the browser did not let the page copy.`),
    )
  }

  return (
    <div className="trial">
      <CategoryList categories={listCategories(session)} />
      <FilesReport files={session.files} rows={rows} />
      <ReviewList rows={rows.filter(({ state }) => state === 'review')} headingRef={reviewHeading} onEdit={editMovements} />
      <MovementGroups rows={rows} onEdit={editMovements} onLock={(type, ids) => change({ type, ids }, `${showCount(ids.length, 'movement')} ${type}ed.`)} />
      <SheetBlocks rows={rows} settings={session.settings} period={period} onCopy={copy} />
    </div>
  )
}

/** Movements that do not need anything: the excluded ones by reason, and the ready ones. */
function MovementGroups({ rows, onEdit, onLock }: { rows: readonly Row[]; onEdit: OnEdit; onLock: (type: 'lock' | 'unlock', ids: readonly string[]) => void }) {
  const ready = rows.filter(({ state }) => state === 'ready')
  const done = rows.filter(({ state }) => state === 'done')
  const reasons = Map.groupBy(rows, ({ reason }) => reason)
    .entries()
    .filter((entry): entry is [ExclusionReason, Row[]] => entry[0] !== null)
    .toArray()
  return (
    <section>
      <h2>Excluded: {rows.filter(({ state }) => state === 'excluded').length}</h2>
      {reasons.map(([reason, excluded]) => (
        <MovementGroup key={reason} title={REASON_LABELS[reason]} rows={excluded} onEdit={onEdit} />
      ))}
      <h2>Ready: {ready.length}</h2>
      <button
        type="button"
        onClick={() =>
          onLock(
            'lock',
            ready.map(({ id }) => id),
          )
        }
      >
        Lock all
      </button>
      <MovementGroup title="Show" rows={ready} onEdit={onEdit} />
      <h2>Done: {done.length}</h2>
      <button
        type="button"
        onClick={() =>
          onLock(
            'unlock',
            done.map(({ id }) => id),
          )
        }
      >
        Unlock all
      </button>
    </section>
  )
}

/** A closed list of movements. */
function MovementGroup({ title, rows, onEdit }: { title: string; rows: readonly Row[]; onEdit: OnEdit }) {
  return (
    <Disclosure summary={`${title}: ${rows.length}`}>
      <ul>
        {rows.map((row) => (
          <MovementItem key={row.id} row={row} onEdit={onEdit} />
        ))}
      </ul>
    </Disclosure>
  )
}
