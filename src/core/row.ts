import type { ExclusionReason } from './exclusions.ts'
import type { FileRow } from './movement.ts'
import type { Owner } from './owner.ts'

/** What goes in the sheet for a movement. An empty text or `null` means that the answer is missing. */
export type Answers = { name: string; category: string; owner: Owner | null; note: string }

/** To review: an answer is missing. Ready: complete, not checked yet. Done: checked and locked. */
export type RowState = 'review' | 'ready' | 'done' | 'excluded'

/** A movement, or one part of it, with its answers. Only a done one is exported, and only an excluded one has a reason. */
export type Row = FileRow & {
  /** Id of the whole movement. The first part has the same id. */
  movementId: string
  /** Position of this part, from 1, and how many there are. */
  part: number
  parts: number
  /** Cents of this part, or of the whole movement when it is not split. */
  amount: number
  answers: Answers
  state: RowState
  reason: ExclusionReason | null
  isLocked: boolean
  /** The files disagree: in one the payment is cancelled. The user must exclude it or keep it. */
  isDisputed: boolean
}
