import { useReducer, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import type { ExclusionReason } from '../core/exclusions.ts'
import { FileError } from '../core/file-error.ts'
import { parseJson } from '../core/json.ts'
import type { Person } from '../core/movement.ts'
import type { Row } from '../core/row.ts'
import { readNames } from '../core/names-file.ts'
import { readSession, writeSession } from '../core/session-file.ts'
import { listSessionRows } from '../core/session-rows.ts'
import { EMPTY_HISTORY, sessionReducer } from '../core/session.ts'
import { readSettings } from '../core/settings.ts'
import { readBankFile } from '../files/bank-file.ts'
import { decodeText } from '../files/text.ts'
import { CategoryList } from './AnswerFields.tsx'
import { Disclosure } from './Disclosure.tsx'
import { FilesReport } from './FilesReport.tsx'
import { Header } from './Header.tsx'
import { ImportForm } from './ImportForm.tsx'
import { REASON_LABELS, showCount } from './labels.ts'
import { MovementItem, type OnEdit } from './MovementItem.tsx'
import { ReviewList } from './ReviewList.tsx'
import { SheetBlocks } from './SheetBlocks.tsx'

/** Bare page to try the whole path, from the files to the rows for the sheet. */
export function App() {
  const [history, dispatch] = useReducer(sessionReducer, EMPTY_HISTORY)
  // The number makes a repeated message new, or a screen reader would not say it again
  const [messages, setMessages] = useState<{ number: number; lines: string[] }>({ number: 0, lines: [] })
  /** Changes when the movements become those of another session, so that no unsaved answer moves to them. */
  const [sessionNumber, setSessionNumber] = useState(0)
  const lastTask = useRef(Promise.resolve())
  const reviewHeading = useRef<HTMLHeadingElement>(null)
  const { session, past } = history
  const rows = listSessionRows(session)
  const toReview = rows.filter(({ state }) => state === 'review')

  /** Shows messages and has them read aloud. */
  const announce = (lines: string[]) => setMessages(({ number }) => ({ number: number + 1, lines }))

  /** Runs something that can fail because of a file, after what is already running, and shows how it went. */
  const run = (task: () => Promise<string[]>) => {
    lastTask.current = lastTask.current.then(task).catch(describeError).then(announce)
  }

  /** Imports the good files, and says what is wrong with the others. */
  const importFiles = async (files: File[], holder: Person) => {
    const results: string[] = []
    for (const file of files) {
      try {
        const content = await readBankFile(await file.bytes())
        dispatch({ type: 'import', file: { name: file.name, holder, ...content } })
        results.push(`${file.name}: imported`)
      } catch (error) {
        results.push(...describeError(error).map((problem) => `${file.name}: not imported. ${problem}`))
      }
    }
    return results
  }

  /** Loads the settings. */
  const loadSettings = async (file: File) => {
    dispatch({ type: 'loadSettings', settings: readSettings(parseJson(decodeText(await file.bytes()))) })
    return ['Settings loaded']
  }

  /** Loads the rules, and lists the old ones that were joined. */
  const loadRules = async (file: File) => {
    const { rules, conflicts } = readNames(parseJson(decodeText(await file.bytes())))
    dispatch({ type: 'loadRules', rules })
    return [`${showCount(rules.length, 'name')} loaded`, ...conflicts.map((name) => `“${name}” was there more than once: where the entries disagree you will be asked every time`)]
  }

  /** Replaces everything with a saved session. */
  const openSession = async (file: File) => {
    dispatch({ type: 'open', saved: readSession(parseJson(decodeText(await file.bytes()))) })
    setSessionNumber((number) => number + 1)
    return ['Session opened']
  }

  /** Copies a block. */
  const copyBlock = async (text: string, title: string) => {
    await navigator.clipboard.writeText(text)
    return [`${title}: copied`]
  }

  /** Changes some movements. */
  const editMovements: OnEdit = (ids, changes) => {
    const action = { type: 'edit', ids, changes } as const
    if (sessionReducer(history, action) === history) {
      announce(['Nothing to save'])
      return
    }
    const focused = document.activeElement
    flushSync(() => {
      dispatch(action)
      announce([`${showCount(ids.length, 'movement')} saved`])
    })
    // A saved movement can leave its list with the button that had the focus: go on from the title of the list to review
    if (focused && !focused.isConnected) reviewHeading.current?.focus({ preventScroll: true })
  }

  /** Locks the ready movements, or unlocks the done ones. */
  const lockMovements = (type: 'lock' | 'unlock', ids: readonly string[]) => {
    dispatch({ type, ids })
    announce([`${showCount(ids.length, 'movement')} ${type}ed`])
    reviewHeading.current?.focus({ preventScroll: true })
  }

  /** Goes back by one change. */
  const undo = () => {
    dispatch({ type: 'undo' })
    if (past.at(-1)?.session.files[0] !== session.files[0]) setSessionNumber((number) => number + 1)
    announce([past.length > 0 ? 'Last change undone' : 'Nothing to undo'])
  }

  /** Forgets everything, after a confirmation. */
  const clear = () => {
    if (!confirm('Clear everything? This cannot be undone.')) return
    run(async () => {
      dispatch({ type: 'clear', keep: 'nothing' })
      return ['Session cleared']
    })
  }

  return (
    <>
      <Header />
      <main className="trial">
        <p>Trial page. Files are read in this browser and never sent anywhere. Nothing is kept when you close the page, unless you save the session.</p>
        <ImportForm
          onImport={(files, holder) => run(() => importFiles(files, holder))}
          onSettings={(file) => run(() => loadSettings(file))}
          onRules={(file) => run(() => loadRules(file))}
          onSession={(file) => run(() => openSession(file))}
        />
        <p>
          Settings: {session.settings ? 'loaded' : 'not loaded, so transfers between you are not recognized'}. Names: {session.names.length}.
        </p>
        <p>
          <button type="button" onClick={undo}>
            Undo
          </button>{' '}
          <button type="button" onClick={() => downloadText(writeSession(history), 'session.json')}>
            Save the session in a file
          </button>{' '}
          <button type="button" onClick={clear}>
            Clear the session
          </button>
        </p>
        <output>
          {[...new Set(messages.lines)].map((message) => (
            <span key={`${messages.number} ${message}`}>
              {message}
              <br />
            </span>
          ))}
        </output>
        <CategoryList
          categories={new Set([...(session.settings?.categories ?? []), ...session.names.map(({ category }) => category ?? ''), ...rows.map(({ answers }) => answers.category)].filter(Boolean))}
        />
        <FilesReport files={session.files} rows={rows} />
        <ReviewList key={`review ${sessionNumber}`} rows={toReview} headingRef={reviewHeading} onEdit={editMovements} />
        <MovementGroups key={`groups ${sessionNumber}`} rows={rows} onEdit={editMovements} onLock={lockMovements} />
        <SheetBlocks rows={rows} settings={session.settings} period={history.period} onCopy={(text, title) => run(() => copyBlock(text, title))} />
      </main>
    </>
  )
}

/** Movements that do not need anything: the excluded ones by reason, and the ready ones. */
function MovementGroups({ rows, onEdit, onLock }: { rows: readonly Row[]; onEdit: OnEdit; onLock: (type: 'lock' | 'unlock', ids: readonly string[]) => void }) {
  const ready = rows.filter(({ state }) => state === 'ready')
  const done = rows.filter(({ state }) => state === 'done')
  const reasons = Map.groupBy(rows, ({ reason }) => reason)
    .entries()
    .filter((entry): entry is [ExclusionReason, Row[]] => entry[0] !== null)
    .toArray()
  return (
    <section>
      <h2>Excluded: {rows.filter(({ state }) => state === 'excluded').length}</h2>
      {reasons.map(([reason, excluded]) => (
        <MovementGroup key={reason} title={REASON_LABELS[reason]} rows={excluded} onEdit={onEdit} />
      ))}
      <h2>Ready: {ready.length}</h2>
      <button
        type="button"
        onClick={() =>
          onLock(
            'lock',
            ready.map(({ id }) => id),
          )
        }
      >
        Lock all
      </button>
      <MovementGroup title="Show" rows={ready} onEdit={onEdit} />
      <h2>Done: {done.length}</h2>
      <button
        type="button"
        onClick={() =>
          onLock(
            'unlock',
            done.map(({ id }) => id),
          )
        }
      >
        Unlock all
      </button>
    </section>
  )
}

/** A closed list of movements. */
function MovementGroup({ title, rows, onEdit }: { title: string; rows: readonly Row[]; onEdit: OnEdit }) {
  return (
    <Disclosure summary={`${title}: ${rows.length}`}>
      <ul>
        {rows.map((row) => (
          <MovementItem key={row.id} row={row} onEdit={onEdit} />
        ))}
      </ul>
    </Disclosure>
  )
}

/**
 * Explains an error to the user. A problem in a file can have more than one line.
 * @param error - Anything that was thrown.
 */
function describeError(error: unknown): string[] {
  if (error instanceof FileError) return error.message.split('\n')
  return [`Something unexpected went wrong: ${error instanceof Error ? error.message : String(error)}`]
}

/**
 * Saves a text as a file on the computer of the user.
 * @param text - Content of the file.
 * @param name - Name of the file.
 */
function downloadText(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
}
