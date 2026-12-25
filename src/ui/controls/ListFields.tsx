import { useId, useState } from 'react'
import { NotDownloaded } from './Dot.tsx'
import styles from './ListFields.module.css'

type Props<Key extends string> = {
  /** What to write in each field, one text for each line. */
  lists: readonly { key: Key; label: string; hint?: string; /** Different from the file of the user. */ isChanged?: boolean; lines: readonly string[] }[]
  /** Called when the user leaves a field, only if something was written, with a way to read what is in each one. When it says no, the fields keep what is written. */
  onSave: (read: (key: Key) => string[]) => boolean
}

/** Fields for lists that go together, with one text for each line. They are saved all at once, so a text can move from one to the other. Esc goes back to the saved list. */
export function ListFields<Key extends string>({ lists, onSave }: Props<Key>) {
  const id = useId()
  const [drafts, setDrafts] = useState<Partial<Record<Key, string>>>({})

  /** Saves what is written in all the fields. */
  const save = () => {
    if (Object.keys(drafts).length === 0) return
    /** Reads the texts of a field. */
    const read = (key: Key) => splitLines(drafts[key] ?? lists.find((list) => list.key === key)?.lines.join('\n') ?? '')
    if (onSave(read)) setDrafts({})
  }

  return (
    <div className={styles.fields}>
      {lists.map(({ key, label, hint, isChanged = false, lines }) => (
        <div key={key} className={styles.field}>
          <div className={styles.label}>
            <label htmlFor={`${id}-${key}`}>{label}</label>
            {isChanged && <NotDownloaded id={`${id}-${key}-state`} isShort />}
          </div>
          <textarea
            id={`${id}-${key}`}
            aria-describedby={`${id}-${key}-hint ${id}-${key}-state`}
            rows={3}
            spellCheck={false}
            value={drafts[key] ?? lines.join('\n')}
            onChange={({ currentTarget }) => setDrafts((current) => ({ ...current, [key]: currentTarget.value }))}
            onBlur={save}
            onKeyDown={(event) => {
              if (event.key === 'Escape') setDrafts((current) => ({ ...current, [key]: undefined }))
            }}
          />
          {hint && (
            <p id={`${id}-${key}-hint`} className={styles.hint}>
              {hint}
            </p>
          )}
        </div>
      ))}
    </div>
  )
}

/** Takes the texts from the lines of a field. Empty lines are only space. */
function splitLines(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '')
}
