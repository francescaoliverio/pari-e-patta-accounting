import { useId, useRef, useState } from 'react'
import { listCategories } from '../../core/categories.ts'
import { findEntry, findSavedState, isSameRecognition, type Default, type Recognition } from '../../core/names.ts'
import { OWNERS } from '../../core/owner.ts'
import { countTaken, resolveName } from '../../core/session-names.ts'
import type { Session } from '../../core/session.ts'
import { isSameText, normalizeText } from '../../core/text.ts'
import { Dialog } from '../controls/Dialog.tsx'
import { IconButton } from '../controls/IconButton.tsx'
import { MainButton } from '../controls/MainButton.tsx'
import { CategoryOptions, OwnerOptions } from '../controls/Options.tsx'
import { TextField } from '../controls/TextField.tsx'
import { showCount, type Message } from '../labels.ts'
import styles from './NameDialog.module.css'
import type { MovementActions } from './useMovementActions.ts'

type Props = { name: string; session: Session; actions: MovementActions; message: Message; onClose: () => void }

/** Dialog of a name: its default, and the texts it is recognized by. Each change applies at once, and can be undone. */
export function NameDialog({ name, session, actions, message, onClose }: Props) {
  const entry = findEntry(session.names, name)
  const saved = findSavedState(entry)
  return (
    <Dialog title={name} message={message} onClose={onClose}>
      <NameField name={name} session={session} actions={actions} />
      <DefaultFields name={name} current={entry ?? NO_DEFAULT} categories={listCategories(session)} actions={actions} />
      <Texts name={name} session={session} texts={entry?.recognizedBy ?? []} actions={actions} />
      <div className={styles.end}>
        <MainButton icon={saved === 'none' ? 'bookmark' : 'bookmarkFilled'} isQuiet={saved === 'same'} onClick={() => actions.toggleSaved(name, saved)}>
          {saved === 'same' ? 'Saved. Press to forget it' : 'Save for the next times'}
        </MainButton>
      </div>
    </Dialog>
  )
}

/** Field to rename the group. While the user writes, it says if the name is already of another group. */
function NameField({ name, session, actions }: Pick<Props, 'name' | 'session' | 'actions'>) {
  const id = useId()
  const [draft, setDraft] = useState<string | null>(null)
  const target = draft === null || isSameText(draft, name) ? null : resolveName(session, draft)
  return (
    <div className={styles.block}>
      <div className={styles.name}>
        <label htmlFor={id}>Name</label>
        <TextField id={id} value={name} onCommit={(text) => actions.rename(name, text)} onDraft={setDraft} />
      </div>
      <p aria-live="polite" className={styles.hint}>
        {target?.isUsed && `Joins the group ${target.name}, which keeps its default.`}
      </p>
    </div>
  )
}

const NO_DEFAULT: Default = { category: null, owner: null, exclude: false }

/** Fields of the default. "Ask me" means no default. */
function DefaultFields({ name, current, categories, actions }: Pick<Props, 'name' | 'actions'> & { current: Default; categories: readonly string[] }) {
  /** Changes a part of the default. */
  const set = (changes: Partial<Default>, message: string) => actions.change({ type: 'setDefault', name, changes }, message)
  return (
    <div className={styles.block}>
      <h3>Default for its movements</h3>
      <div className={styles.fields}>
        <label className={styles.field}>
          Category
          <select value={current.category ?? ''} onChange={(event) => set({ category: event.currentTarget.value || null }, 'Default category changed.')}>
            <CategoryOptions categories={categories} empty="Ask me" />
          </select>
        </label>
        <label className={styles.field}>
          For
          <select value={current.owner ?? ''} onChange={(event) => set({ owner: OWNERS.find((owner) => owner === event.currentTarget.value) ?? null }, 'Default “For” changed.')}>
            <OwnerOptions empty="Ask me" />
          </select>
        </label>
        <label className={styles.field}>
          <input
            type="checkbox"
            checked={current.exclude}
            onChange={({ currentTarget }) =>
              set({ exclude: currentTarget.checked }, currentTarget.checked ? 'Its movements are excluded. Save it to exclude them the next times too.' : 'Its movements are no longer excluded.')
            }
          />
          Exclude
        </label>
      </div>
    </div>
  )
}

const KINDS = [
  { match: 'contains', icon: 'contains', label: 'Contains', field: 'Text that contains', hint: 'A part of the text' },
  { match: 'exact', icon: 'is', label: 'Is', field: 'Text that is', hint: 'The whole text' },
] as const

const PLACES = [
  { value: 'name', label: 'in the name', shown: '' },
  { value: 'type', label: 'in the type', shown: ' in the type' },
  { value: 'anywhere', label: 'anywhere', shown: ' anywhere' },
] as const

/** Says what a text looks for, such as `contains “rent” anywhere`. */
function describeRecognition(recognition: Recognition): string {
  const { match, text } = recognition
  const place = PLACES.find(({ value }) => value === recognition.in)
  return `${match === 'exact' ? 'is' : 'contains'} “${text}”${place?.shown ?? ''}`
}

/** Texts of the bank files a name is recognized by, with a field to add another. */
function Texts({ name, session, texts, actions }: Pick<Props, 'name' | 'session' | 'actions'> & { texts: readonly Recognition[] }) {
  const [kind, setKind] = useState<(typeof KINDS)[number]>(KINDS[0])
  const [place, setPlace] = useState<(typeof PLACES)[number]['value']>('name')
  const [text, setText] = useState('')
  const field = useRef<HTMLInputElement>(null)
  const recognition: Recognition = { match: kind.match, ...(place !== 'name' && { in: place }), text: normalizeText(text) }
  const isEmpty = recognition.text === ''

  /** Adds the text that is in the field. */
  const add = () => {
    if (isEmpty) return
    actions.change({ type: 'addText', name, text: recognition }, `${name} is recognized when a movement ${describeRecognition(recognition)}.`)
    setText('')
    field.current?.focus()
  }

  return (
    <div className={styles.block}>
      <h3>Recognized by</h3>
      {texts.length > 0 && (
        <ul className={styles.texts}>
          {texts.map((known) => (
            <li key={describeRecognition(known)} className={styles.text}>
              {describeRecognition(known)}
              <IconButton
                icon="close"
                iconSize={14}
                label={`Stop recognizing ${known.text}`}
                onClick={() => {
                  actions.change({ type: 'removeText', name, text: known }, `“${known.text}” removed.`)
                  // The button goes away with its text
                  field.current?.focus()
                }}
              />
            </li>
          ))}
        </ul>
      )}
      <fieldset className={`field-group ${styles.add}`} aria-label="Add a text to recognize">
        {KINDS.map((option) => (
          <IconButton key={option.match} icon={option.icon} iconSize={18} label={option.label} aria-pressed={kind === option} onClick={() => setKind(option)} />
        ))}
        <select aria-label="Where to look" value={place} onChange={({ currentTarget }) => setPlace(PLACES.find(({ value }) => value === currentTarget.value)?.value ?? 'name')}>
          {PLACES.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <input
          ref={field}
          type="text"
          aria-label={kind.field}
          placeholder={kind.hint}
          value={text}
          onChange={(event) => setText(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') add()
          }}
        />
        <IconButton icon="plus" iconSize={18} label="Add" isDisabled={isEmpty} onClick={add} />
      </fieldset>
      <p aria-live="polite" className={styles.hint}>
        {isEmpty ? place === 'type' && describeTypes(session) : describeText(session, name, recognition)}
      </p>
    </div>
  )
}

/** Lists the types that are in the files, because a movement does not show its own when it has a name. */
function describeTypes({ files }: Session): string {
  const types = new Set(files.flatMap(({ movements }) => movements.map(({ type }) => type)))
  return types.size > 0 ? `Types in these files: ${[...types].toSorted().join(', ')}.` : ''
}

/** Says what a text would do, before it is added. */
function describeText(session: Session, name: string, recognition: Recognition): string {
  const owner = session.names.find(({ recognizedBy }) => recognizedBy.some((other) => isSameRecognition(other, recognition)))
  if (owner && isSameText(owner.name, name)) return 'It is already here.'
  const taken = `Takes ${showCount(countTaken(session, recognition), 'movement')} in these files.`
  return owner ? `${taken} Now it is a text of ${owner.name}.` : taken
}
