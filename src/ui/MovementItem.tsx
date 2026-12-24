import { useState } from 'react'
import { formatDay } from '../core/day.ts'
import type { Row } from '../core/row.ts'
import { canRecover } from '../core/session-rows.ts'
import type { Edit } from '../core/session.ts'
import { AnswerFields } from './AnswerFields.tsx'
import { updateDraft, type Draft } from './draft.ts'
import { showAmount, SOURCE_LABELS } from './labels.ts'

/** Changes some decisions about one or many movements. */
export type OnEdit = (ids: readonly string[], changes: Partial<Edit>) => void

/** A movement as the file describes it, with the fields to answer or the button to recover it. */
export function MovementItem({ row, onEdit }: { row: Row; onEdit: OnEdit }) {
  return (
    <li>
      <MovementFacts row={row} />
      {row.state !== 'excluded' && <MovementForm row={row} onEdit={onEdit} />}
      {row.state === 'excluded' && canRecover(row, row.reason) && (
        <button type="button" onClick={() => onEdit([row.id], { exclusion: 'recover' })}>
          Recover
        </button>
      )}
    </li>
  )
}

/** What the bank says about the movement. */
function MovementFacts({ row: { file, movement } }: { row: Row }) {
  const { date, name, amount, type, status, note, description } = movement
  const kind = [type || 'no type', status].filter(Boolean).join(', ')
  return (
    <p>
      {formatDay(date)}, <strong>{showAmount(amount)}</strong>, {name || 'no name'} ({file.holder} {SOURCE_LABELS[file.source]}, {kind}){note !== '' && `. Note: ${note}`}
      {description !== '' && (
        <>
          <br />
          <small>{description}</small>
        </>
      )}
    </p>
  )
}

/** Fields for the answers of one movement. */
function MovementForm({ row, onEdit }: { row: Row; onEdit: OnEdit }) {
  const [draft, setDraft] = useState<Draft>({})
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        // Only what was changed, so that the other answers still follow the rules
        onEdit([row.id], draft)
        setDraft({})
      }}
    >
      <AnswerFields answers={row.answers} draft={draft} onDraft={setDraft} />
      <label>
        Note <input value={draft.note ?? row.answers.note} onChange={(event) => setDraft(updateDraft(row.answers, draft, { note: event.currentTarget.value }))} />
      </label>{' '}
      <button type="submit">Save</button>{' '}
      <button type="button" onClick={() => onEdit([row.id], { exclusion: 'exclude' })}>
        Exclude
      </button>
    </form>
  )
}
