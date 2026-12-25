import type { SourceFacts } from '../../core/sources/source.ts'
import { SOURCE_IDS, SOURCES } from '../../core/sources/sources.ts'
import { Dialog } from '../controls/Dialog.tsx'
import { SOURCE_NAMES } from '../labels.ts'
import styles from './FileHelp.module.css'

/** Dialog that says which files the app reads, with an invented movement of each kind. */
export function FileHelp({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="Files you can add" isText onClose={onClose}>
      <p>
        Add the files as you download them from {SOURCE_NAMES}. The name of the file does not matter, and you can add more than one. Do not save them with another program first: it can change the days
        and the amounts.
      </p>
      {SOURCE_IDS.map((source) => (
        <Example key={source} facts={SOURCES[source]} />
      ))}
      <p>Settings and rules are in a file made by this app. If you do not have one, press “View and change” in their card and write the first ones there.</p>
    </Dialog>
  )
}

/** The columns of a file, each with a value of an invented movement. */
function Example({ facts }: { facts: SourceFacts }) {
  const { label, fileType, hint, example } = facts
  return (
    <section className={styles.example}>
      <h3>
        {label} ({fileType})
      </h3>
      <p>{hint}</p>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Column</th>
            <th scope="col">Example</th>
          </tr>
        </thead>
        <tbody lang="it">
          {example.map(({ column, value }) => (
            <tr key={column}>
              <th scope="row">{column}</th>
              <td>{value || <span lang="en">empty</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
