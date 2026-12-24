import type { SubmitEvent } from 'react'
import { readChoice } from '../core/json.ts'
import type { Person } from '../core/movement.ts'

type Props = {
  onImport: (files: File[], holder: Person) => void
  onSettings: (file: File) => void
  onRules: (file: File) => void
  onSession: (file: File) => void
}

/** Fields to choose the bank files with their owner, and the JSON files. */
export function ImportForm({ onImport, onSettings, onRules, onSession }: Props) {
  /** Reads the chosen files, then empties the fields for the files of the other person. */
  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const files = data.getAll('files').filter((file) => file instanceof File)
    onImport(files, readChoice(data.get('holder'), 'The owner of the account', ['F', 'M']))
    form.reset()
  }

  return (
    <section>
      <h2>Files</h2>
      <form onSubmit={handleSubmit}>
        <p>
          <label>
            ING (.csv) or Satispay (.xlsx) exports of one person <input type="file" name="files" accept=".csv,.xlsx" multiple required />
          </label>
        </p>
        <fieldset>
          <legend>Whose account is it?</legend>
          <label>
            <input type="radio" name="holder" value="F" required /> F
          </label>{' '}
          <label>
            <input type="radio" name="holder" value="M" required /> M
          </label>
        </fieldset>
        <button type="submit">Import</button>
      </form>
      <JsonField label="Settings (.json)" onChoose={onSettings} />
      <JsonField label="Rules (.json), also in the old format" onChoose={onRules} />
      <JsonField label="Saved session (.json), which replaces the current one" onChoose={onSession} />
    </section>
  )
}

/** Field that reads a JSON file as soon as it is chosen. */
function JsonField({ label, onChoose }: { label: string; onChoose: (file: File) => void }) {
  return (
    <p>
      <label>
        {label}{' '}
        <input
          type="file"
          accept=".json"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0]
            if (file) onChoose(file)
            // Otherwise choosing the same file again, after correcting it, would do nothing
            event.currentTarget.value = ''
          }}
        />
      </label>
    </p>
  )
}
