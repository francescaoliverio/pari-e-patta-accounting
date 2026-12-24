import type { Answers } from '../core/row.ts'
import { OWNERS } from '../core/rules.ts'
import { updateDraft, type Draft } from './draft.ts'

/** Id of the list of categories that the browser suggests while typing. */
const CATEGORY_LIST = 'categories'

/** Fields for name, category and "For". Without a change they show the current answers. */
export function AnswerFields({ answers, draft, onDraft }: { answers: Answers; draft: Draft; onDraft: (draft: Draft) => void }) {
  const { name, category, owner } = { ...answers, ...draft }
  /** Adds the field that has just changed. */
  const change = (field: Draft) => onDraft(updateDraft(answers, draft, field))
  return (
    <>
      <label>
        Name <input value={name} onChange={(event) => change({ name: event.currentTarget.value })} />
      </label>{' '}
      <label>
        Category <input value={category} list={CATEGORY_LIST} onChange={(event) => change({ category: event.currentTarget.value })} />
      </label>{' '}
      <label>
        <span lang="it">Di</span>{' '}
        <select value={owner ?? ''} onChange={(event) => change({ owner: OWNERS.find((value) => value === event.currentTarget.value) ?? null })}>
          <option value="">Choose</option>
          {OWNERS.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>
      </label>{' '}
    </>
  )
}

/** Categories already used, once for the whole page. */
export function CategoryList({ categories }: { categories: Iterable<string> }) {
  return (
    <datalist id={CATEGORY_LIST}>
      {[...categories].map((category) => (
        <option key={category}>{category}</option>
      ))}
    </datalist>
  )
}
