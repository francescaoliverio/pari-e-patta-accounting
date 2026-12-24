import { findDuplicates } from './duplicates.ts'
import { findExclusion, type ExclusionOptions, type ExclusionReason } from './exclusions.ts'
import { isKnownKind } from './kinds.ts'
import { listRows, type FileRow } from './movement.ts'
import type { Answers, Row } from './row.ts'
import { findRule, type Rule } from './rules.ts'
import { EMPTY_EDIT, type Edit, type Session } from './session.ts'

/**
 * Works out the answers and the state of every movement: first what the user decided, then the exclusions and the rules.
 * @param session - Current session.
 */
export function listSessionRows(session: Session): Row[] {
  const fileRows = listRows(session.files)
  const duplicates = findDuplicates(fileRows)
  const { settings, rules, edits } = session
  const options: ExclusionOptions = { names: settings ? [...settings.people.F, ...settings.people.M] : [], texts: settings?.excludedTexts ?? [] }
  return fileRows.map((row) => {
    const edit = edits[row.id] ?? EMPTY_EDIT
    const answers = answerRow(row, edit, rules)
    const reason = decideExclusion(edit, () => (duplicates.has(row.id) ? 'duplicate' : findExclusion(row, options)))
    if (reason !== null) return { ...row, answers, state: 'excluded', reason }
    const isComplete = answers.name !== '' && answers.category !== '' && answers.owner !== null
    return { ...row, answers, state: isComplete ? 'ready' : 'review', reason: null }
  })
}

/**
 * Chooses between the decision of the user and the automatic one.
 * @param edit - Decisions of the user.
 * @param findReason - Looks for the automatic reason.
 */
function decideExclusion(edit: Edit, findReason: () => ExclusionReason | null): ExclusionReason | null {
  if (edit.exclusion === 'exclude') return 'by-hand'
  return edit.exclusion === 'recover' ? null : findReason()
}

/**
 * Fills the answers, taking each one from the user or from the rule.
 * @param row - Movement to answer.
 * @param edit - Decisions of the user.
 * @param rules - Rules in order of importance.
 */
function answerRow(row: FileRow, edit: Edit, rules: readonly Rule[]): Answers {
  // Something never seen before cannot become ready by itself, so no rule is used
  const rule = isKnownKind(row) ? findRule(row.movement.name, rules) : null
  // Without a rule the name in the file is good enough. A rule without a name asks for it
  const suggested = rule ?? { name: row.movement.name, category: null, owner: null }
  return { name: edit.name ?? suggested.name ?? '', category: edit.category ?? suggested.category ?? '', owner: edit.owner ?? suggested.owner, note: edit.note }
}
