/** A movement as the file describes it. What the user answers about it is kept elsewhere. */
export type Movement = {
  /** Line of the file, counted from 1 like editors and spreadsheets do. */
  line: number
  date: Temporal.PlainDate
  /** Day the bank recorded it, only for ING. */
  bookedOn: Temporal.PlainDate | null
  /** Shop or person. Empty when the file does not say it. */
  name: string
  /** Cents, negative when money goes out. */
  amount: number
  /** `CAUSALE` for ING, `Tipo` for Satispay. */
  type: string
  /** Only for Satispay. */
  status: string | null
  /** Note written by who made the transfer or the payment. */
  note: string
  /** Whole text of the bank, only for ING. */
  description: string
  /** Id given by Satispay. ING has none. */
  externalId: string | null
  /** Balance of the account after the movement, only for Satispay and not on every row. */
  balanceAfter: number | null
}

/** A row that holds the balance of the account before the first movement or after the last. */
export type BalanceRow = { line: number; kind: 'opening' | 'closing'; amount: number }

/** A row that could not be read, with its text so that nothing is lost. */
export type UnreadableRow = { line: number; reason: string; text: string }

/** Everything found in a file: every row is in exactly one of the lists. */
export type ImportedRows = { movements: Movement[]; balanceRows: BalanceRow[]; unreadable: UnreadableRow[] }

/** One of the two people. The letter used in the sheet is in the settings. */
export type Person = 'A' | 'B'

export type Source = 'ing' | 'satispay'

/** An imported file, with who owns the account. */
export type SourceFile = ImportedRows & { id: string; name: string; holder: Person; source: Source }

/** A movement with the file it comes from. The id is unique among all the files. */
export type FileRow = { id: string; file: SourceFile; movement: Movement }

/**
 * Lists the movements of all the files, in the order of the files.
 * @param files - Imported files.
 */
export function listRows(files: readonly SourceFile[]): FileRow[] {
  return files.flatMap((file) => file.movements.map((movement) => ({ id: `${file.id}:${movement.line}`, file, movement })))
}
