import type { Edit } from './session.ts'

export const EMPTY_EDIT: Edit = { name: null, category: null, owner: null, note: '', exclusion: null, lock: null }

/**
 * Removes the spaces around the texts. An empty answer is no answer, so the default applies again.
 * @param edit - Decisions as the user wrote them.
 */
export function tidyEdit(edit: Edit): Edit {
  return { ...edit, name: edit.name?.trim() || null, category: edit.category?.trim() || null, note: edit.note.trim() }
}

/**
 * Compares two sets of decisions.
 * @param first - Decisions about a movement.
 * @param second - Decisions about the same movement.
 */
export function isSameEdit(first: Edit, second: Edit): boolean {
  return (
    first.name === second.name &&
    first.category === second.category &&
    first.owner === second.owner &&
    first.note === second.note &&
    first.exclusion === second.exclusion &&
    first.lock?.reason === second.lock?.reason
  )
}
