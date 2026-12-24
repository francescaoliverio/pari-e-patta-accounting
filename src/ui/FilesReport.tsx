import { checkBalance } from '../core/balance.ts'
import { formatDay } from '../core/day.ts'
import type { SourceFile } from '../core/movement.ts'
import type { Row } from '../core/row.ts'
import { summarizeAccounts } from '../core/summary.ts'
import { findUnmatchedTransfers } from '../core/transfers.ts'
import { REASON_LABELS, showAmount, showCount, SOURCE_LABELS } from './labels.ts'

/** Shows what was read from each file, and the checks on all of them. */
export function FilesReport({ files, rows }: { files: readonly SourceFile[]; rows: readonly Row[] }) {
  const unmatched = findUnmatchedTransfers(
    rows.filter(({ reason, part }) => reason !== 'duplicate' && part === 1),
    files,
  )
  return (
    <section>
      <h2>Checks</h2>
      <ul>
        {files.map((file) => (
          <li key={file.id}>
            <FileReport file={file} />
          </li>
        ))}
      </ul>
      <AccountTotals rows={rows} />
      <h3>Transfers between bank and Satispay found in one account only: {unmatched.length}</h3>
      {unmatched.length > 0 && <p>It can be normal: the other file may be missing, or start or end a few days away.</p>}
      <ul>
        {unmatched.map(({ id, file, movement }) => (
          <li key={id}>
            {formatDay(movement.date)}, {file.holder} {SOURCE_LABELS[file.source]}, {showAmount(movement.amount)}
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Shows counts, balance and unreadable rows of a file. */
function FileReport({ file }: { file: SourceFile }) {
  const { name, holder, source, movements, balanceRows, unreadable } = file
  return (
    <>
      <p>
        <strong>{name}</strong> ({SOURCE_LABELS[source]} of {holder}): {showCount(movements.length, 'movement')}, {showCount(balanceRows.length, 'balance row')},{' '}
        {showCount(unreadable.length, 'unreadable row')}. {describeBalance(file)}
      </p>
      {unreadable.length > 0 && (
        <ul>
          {unreadable.map(({ line, reason, text }) => (
            <li key={line}>
              {name}, line {line}: {reason}. <code>{text}</code>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

/** Shows where the money of each account went. */
function AccountTotals({ rows }: { rows: readonly Row[] }) {
  return (
    <table>
      <caption>Totals by account</caption>
      <thead>
        <tr>
          <th scope="col">Account</th>
          <th scope="col">Money in</th>
          <th scope="col">Money out</th>
          <th scope="col">Excluded</th>
        </tr>
      </thead>
      <tbody>
        {summarizeAccounts(rows).map(({ holder, source, moneyIn, moneyOut, excluded }) => (
          <tr key={`${holder} ${source}`}>
            <th scope="row">
              {holder} {SOURCE_LABELS[source]}
            </th>
            <td>
              {showAmount(moneyIn.cents)} ({moneyIn.count})
            </td>
            <td>
              {showAmount(moneyOut.cents)} ({moneyOut.count})
            </td>
            <td>
              <ul>
                {[...excluded].map(([reason, { count, cents }]) => (
                  <li key={reason}>
                    {REASON_LABELS[reason]}: {showAmount(cents)} ({count})
                  </li>
                ))}
              </ul>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/**
 * Says in words whether the balance of a file matches.
 * @param file - Imported file.
 */
function describeBalance(file: SourceFile): string {
  const check = checkBalance(file)
  if (!check) return 'The balance cannot be checked, because the file does not have it.'
  const { opening, moved, closing, difference } = check
  const facts = `${showAmount(opening)} at the start, ${showAmount(moved)} moved, ${showAmount(closing)} at the end`
  return difference === 0 ? `The balance matches: ${facts}.` : `The balance does not match, the difference is ${showAmount(difference)}: ${facts}.`
}
