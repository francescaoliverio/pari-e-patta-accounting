import { useState } from 'react'
import { checkBalance } from '../../core/balance.ts'
import type { Person, SourceFile } from '../../core/movement.ts'
import { findCoverage } from '../../core/period.ts'
import { SOURCE_IDS, SOURCES } from '../../core/sources/sources.ts'
import { IconButton } from '../controls/IconButton.tsx'
import { Icon } from '../controls/icons/Icon.tsx'
import { Tag } from '../controls/Tag.tsx'
import { showAmount, showCount, showDay, SOURCE_NAMES } from '../labels.ts'
import { FileHelp } from './FileHelp.tsx'
import styles from './PersonFiles.module.css'
import type { RefusedFile } from './useFileActions.ts'

type Props = {
  holder: Person
  /** How to call the two people. */
  names: Readonly<Record<Person, string>>
  files: readonly SourceFile[]
  /** Files that look like the same export, imported for both people. */
  shared: readonly (readonly [SourceFile, SourceFile])[]
  refused: readonly RefusedFile[]
  onImport: (files: File[], holder: Person) => void
}

/** Area for the bank files of one person, with what was found in each one. */
export function PersonFiles({ holder, names, files, shared, refused, onImport }: Props) {
  const name = names[holder]
  const [isHelpOpen, setIsHelpOpen] = useState(false)
  return (
    <section className={styles.person} aria-label={`Files of ${name}`}>
      <div className={styles.heading}>
        <h2 className={styles.letter}>{name}</h2>
        <IconButton icon="review" iconSize={24} label={`Which files to add for ${name}`} onClick={() => setIsHelpOpen(true)} />
      </div>
      <label className={styles.drop}>
        <input
          type="file"
          multiple
          accept={SOURCE_IDS.map((source) => SOURCES[source].fileType).join()}
          aria-label={`Add bank files of ${name}`}
          onChange={(event) => {
            onImport([...(event.currentTarget.files ?? [])], holder)
            // Otherwise choosing the same file again, after correcting it, would do nothing
            event.currentTarget.value = ''
          }}
        />
        <Icon name="upload" size={28} />
        <span>Drop {SOURCE_NAMES} files here, or choose them</span>
      </label>
      <ul>
        {files.map((file) => (
          <ImportedFile key={file.id} file={file} names={names} twin={shared.find((pair) => pair.includes(file))?.find((other) => other !== file)} />
        ))}
        {refused.map(({ name: fileName, problems }, index) => (
          // oxlint-disable-next-line react/no-array-index-key -- the same file can be refused twice
          <li key={`${fileName} ${index}`} className={styles.file}>
            <div className={styles.facts}>
              <span className={styles.name}>{fileName}</span>
              <Tag kind="warning">Not imported</Tag>
            </div>
            {problems.map((problem) => (
              <p key={problem} className={styles.problem}>
                {problem}
              </p>
            ))}
          </li>
        ))}
      </ul>
      {isHelpOpen && <FileHelp onClose={() => setIsHelpOpen(false)} />}
    </section>
  )
}

/** What was found in a file: days, movements, balance, and the rows that could not be read. */
function ImportedFile({ file, names, twin }: Pick<Props, 'names'> & { file: SourceFile; twin: SourceFile | undefined }) {
  const { from, to } = findCoverage([file])
  return (
    <li className={styles.file}>
      <div className={styles.facts}>
        <span className={styles.name}>{file.name}</span>
        {from && to && (
          <span>
            {showDay(from)} to {showDay(to)}
          </span>
        )}
        <span>{showCount(file.movements.length, 'movement')}</span>
        <BalanceTag file={file} />
        {twin && <Tag kind="warning">{`Same as a file of ${names[twin.holder]}`}</Tag>}
      </div>
      {twin && <p className={styles.problem}>Its movements are counted for both people. If it was a mistake, press Undo and add it to the right person.</p>}
      {file.unreadable.length > 0 && <UnreadableRows file={file} />}
    </li>
  )
}

/** Says whether the balance written in the file agrees with its movements. */
function BalanceTag({ file }: { file: SourceFile }) {
  const difference = checkBalance(file)?.difference ?? null
  if (difference === null) return <Tag kind="warning">No balance to check</Tag>
  if (difference === 0) return <Tag kind="match">Balance matches</Tag>
  return <Tag kind="warning">{`Balance does not match, ${showAmount(difference)}`}</Tag>
}

/** Rows that could not be read, open from the start because they need a look. */
function UnreadableRows({ file }: { file: SourceFile }) {
  return (
    <details open className={styles.problem}>
      <summary>
        <strong>{showCount(file.unreadable.length, 'unreadable row')}</strong>
      </summary>
      <ul>
        {file.unreadable.map(({ line, reason, text }) => (
          <li key={line}>
            Line {line}: {reason}. {text}
          </li>
        ))}
      </ul>
    </details>
  )
}
