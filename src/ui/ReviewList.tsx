import { useState, type Ref } from 'react'
import { groupByName, type Group } from '../core/groups.ts'
import type { Row } from '../core/row.ts'
import { AnswerFields, type Draft } from './AnswerFields.tsx'
import { Disclosure } from './Disclosure.tsx'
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
          <li key={group.rows[0]?.id}>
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
          <AnswerFields answers={sharedAnswers(rows)} draft={draft} onDraft={setDraft} />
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

/**
 * Finds the answers that are the same in all the movements. The others are shown empty.
 * @param rows - Movements of a group.
 */
function sharedAnswers(rows: readonly Row[]): Row['answers'] {
  const [first] = rows
  /** Tells whether all the movements have the same answer. */
  const isShared = (key: keyof Row['answers']) => rows.every(({ answers }) => answers[key] === first?.answers[key])
  return {
    name: first && isShared('name') ? first.answers.name : '',
    category: first && isShared('category') ? first.answers.category : '',
    owner: first && isShared('owner') ? first.answers.owner : null,
    note: '',
  }
}
