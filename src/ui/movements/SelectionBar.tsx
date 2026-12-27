import { useState, type KeyboardEvent } from 'react'
import { OWNERS } from '../../core/owner.ts'
import type { Row } from '../../core/row.ts'
import { countTaken, nameRows, resolveName } from '../../core/session-names.ts'
import { listSessionRows } from '../../core/session-rows.ts'
import type { Edit, Session, SessionAction } from '../../core/session.ts'
import { findSharedAnswers, type SharedAnswers } from '../../core/shared-answers.ts'
import { normalizeText } from '../../core/text.ts'
import { FOCUS_LINE } from '../controls/focus-group.ts'
import { IconButton } from '../controls/IconButton.tsx'
import { MainButton } from '../controls/MainButton.tsx'
import { CategoryOptions, OwnerOptions } from '../controls/Options.tsx'
import { showAmount, showCount, type Message } from '../labels.ts'
import { useLetters } from '../letters.ts'
import styles from './BottomBar.module.css'
import { describeLocked } from './useClipboard.ts'
import type { MovementActions } from './useMovementActions.ts'

type Props = {
  /** Selected movements, never empty. */
  picked: readonly Row[]
  session: Session
  search: string
  categories: readonly string[]
  actions: MovementActions
  /** Last thing that was said. */
  message: Message
  onClear: () => void
}

/** What to say after a change. */
type Done = string | ((movements: string) => string)

/** What the selected movements have in common, and what can be done to all of them at once. Each action is one step to undo. The selection stays while the answers are written, and ends when the movements are locked or excluded. */
export function SelectionBar({ picked, session, search, categories, actions, message, onClear }: Props) {
  // What was said before the selection is about something else
  const [firstNumber] = useState(message.number)
  const free = picked.filter(({ isLocked }) => !isLocked)
  const shared = findSharedAnswers(picked)
  const letters = useLetters()

  /** Applies an action to some of the movements, or says why it cannot. What was done comes after their number, or is a whole sentence with it. */
  const apply = (action: SessionAction & { ids: readonly string[] }, done: Done, otherwise: string) => {
    if (action.ids.length === 0) {
      actions.announce(otherwise)
      return
    }
    const movements = showCount(action.ids.length, 'movement')
    const sentence = typeof done === 'string' ? `${movements} ${done}.` : done(movements)
    actions.change(action, `${sentence}${action.type === 'lock' ? describeIncomplete(free) : describeLocked(picked)}`)
    if (action.type === 'lock' || (action.type === 'edit' && action.changes.exclusion)) onClear()
  }

  /** Changes an answer of the movements that are not locked. */
  const edit = (changes: Partial<Omit<Edit, 'lock'>>, done: Done, rows = free) => apply({ type: 'edit', ids: rows.map(({ id }) => id), changes }, done, 'There is nothing to change here.')

  const complete = free.filter(({ state }) => state !== 'review')
  return (
    <div className={styles.selection}>
      <p aria-live="polite" className={styles.count}>
        {showCount(picked.length, 'movement')} selected <span className={styles.sum}>{showAmount(picked.reduce((total, { amount }) => total + amount, 0))}</span>
      </p>
      <div className={styles.fields}>
        <NameForm picked={picked} shared={shared} session={session} search={search} actions={actions} />
        <select
          aria-label="Category for the selected movements"
          value={shared.category ?? ''}
          onKeyDown={openWithKeys}
          onChange={({ currentTarget: { value } }) => edit({ category: value }, value ? `changed to ${value}` : 'without a category of their own')}
        >
          <CategoryOptions categories={categories} empty={shared.category === undefined ? 'Several categories' : 'Category'} />
        </select>
        <select
          aria-label="For, for the selected movements"
          value={shared.owner ?? ''}
          onKeyDown={openWithKeys}
          onChange={({ currentTarget: { value } }) => {
            const owner = OWNERS.find((candidate) => candidate === value) ?? null
            edit({ owner }, owner ? (movements) => `“For” is now ${letters[owner]} in ${movements}.` : 'without a “For” of their own')
          }}
        >
          <OwnerOptions empty={shared.owner === undefined ? 'For several' : 'For'} />
        </select>
        <NoteForm shared={shared} onSave={(note) => edit({ note }, note === '' ? 'without a note' : 'with the new note')} />
      </div>
      <div className={styles.buttons} {...FOCUS_LINE}>
        <MainButton
          icon="locked"
          onClick={() => apply({ type: 'lock', ids: complete.map(({ id }) => id) }, 'locked', 'None of these can be locked: an answer is missing, or they are locked already.')}
        >
          Done
        </MainButton>
        <MainButton
          icon="exclude"
          onClick={() =>
            edit(
              { exclusion: 'exclude' },
              'excluded',
              free.filter(({ reason }) => reason === null),
            )
          }
        >
          Exclude
        </MainButton>
        <IconButton icon="close" label="Clear the selection" onClick={onClear} />
      </div>
      {message.number > firstNumber && <p className={styles.message}>{message.text}</p>}
    </div>
  )
}

/** Keys that choose something in a closed menu. The space bar opens it. */
const CHOOSING_KEYS = /^(?:[^ ]|Arrow.*|Home|End|PageUp|PageDown)$/u

/** Opens a closed menu with the letters and the arrows, that otherwise would choose something at once and change all the selected movements. */
function openWithKeys(event: KeyboardEvent<HTMLSelectElement>) {
  const isShortcut = event.metaKey || event.ctrlKey || event.altKey
  if (!CHOOSING_KEYS.test(event.key) || isShortcut || event.target !== event.currentTarget || event.currentTarget.matches(':open')) return
  event.preventDefault()
  // Safari cannot open it from here: there, the space bar does
  if ('showPicker' in event.currentTarget) event.currentTarget.showPicker()
}

/** Name for the selected movements. After a search, the searched text can become one of the texts of that name. */
function NameForm({ picked, shared, session, search, actions }: Pick<Props, 'picked' | 'session' | 'search' | 'actions'> & { shared: SharedAnswers }) {
  const [draft, setDraft] = useState<string | null>(null)
  const typed = draft ?? shared.name ?? ''
  const [isLearning, setIsLearning] = useState(true)
  const text = normalizeText(search)
  const learned = text !== '' && isLearning ? ({ match: 'contains', text } as const) : null
  // The same name again is useful only to teach it a text
  const isUseless = normalizeText(typed) === '' || (typed === shared.name && !learned)

  /** Names the movements, and the others with the searched text if the user wants. */
  const save = () => {
    if (isUseless) return
    const { name } = resolveName(session, typed)
    const ids = picked.map(({ id }) => id)
    // A text also names the locked movements that have it
    const named = new Set(listSessionRows(nameRows(session, ids, typed, learned)).flatMap(({ id, answers }) => (answers.name === name ? [id] : [])))
    const left = picked.filter(({ id }) => !named.has(id))
    const message = `${showCount(picked.length - left.length, 'movement')} named ${name}.${describeLocked(left)}`
    actions.change({ type: 'nameRows', ids, name: typed, text: learned }, learned ? `${message} From now on “${text}” is ${name}.` : message)
    setDraft(null)
  }

  return (
    <>
      <BarField
        label="Name for the selected movements"
        empty={shared.name === undefined ? 'Several names' : 'Name'}
        button="Set the name"
        text={typed}
        isDisabled={isUseless}
        onType={setDraft}
        onSave={save}
      />
      {text !== '' && (
        <label className={styles.learn}>
          <input type="checkbox" checked={isLearning} onChange={(event) => setIsLearning(event.currentTarget.checked)} />
          Always for “{text}”, {showCount(countTaken(session, { match: 'contains', text }), 'movement')}
        </label>
      )}
    </>
  )
}

/** Note for the selected movements. When they have the same one it can also be emptied. */
function NoteForm({ shared, onSave }: { shared: SharedAnswers; onSave: (note: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  const isSame = draft === null || draft === shared.note
  return (
    <BarField
      label="Note for the selected movements"
      empty={shared.note === undefined ? 'Several notes' : 'Note'}
      button="Set the note"
      text={draft ?? shared.note ?? ''}
      isDisabled={isSame}
      onType={setDraft}
      onSave={() => {
        if (isSame) return
        onSave(draft)
        setDraft(null)
      }}
    />
  )
}

type BarFieldProps = { label: string; /** Shown when there is no text. */ empty: string; button: string; text: string; isDisabled: boolean; onType: (text: string | null) => void; onSave: () => void }

/** Text for all the selected movements, that is saved with Enter or with its button. Esc goes back to what they have. Leaving the field is not enough, because it would change many movements by mistake. */
function BarField({ label, empty, button, text, isDisabled, onType, onSave }: BarFieldProps) {
  return (
    <span className={`field-group ${styles.field}`}>
      <input
        type="text"
        aria-label={label}
        placeholder={empty}
        value={text}
        onChange={(event) => onType(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') onSave()
          if (event.key === 'Escape') onType(null)
        }}
      />
      <IconButton icon="check" iconSize={18} label={button} isDisabled={isDisabled} onClick={onSave} />
    </span>
  )
}

/** Says how many movements were not locked because an answer is missing. */
function describeIncomplete(rows: readonly Row[]): string {
  const count = rows.filter(({ state }) => state === 'review').length
  return count > 0 ? ` ${count} still to review.` : ''
}
