import { useMemo, useState } from 'react'
import { checkBalance } from '../../core/balance.ts'
import type { FileRow, SourceFile } from '../../core/movement.ts'
import type { Letters } from '../../core/owner.ts'
import type { Row } from '../../core/row.ts'
import { findUnmatchedTransfers } from '../../core/transfers.ts'
import { Icon } from '../controls/icons/Icon.tsx'
import { SOURCE_IDS, SOURCES } from '../../core/sources/sources.ts'
import { showAmount, showCount, showDay } from '../labels.ts'
import { useLetters } from '../letters.ts'
import styles from './BalanceChecks.module.css'

type Check = { file: SourceFile; balance: ReturnType<typeof checkBalance> }

/** Strip with the checks on the files. It is tangerine and open when something is wrong, until the user closes it. The period and the filters never change it. */
export function BalanceChecks({ files, rows }: { files: readonly SourceFile[]; rows: readonly Row[] }) {
  const checks = useMemo(() => files.map((file): Check => ({ file, balance: checkBalance(file) })), [files])
  const problems = describeProblems(checks, rows)
  const [choice, setChoice] = useState<{ problems: string; isOpen: boolean } | null>(null)
  const isOpen = choice?.problems === problems ? choice.isOpen : problems !== ''
  return (
    <details
      className={`${styles.strip} ${problems === '' ? styles.match : styles.wrong}`}
      open={isOpen}
      onToggle={(event) => {
        const { open } = event.currentTarget
        if (open !== isOpen) setChoice({ problems, isOpen: open })
      }}
    >
      <summary className={styles.title}>
        <Icon name="caret" size={16} />
        {problems === '' ? 'Balances match' : problems}
        {problems !== '' && <Icon name="warning" size={18} />}
      </summary>
      <div className={styles.details}>
        <Balances checks={checks} />
        <div className={styles.lists}>
          <Unreadable files={files} />
          <Unmatched rows={rows} files={files} />
        </div>
      </div>
    </details>
  )
}

/** Writes what is wrong in one line, or nothing. */
function describeProblems(checks: readonly Check[], rows: readonly Row[]): string {
  const wrong = checks.filter(({ balance }) => balance && balance.difference !== 0).length
  const missing = checks.filter(({ balance }) => !balance).length
  const unreadable = checks.reduce((total, { file }) => total + file.unreadable.length, 0)
  const disputed = rows.filter(({ isDisputed, part }) => isDisputed && part === 1).length
  const problems = [
    wrong > 0 && `${showCount(wrong, 'balance')} ${wrong === 1 ? 'does' : 'do'} not match`,
    missing > 0 && `${showCount(missing, 'balance')} cannot be checked`,
    unreadable > 0 && showCount(unreadable, 'unreadable row'),
    disputed > 0 && `${showCount(disputed, 'payment')} approved in a file and cancelled in another`,
  ].filter((problem) => problem !== false)
  return problems.join(', ')
}

/** Opening balance, movements and closing balance of each file. */
function Balances({ checks }: { checks: readonly Check[] }) {
  const letters = useLetters()
  return (
    <div>
      <table className={styles.table} aria-label="Balances">
        <thead>
          <tr>
            <th scope="col">Account</th>
            <th scope="col">Opening</th>
            <th scope="col">Moved</th>
            <th scope="col">Closing</th>
            <th scope="col">Match</th>
          </tr>
        </thead>
        <tbody>
          {checks.map(({ file, balance }) => {
            const { holder, source, id, name } = file
            // Two exports of the same account have the same words, so the name of the file tells them apart
            const isAlone = checks.filter((other) => other.file.holder === holder && other.file.source === source).length === 1
            return (
              <tr key={id}>
                <th scope="row">
                  {letters[holder]} {SOURCES[source].label}
                  {!isAlone && <span className={styles.more}>{name}</span>}
                </th>
                {balance ? (
                  <>
                    <td>{showAmount(balance.opening)}</td>
                    <td>{showAmount(balance.moved)}</td>
                    <td>{showAmount(balance.closing)}</td>
                    <td>{balance.difference === 0 ? <Matches /> : <strong>No, {showAmount(balance.difference)}</strong>}</td>
                  </>
                ) : (
                  <td colSpan={4}>The file does not say its balance.</td>
                )}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

/** Tick for a balance that matches. */
function Matches() {
  return (
    <>
      <Icon name="check" size={18} />
      <span className="visually-hidden">Yes</span>
    </>
  )
}

/** Rows that are missing from the list below, because they could not be read. */
function Unreadable({ files }: { files: readonly SourceFile[] }) {
  const rows = files.flatMap(({ id, name, unreadable }) => unreadable.map((row) => ({ ...row, id: `${id} ${row.line}`, name })))
  if (rows.length === 0) {
    return (
      <p>
        <strong>No unreadable rows</strong>
      </p>
    )
  }
  return (
    <div>
      <strong>{showCount(rows.length, 'unreadable row')}</strong>
      <ul>
        {rows.map(({ id, name, line, reason, text }) => (
          <li key={id}>
            {name}, line {line}: {reason}. {text}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Transfers between the accounts of the same person with only one side in the files. */
function Unmatched({ rows, files }: { rows: readonly Row[]; files: readonly SourceFile[] }) {
  const letters = useLetters()
  const unmatched = useMemo(
    () =>
      findUnmatchedTransfers(
        rows.filter(({ reason, part }) => reason !== 'duplicate' && part === 1),
        files,
      ),
    [rows, files],
  )
  if (unmatched.length === 0) return null
  return (
    <div>
      <strong>{unmatched.length === 1 ? '1 transfer' : `${unmatched.length} transfers`} without a match</strong>
      <ul>
        {unmatched.map((row) => (
          <li key={row.id}>{describeTransfer(row, letters)}</li>
        ))}
      </ul>
    </div>
  )
}

/** Says where the money of a transfer went, and which side is missing. */
function describeTransfer({ file, movement }: FileRow, letters: Letters): string {
  const { label } = SOURCES[file.source]
  const others = SOURCE_IDS.filter((source) => source !== file.source).map((source) => SOURCES[source].label)
  const [from, to] = movement.amount < 0 ? [label, others.join(' or ')] : [others.join(' or '), label]
  return `${showDay(movement.date)}, ${letters[file.holder]}, from ${from} to ${to}, ${showAmount(Math.abs(movement.amount))}. The ${others.join(' or ')} side is not in the files.`
}
