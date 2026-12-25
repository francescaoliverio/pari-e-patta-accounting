import type { ImportedRows, Movement } from '../movement.ts'

/** Whether the money of a movement really moved. */
export type Status = 'approved' | 'waiting' | 'cancelled'

/** Transfer between the bank and the other service of the same person: a top-up leaves the bank, a withdrawal goes back to it. */
export type OwnTransfer = 'top-up' | 'withdrawal'

/** A column of a file, with an invented value. */
export type ExampleCell = { column: string; value: string }

/** Two balances of a file, and the amounts that lead from one to the other. All in cents. */
export type BalanceFacts = { opening: number; closing: number; amounts: readonly number[] }

/** What the app must know about a bank or a service, besides how to read its file. */
export type SourceFacts = {
  /** Name shown on the page. */
  label: string
  /** End of the name of its files, such as `.csv`. */
  fileType: string
  /** How its file is made, for who wants to check that it is the right one. */
  hint: string
  /** One invented movement, as it is written in the file. */
  example: readonly ExampleCell[]
  /** Types that are surely an expense or an income. The others are for the user or for a rule to judge. */
  types: ReadonlySet<string>
  /** Types of the transfers that can be to or from a person. */
  personTypes: ReadonlySet<string>
  /** What each status means. `null` is the status of a file that has none. */
  statuses: ReadonlyMap<string | null, Status>
  /** Whether every movement has a status and an id of its own. */
  hasIds: boolean
  /** Says which transfer with the other account of the same person a movement is, or `null`. */
  findOwnTransfer: (movement: Movement) => OwnTransfer | null
  /** Reads the balances, or gives `null` when the file does not say them. */
  readBalance: (rows: ImportedRows) => BalanceFacts | null
}
