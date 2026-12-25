import { EMPTY_EDIT, isSameEdit, tidyEdit } from './edits.ts'
import type { Row } from './row.ts'
import { listSessionRows } from './session-rows.ts'
import type { Edit, Session } from './session.ts'
import { canSplit, partId } from './splits.ts'

/**
 * Changes the decisions about some movements. Locked ones, and the ones that do not exist, are left as they are.
 * @param session - Current session.
 * @param ids - Movements or parts to change.
 * @param changes - Decisions to change.
 */
export function editRows(session: Session, ids: readonly string[], changes: Partial<Omit<Edit, 'lock'>>): Session {
  return changeEdits(session, ids, (row, current) => {
    if (row.isLocked) return current
    const next = tidyEdit({ ...current, ...changes })
    // Recovering what was excluded by hand goes back to how it was, and does not cancel the automatic exclusions
    if (current.exclusion === 'exclude' && changes.exclusion === 'recover') next.exclusion = null
    return next
  })
}

/**
 * Locks the complete movements and the excluded ones, with the answers they have now. The others are left as they are.
 * @param session - Current session.
 * @param ids - Movements or parts to lock.
 */
export function lockRows(session: Session, ids: readonly string[]): Session {
  return changeEdits(session, ids, (row, current) => {
    if (!canLock(row)) return current
    const { category, owner } = row.answers
    return { ...current, category: category || null, owner, lock: { reason: row.reason } }
  })
}

/**
 * Tells whether a movement can be locked.
 * @param row - Any movement or part.
 */
function canLock(row: Row): boolean {
  return !row.isLocked && (row.state === 'ready' || row.state === 'excluded')
}

/**
 * Unlocks some movements, which keep the answers they had.
 * @param session - Current session.
 * @param ids - Movements or parts to unlock.
 */
export function unlockRows(session: Session, ids: readonly string[]): Session {
  return changeEdits(session, ids, (_row, current) => ({ ...current, lock: null }))
}

/**
 * Splits a movement in parts, or joins them again. A locked part stops it, because its amount would change.
 * @param session - Current session.
 * @param movementId - Movement to split.
 * @param others - Cents of the parts after the first. Empty to join them.
 */
export function splitMovement(session: Session, movementId: string, others: readonly number[]): Session {
  const parts = listSessionRows(session).filter((row) => row.movementId === movementId)
  const [first] = parts
  if (!first || parts.some(({ isLocked }) => isLocked)) return session
  const { [movementId]: current = [], ...splits } = session.splits
  if (others.length === 0) return parts.length === 1 ? session : { ...session, edits: withoutParts(session.edits, movementId, 1), splits }
  if (!canSplit(first.movement.amount, others) || String(current) === String(others)) return session
  // The new parts have the name of the movement, or they would go in another group, and count or not like it
  const { name, exclusion } = session.edits[movementId] ?? EMPTY_EDIT
  const added = others.map((_, index) => partId(movementId, index + 2)).filter((id) => (name !== null || exclusion !== null) && !(id in session.edits))
  const edits = { ...withoutParts(session.edits, movementId, others.length + 1), ...Object.fromEntries(added.map((id) => [id, { ...EMPTY_EDIT, name, exclusion }])) }
  return { ...session, edits, splits: { ...splits, [movementId]: others } }
}

/**
 * Forgets the decisions about the parts that are no longer there.
 * @param edits - Decisions by id.
 * @param movementId - Movement whose parts change.
 * @param count - How many parts there are now.
 */
function withoutParts(edits: Session['edits'], movementId: string, count: number): Session['edits'] {
  const start = `${movementId}/`
  return Object.fromEntries(Object.entries(edits).filter(([id]) => !id.startsWith(start) || Number(id.slice(start.length)) <= count))
}

/**
 * Replaces the decisions about some movements, or gives back the same session if nothing changes.
 * @param session - Current session.
 * @param ids - Movements or parts to change.
 * @param change - Gives the new decisions of a movement.
 */
function changeEdits(session: Session, ids: readonly string[], change: (row: Row, current: Edit) => Edit): Session {
  const wanted = new Set(ids)
  const changed = listSessionRows(session)
    .filter(({ id }) => wanted.has(id))
    .flatMap((row): [string, Edit][] => {
      const current = session.edits[row.id] ?? EMPTY_EDIT
      const next = change(row, current)
      return isSameEdit(current, next) ? [] : [[row.id, next]]
    })
  return changed.length > 0 ? { ...session, edits: { ...session.edits, ...Object.fromEntries(changed) } } : session
}
