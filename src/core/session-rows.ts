import { findDuplicates } from './duplicates.ts'
import { EMPTY_EDIT } from './edits.ts'
import { findExclusion, type ExclusionOptions, type ExclusionReason } from './exclusions.ts'
import { isKnownKind, isKnownStatus } from './kinds.ts'
import { listRows, type FileRow } from './movement.ts'
import { createNameFinder, isRecognized, normalizeTexts, type NameEntry } from './names.ts'
import type { Answers, Row, RowState } from './row.ts'
import type { Edit, Session } from './session.ts'
import { listParts, partId } from './splits.ts'
import { normalizeText } from './text.ts'

/** A movement or a part of it, before its answers are worked out. */
type Part = Pick<Row, 'id' | 'movementId' | 'part' | 'parts' | 'amount'> & { row: FileRow; edit: Edit }

/**
 * Works out the answers and the state of every movement, or of each of its parts: first what the user decided, then the exclusions and the default of the name.
 * @param session - Current session.
 */
export function listSessionRows(session: Session): Row[] {
  const { settings, names } = session
  const fileRows = listRows(session.files)
  const duplicates = findDuplicates(fileRows)
  const options: ExclusionOptions = { names: settings ? [...settings.people.F, ...settings.people.M] : [], texts: settings?.excludedTexts ?? [] }
  const entries = new Map(names.map((entry) => [normalizeText(entry.name), entry]))
  const nameOf = createNaming(names)
  return fileRows
    .flatMap((row) => splitRow(row, session))
    .map(({ row, edit, ...part }) => {
      const name = nameOf(row, edit)
      const entry = entries.get(normalizeText(name)) ?? null
      const automatic = duplicates.has(row.id) ? 'duplicate' : findExclusion(row, options)
      const reason = decideExclusion(row, edit, automatic ?? (entry?.exclude ? 'by-default' : null))
      const answers = answerRow(row, edit, name, entry)
      const isDisputed = edit.exclusion === 'ask' && reason === null
      return { ...row, ...part, answers, reason, isLocked: edit.lock !== null, isDisputed, state: findState(answers, reason, edit, isDisputed) }
    })
}

/**
 * Tells whether the user can recover an excluded movement. A copy with the same Satispay id is surely the same movement, and would be counted twice.
 * @param row - Movement to recover.
 * @param reason - Why it is excluded.
 */
export function canRecover(row: FileRow, reason: ExclusionReason | null): boolean {
  return reason !== 'duplicate' || row.movement.externalId === null
}

/**
 * Lists the parts of a movement with their decisions. A movement that is not split has one part.
 * @param row - Movement of a file.
 * @param session - Current session.
 */
function splitRow(row: FileRow, session: Session): Part[] {
  const { edits, splits } = session
  const amounts = listParts(row.movement.amount, splits[row.id] ?? [])
  return amounts.map((amount, index) => {
    const id = partId(row.id, index + 1)
    return { row, edit: edits[id] ?? EMPTY_EDIT, id, movementId: row.id, part: index + 1, parts: amounts.length, amount }
  })
}

/**
 * Prepares the choice of the name: the one given to the movement, then the one that recognizes its text, then the text itself. The same name is written always in the same way, because it is one group and one name in the sheet.
 * @param names - Names in use.
 */
function createNaming(names: readonly NameEntry[]): (row: FileRow, edit: Edit) => string {
  const find = createNameFinder(names)
  const spellings = new Map(names.map(({ name }) => [normalizeText(name), name]))
  return ({ movement }, edit) => {
    const name = edit.name ?? find(movement)?.name ?? movement.name
    const key = normalizeText(name)
    const spelling = spellings.get(key)
    if (spelling === undefined) spellings.set(key, name)
    return spelling ?? name
  }
}

/**
 * Chooses between the decision of the user and the automatic one.
 * @param row - Movement to exclude or not.
 * @param edit - Decisions of the user.
 * @param automatic - Reason found without the user.
 */
function decideExclusion(row: FileRow, edit: Edit, automatic: ExclusionReason | null): ExclusionReason | null {
  if (!canRecover(row, automatic)) return automatic
  if (edit.lock) return edit.lock.reason
  if (edit.exclusion === 'exclude') return 'by-hand'
  if (edit.exclusion === 'recover') return null
  // The files disagree on whether it was cancelled, so that alone cannot exclude it
  return edit.exclusion === 'ask' && automatic === 'not-approved' ? null : automatic
}

/**
 * Fills the answers, taking each one from the user or from the default of the name.
 * @param row - Movement to answer.
 * @param edit - Decisions of the user.
 * @param name - Name of the movement.
 * @param entry - What is known about the name.
 */
function answerRow(row: FileRow, edit: Edit, name: string, entry: NameEntry | null): Answers {
  // A locked movement has its own answers. Something never seen before cannot become ready by itself
  const base = edit.lock || !(isKnownKind(row) || hasRuleForType(row, entry)) ? null : entry
  return { name, category: edit.category ?? base?.category ?? '', owner: edit.owner ?? base?.owner ?? null, note: edit.note }
}

/**
 * Tells whether the user wrote a rule for the type of a movement, so it does not matter if the app does not know it.
 * @param row - Movement to answer.
 * @param entry - What is known about its name.
 */
function hasRuleForType(row: FileRow, entry: NameEntry | null): boolean {
  if (!entry || !isKnownStatus(row)) return false
  const texts = normalizeTexts(row.movement)
  return entry.recognizedBy.some((recognition) => recognition.in === 'type' && isRecognized(texts, recognition))
}

/**
 * Works out the state of a movement.
 * @param answers - Answers of the movement.
 * @param reason - Why it is excluded, if it is.
 * @param edit - Decisions of the user.
 * @param isDisputed - The user must say whether it was cancelled.
 */
function findState(answers: Answers, reason: ExclusionReason | null, edit: Edit, isDisputed: boolean): RowState {
  const { name, category, owner } = answers
  if (reason !== null) return 'excluded'
  if (edit.lock) return 'done'
  return name !== '' && category !== '' && owner !== null && !isDisputed ? 'ready' : 'review'
}
