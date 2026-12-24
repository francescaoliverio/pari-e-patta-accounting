import { useState, type Ref } from 'react'
import { groupByName, type Group } from '../core/groups.ts'
import type { Row } from '../core/row.ts'
import { AnswerFields } from './AnswerFields.tsx'
import { Disclosure } from './Disclosure.tsx'
import { findSharedAnswers, type Draft } from './draft.ts'
import { showCount } from './labels.ts'
import { MovementItem, type OnEdit } from './MovementItem.tsx'

/** Movements that miss an answer, grouped by name so that similar ones can be answered together. */
export function ReviewList({ rows, headingRef, onEdit }: { rows: readonly Row[]; headingRef: Ref<HTMLHeadingElement>; onEdit: OnEdit }) {
  return (
    <section>
      <h2 ref={headingRef} tabIndex={-1}>
        To review: {rows.length}
      </h2>
      <ul>
        {groupByName(rows).map((group) => (
          <li key={group.key}>
            <ReviewGroup group={group} onEdit={onEdit} />
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Fields to answer a whole group, and its movements one by one. */
function ReviewGroup({ group, onEdit }: { group: Group<Row>; onEdit: OnEdit }) {
  const [draft, setDraft] = useState<Draft>({})
  const { name, rows } = group
  const title = name || 'No name'
  return (
    <>
      <h3>
        {title}: {showCount(rows.length, 'movement')}
      </h3>
      {rows.length > 1 && (
        <form
          aria-label={`All the movements of ${title}`}
          onSubmit={(event) => {
            event.preventDefault()
            onEdit(
              rows.map(({ id }) => id),
              draft,
            )
            setDraft({})
          }}
        >
          <AnswerFields answers={findSharedAnswers(rows)} draft={draft} onDraft={setDraft} />
          <button type="submit">Save for all {rows.length}</button>
        </form>
      )}
      <Disclosure summary="One by one" isOpenAtFirst={rows.length === 1}>
        <ul>
          {rows.map((row) => (
            <MovementItem key={row.id} row={row} onEdit={onEdit} />
          ))}
        </ul>
      </Disclosure>
    </>
  )
}
