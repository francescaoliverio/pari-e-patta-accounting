import { useRef, useState, type Dispatch } from 'react'
import { findDifferences, findEntry, findSavedState, listSavedRules, type NameEntry, type NameRule, type SavedState } from '../../core/names.ts'
import { resolveName } from '../../core/session-names.ts'
import type { Session, SessionAction } from '../../core/session.ts'
import { isSameText, normalizeText } from '../../core/text.ts'
import { NotDownloaded } from '../controls/Dot.tsx'
import { IconButton } from '../controls/IconButton.tsx'
import { Icon } from '../controls/icons/Icon.tsx'
import { MainButton } from '../controls/MainButton.tsx'
import { NameDialog } from '../controls/NameDialog.tsx'
import { RecommendedButton } from '../controls/RecommendedButton.tsx'
import { describeDefault, describeJoin, describeRecognition, showCount, type Message } from '../labels.ts'
import { useLetters } from '../letters.ts'
import type { NameActions, NameChange } from '../name-actions.ts'
import { ConfigSection } from './ConfigSection.tsx'
import styles from './ConfigScreen.module.css'

type Props = {
  session: Session
  /** Rules of the last file loaded or downloaded. */ downloaded: readonly NameRule[]
  dispatch: Dispatch<SessionAction>
  announce: (text: string) => void
  /** Last thing that was said. */ message: Message
}

/** Rule in the dialog, and the name it had before the last renaming. */
type OpenRule = { name: string; previous: string | null }

/** The saved rules, to look for, change, add and delete. Every change is saved at once. */
export function RulesSection({ session, downloaded, dispatch, announce, message }: Props) {
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState<OpenRule | null>(null)
  const searchField = useRef<HTMLInputElement>(null)
  const saved = session.names.filter((entry) => entry.saved.length > 0).toSorted((first, second) => first.name.localeCompare(second.name, 'it'))
  const shown = saved.filter((entry) => hasText(entry, normalizeText(search)))
  const changed = findDifferences(listSavedRules(session.names), downloaded)
  // After an undo the name before the renaming is in use again
  const shownName = open && ((open.previous && findEntry(session.names, open.previous)) || findEntry(session.names, open.name))?.name

  /** Applies a change, saves the rule and says it. */
  const change = (action: NameChange, text: string, name = 'name' in action ? action.name : null) => {
    dispatch(name === null || action.type === 'forgetName' ? action : { type: 'editRule', name, change: action })
    announce(text)
  }

  const actions: NameActions = {
    change,
    /** Renames a rule. An empty name is refused by going back to the old one. */
    rename: (from, typed) => {
      const { name, isUsed } = resolveName(session, typed)
      if (name === '') announce('A name cannot be empty.')
      if (name === '' || typed.trim() === from) return
      setOpen({ name, previous: from })
      change({ type: 'renameGroup', from, to: typed }, isUsed && !isSameText(name, from) ? describeJoin(session, from, name) : `${from} is now ${name}.`, name)
    },
    /** Saves or forgets a name. */
    toggleSaved: (name, state: SavedState) => {
      if (state === 'same') change({ type: 'forgetName', name }, `${name} is no longer saved.`)
      else change({ type: 'saveNames', names: [name] }, `${name} is saved for the next times.`)
    },
  }

  /** Makes a rule, or opens the one that has this name. */
  const add = (typed: string) => {
    const { name } = resolveName(session, typed)
    if (!saved.some((entry) => isSameText(entry.name, name))) change({ type: 'saveNames', names: [name] }, `${name} added. Now write how to recognize it.`)
    setOpen({ name, previous: null })
  }

  /** Deletes a rule. */
  const remove = (name: string) => {
    dispatch({ type: 'removeName', name })
    announce(`${name} deleted. Undo brings it back.`)
    // The button goes away with its rule
    searchField.current?.focus()
  }

  return (
    <ConfigSection
      title="Rules"
      hint="A rule gives a name to the movements it recognizes, with their category and who they are for, or excludes them."
      count={showCount(saved.length, 'rule')}
      isChanged={changed.size > 0}
    >
      <div className={styles.tools}>
        <NewRule onAdd={add} />
        <RecommendedButton session={session} dispatch={dispatch} announce={announce} />
        <p aria-live="polite">{shown.length < saved.length && `${shown.length} of ${showCount(saved.length, 'rule')}`}</p>
        <label className={`field-group ${styles.find}`}>
          <input ref={searchField} type="search" aria-label="Find a rule" placeholder="Find a rule" value={search} onChange={(event) => setSearch(event.currentTarget.value)} />
          <Icon name="find" size={18} />
        </label>
      </div>
      {shown.length > 0 && (
        <ul>
          {shown.map((entry) => (
            <Rule
              key={normalizeText(entry.name)}
              entry={entry}
              isChanged={changed.has(normalizeText(entry.name))}
              onOpen={() => setOpen({ name: entry.name, previous: null })}
              onRemove={() => remove(entry.name)}
            />
          ))}
        </ul>
      )}
      {saved.length > 0 && shown.length === 0 && <p>No rule has “{search.trim()}”.</p>}
      {shownName && <NameDialog name={shownName} session={session} actions={actions} message={message} onClose={() => setOpen(null)} />}
    </ConfigSection>
  )
}

/** Field for the name of a new rule. */
function NewRule({ onAdd }: { onAdd: (typed: string) => void }) {
  const [name, setName] = useState('')
  const isEmpty = name.trim() === ''
  /** Adds the rule, and empties the field for the next one. */
  const add = () => {
    if (isEmpty) return
    onAdd(name)
    setName('')
  }
  return (
    <form
      className={styles.new}
      onSubmit={(event) => {
        event.preventDefault()
        add()
      }}
    >
      <input type="text" aria-label="Name of the new rule" placeholder="Name of the new rule" value={name} onChange={(event) => setName(event.currentTarget.value)} />
      <MainButton isQuiet type="submit" icon="plus" isDisabled={isEmpty}>
        Add a rule
      </MainButton>
    </form>
  )
}

/** One rule, with what it does in a few words. */
function Rule({ entry, isChanged, onOpen, onRemove }: { entry: NameEntry; /** Different from the file of the user. */ isChanged: boolean; onOpen: () => void; onRemove: () => void }) {
  const letters = useLetters()
  const { name, recognizedBy } = entry
  return (
    <li className={styles.rule}>
      <button type="button" className={styles.open} onClick={onOpen} title={`Change ${name}`}>
        {name}
        <Icon name="pencil" size={16} />
        {isChanged && <NotDownloaded isShort />}
      </button>
      <span>
        {describeDefault(entry, letters)}
        {findSavedState(entry) === 'changed' && <strong className={styles.changed}>Changed in the movements, not saved</strong>}
      </span>
      <span className={styles.texts}>{recognizedBy.length > 0 ? recognizedBy.map(describeRecognition).join(', ') : 'No text to recognize'}</span>
      <IconButton icon="trash" iconSize={18} label={`Delete ${name}`} onClick={onRemove} />
    </li>
  )
}

/** Looks for a text in the name of a rule, in its category and in what it recognizes. */
function hasText({ name, category, recognizedBy }: NameEntry, text: string): boolean {
  return [name, category ?? '', ...recognizedBy.map((recognition) => recognition.text)].some((content) => normalizeText(content).includes(text))
}
