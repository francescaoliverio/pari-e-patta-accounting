import type { ExclusionReason } from './exclusions.ts'
import type { FileRow } from './movement.ts'
import type { Owner } from './rules.ts'

/** What goes in the sheet for a movement. An empty text or `null` means that the answer is missing. */
export type Answers = { name: string; category: string; owner: Owner | null; note: string }

/** A movement with its answers. Only a ready one is exported, and only an excluded one has a reason. */
export type Row = FileRow & { answers: Answers; state: 'ready' | 'review' | 'excluded'; reason: ExclusionReason | null }
