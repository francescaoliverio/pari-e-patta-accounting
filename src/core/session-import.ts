import { chooseCopy, groupCopies } from './duplicates.ts'
import { EMPTY_EDIT, isSameEdit } from './edits.ts'
import { findStatus } from './kinds.ts'
import { listRows, type FileRow, type SourceFile } from './movement.ts'
import type { Edit, Session } from './session.ts'
import { canSplit, partId } from './splits.ts'

/** Decisions of the session, copied once and then changed for each movement of the new file. */
type Decisions = { edits: Record<string, Edit>; splits: Record<string, readonly number[]> }

/** Copies of one movement, when the new file has at least one of them. */
type NewCopies = { copies: FileRow[]; older: FileRow[]; kept: FileRow }

/**
 * Adds a file. The decisions about a movement go to the row that now counts, and the user is asked again about the payments that the new file says are cancelled.
 * @param session - Current session.
 * @param file - File just read.
 */
export function addFile(session: Session, file: Omit<SourceFile, 'id'>): Session {
  // Files are never removed one by one, so their position is enough to tell them apart. The order is the one of a session read from a text, because two tabs compare the texts
  const { name, holder, source, movements, balanceRows, unreadable } = file
  const added: SourceFile = { id: String(session.files.length + 1), name, holder, source, movements, balanceRows, unreadable }
  const files = [...session.files, added]
  const groups = groupCopies(listRows(files)).flatMap((copies): NewCopies[] => {
    const older = copies.filter((copy) => copy.file !== added)
    const kept = chooseCopy(copies)
    // The movements that are only in the older files stay as they are
    return kept && copies.length > older.length ? [{ copies, older, kept }] : []
  })
  const decisions: Decisions = { edits: { ...session.edits }, splits: { ...session.splits } }
  for (const group of groups) moveDecisions(decisions, group)
  return { ...session, files, ...decisions }
}

/**
 * Moves the decisions about one movement to the copy that now counts, and asks the user if it was cancelled.
 * @param decisions - Decisions to update.
 * @param group - Copies of the movement.
 */
function moveDecisions(decisions: Decisions, group: NewCopies): void {
  const { copies, older, kept } = group
  const previous = chooseCopy(older) ?? kept
  const others = decisions.splits[previous.id] ?? []
  const edits = [1, ...others.map((_, index) => index + 2)].map((part) => decisions.edits[partId(previous.id, part)] ?? EMPTY_EDIT)
  if (mustAskAgain(copies, older, edits)) {
    replaceDecisions(decisions, previous, kept, edits.map(askAgain))
    return
  }
  if (kept === previous) return
  const canStayLocked = findStatus(kept) === 'approved' && previous.movement.amount === kept.movement.amount
  replaceDecisions(
    decisions,
    previous,
    kept,
    edits.map((edit) => carryOver(edit, canStayLocked)),
  )
}

/**
 * Takes the decisions away from a row, and gives them to the one that now counts.
 * @param decisions - Decisions to update.
 * @param previous - Row that counted before.
 * @param kept - Row that counts now. It can be the same.
 * @param edits - New decisions of each part.
 */
function replaceDecisions(decisions: Decisions, previous: FileRow, kept: FileRow, edits: readonly Edit[]): void {
  const others = decisions.splits[previous.id] ?? []
  // A split of another total can be impossible. Its other parts go away with it
  const fits = canSplit(kept.movement.amount, others)
  delete decisions.splits[previous.id]
  if (fits) decisions.splits[kept.id] = others
  for (const index of edits.keys()) delete decisions.edits[partId(previous.id, index + 1)]
  for (const [index, edit] of edits.slice(0, fits ? undefined : 1).entries()) if (!isSameEdit(edit, EMPTY_EDIT)) decisions.edits[partId(kept.id, index + 1)] = edit
}

/**
 * Tells whether the new file is the first one that says a payment was cancelled, or approved, after the others or the user said the opposite.
 * @param copies - All the copies of a movement.
 * @param older - The ones that were already there.
 * @param edits - Decisions about each part of it.
 */
function mustAskAgain(copies: readonly FileRow[], older: readonly FileRow[], edits: readonly Edit[]): boolean {
  /** Looks for a status in some copies. */
  const has = (rows: readonly FileRow[], status: string) => rows.some(({ movement }) => movement.status === status)
  /** Looks for both statuses. */
  const disagree = (rows: readonly FileRow[]) => has(rows, 'Approvato') && has(rows, 'Annullato')
  const isFirstCancelled = has(copies, 'Annullato') && !has(older, 'Annullato')
  return (disagree(copies) && !disagree(older)) || (isFirstCancelled && edits.some(({ lock }) => lock?.reason === null))
}

/**
 * Puts a movement in front of the user again. One excluded by hand stays excluded, because being cancelled is one more reason.
 * @param edit - Decisions until now.
 */
function askAgain(edit: Edit): Edit {
  return { ...edit, exclusion: edit.exclusion === 'exclude' ? 'exclude' : 'ask', lock: null }
}

/**
 * Adapts the decisions to another row with another status.
 * @param edit - Decisions until now.
 * @param canStayLocked - The new row is approved and has the same amount.
 */
function carryOver(edit: Edit, canStayLocked: boolean): Edit {
  return {
    ...edit,
    // The user recovered a waiting payment: that says nothing about one that is approved or cancelled
    exclusion: edit.exclusion === 'recover' ? null : edit.exclusion,
    // One that was locked as excluded because it was waiting would never be seen again
    lock: canStayLocked && edit.lock?.reason === null ? edit.lock : null,
  }
}
