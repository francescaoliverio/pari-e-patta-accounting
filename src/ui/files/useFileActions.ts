import { useState, type Dispatch } from 'react'
import { flushSync } from 'react-dom'
import type { Person } from '../../core/movement.ts'
import type { Session, SessionAction } from '../../core/session.ts'
import type { Settings } from '../../core/settings.ts'
import { showCount } from '../labels.ts'
import { loadBankFile, loadConfig, loadDemo, loadSessionFile, type Loaded } from '../load-files.ts'
import { useFileQueue, useLatest } from './useFileQueue.ts'

/** A bank file that was not imported, with the reasons. */
export type RefusedFile = { holder: Person; name: string; problems: string[] }

/** What to say next to the things that were loaded. Each one stays until the next file of the same kind. */
type FileNotes = { refused: RefusedFile[]; config: string[]; session: string[]; demo: string[] }

/** What the user can do with files. */
export type FileActions = {
  notes: FileNotes
  onImport: (files: File[], holder: Person) => void
  onConfig: (file: File) => void
  onSession: (file: File) => void
  /** Loads the invented month. */
  onDemo: () => void
  /** Forgets what was wrong with the files, for example because they are no longer there. */
  onForgetNotes: () => void
}

/** Bank file ready to be imported. */
type NewFile = Extract<SessionAction, { type: 'import' }>['file']

const NO_NOTES: FileNotes = { refused: [], config: [], session: [], demo: [] }

type Props = {
  dispatch: Dispatch<SessionAction>
  announce: (text: string) => void
  session: Session
  isDemo: boolean
  /** The page shows the files, and not another screen. */
  isOnFiles: boolean
  /** How many times the session started again. */
  clearCount: number
}

/** Reads the files that the user chooses, one after the other, and keeps what is wrong with them. When the session starts again, the files that were still being read are ignored. */
export function useFileActions({ dispatch, announce, session, isDemo, isOnFiles, clearCount }: Props): FileActions {
  const [{ notes, count }, setState] = useState({ notes: NO_NOTES, count: clearCount })
  if (count !== clearCount) setState({ notes: NO_NOTES, count: clearCount })
  // Two old files can be chosen one after the other, and the second is read before the page has the settings of the first
  const knownRef = useLatest(session.settings)
  const isInDemo = useLatest(isDemo)
  // Another screen can change the session while the demo is arriving, also with a field that is still being written
  const demoPlace = useLatest(isOnFiles ? session : null)
  const { run, changes } = useFileQueue(clearCount)

  /** Changes some of the notes. */
  const setNotes = (change: (notes: FileNotes) => FileNotes) => setState((state) => ({ ...state, notes: change(state.notes) }))

  /** Imports the good files, and keeps the reasons for the others. */
  const importFiles = async (files: File[], holder: Person, isCurrent: () => boolean) => {
    const { imported, refused } = await readBankFiles(files, holder)
    if (!isCurrent()) return
    // The demo can start while a file is being read, also from another tab
    if (isInDemo.current) refused.push(...imported.splice(0).map(refuseInDemo))
    for (const file of imported) dispatch({ type: 'import', file })
    setNotes((current) => ({ ...current, refused: [...current.refused.filter((file) => file.holder !== holder), ...refused] }))
    announce(describeImport(imported, refused))
  }

  /** Loads a file of one of the other kinds, and says how it went. */
  const loadOne = async (kind: 'config' | 'session', loading: Promise<Loaded<Change>>, isCurrent: () => boolean) => {
    const read = await loading
    if (!isCurrent()) return
    // A session takes the place of the demo, while settings and rules would be mixed with it
    const loaded = kind === 'config' && isInDemo.current ? { problems: [DEMO_ARRIVED] } : read
    const hasFailed = 'problems' in loaded
    if (!hasFailed) dispatch(loaded.content.action)
    if (!hasFailed && loaded.content.settings) knownRef.current = loaded.content.settings
    const lines = hasFailed ? ['This file was not loaded.', ...loaded.problems] : loaded.content.notes
    // A new session has nothing to do with the files of the one before
    setNotes((current) => ({ ...(kind === 'session' && !hasFailed ? NO_NOTES : current), [kind]: lines }))
    announce([...(hasFailed ? [] : [DONE[kind]]), ...lines].join(' '))
  }

  /** Imports the bank files of a person. */
  const onImport = (files: File[], holder: Person) => run((isCurrent) => importFiles(files, holder, isCurrent))
  /** Loads settings and rules. */
  const onConfig = (file: File) => run((isCurrent) => loadOne('config', readConfigChange(file, knownRef.current), isCurrent))
  /** Opens a saved session. */
  const onSession = (file: File) => run((isCurrent) => loadOne('session', readSessionChange(file), isCurrent))
  /** Loads the invented month, unless the user or another tab does something else before it arrives. */
  const startDemo = async () => {
    const [start, place] = [changes.current, demoPlace.current]
    const loaded = await loadDemo()
    if (start !== changes.current || place !== demoPlace.current) return
    const hasFailed = 'problems' in loaded
    // The page must know it before the next file is read
    if (!hasFailed) flushSync(() => dispatch({ type: 'startDemo', demo: loaded.content }))
    setNotes((current) => (hasFailed ? { ...current, demo: [DEMO_FAILED] } : NO_NOTES))
    announce(hasFailed ? DEMO_FAILED : `This is invented data. ${describeImport(loaded.content.session.files, [])}`)
  }
  /** Starts the demo. */
  const onDemo = () => void startDemo()
  /** Forgets what was wrong with the files. */
  const onForgetNotes = () => setNotes(() => NO_NOTES)

  return { notes, onImport, onConfig, onSession, onDemo, onForgetNotes }
}

/** What a file changes in the session, and what to know about it. */
type Change = { action: SessionAction; notes: string[]; settings?: Settings | null }

const DONE = { config: 'Settings and rules loaded.', session: 'Session opened.' }

const DEMO_FAILED = 'The invented data was not loaded. Reload the page and try again.'
const DEMO_ARRIVED = 'The invented data arrived in the meantime. Add this file again.'

/**
 * Refuses a file of the user that was still being read when the demo started.
 * @param file - File that could be read.
 */
function refuseInDemo(file: NewFile): RefusedFile {
  return { holder: file.holder, name: file.name, problems: [DEMO_ARRIVED] }
}

/**
 * Reads some bank files, and separates the good ones from the others.
 * @param files - Files chosen by the user.
 * @param holder - Person who holds the accounts.
 */
async function readBankFiles(files: readonly File[], holder: Person): Promise<{ imported: NewFile[]; refused: RefusedFile[] }> {
  const imported: NewFile[] = []
  const refused: RefusedFile[] = []
  for (const file of files) {
    const loaded = await loadBankFile(file)
    if ('problems' in loaded) refused.push({ holder, name: file.name, problems: loaded.problems })
    else imported.push({ name: file.name, holder, ...loaded.content })
  }
  return { imported, refused }
}

/**
 * Says how many movements arrived, and how many files did not.
 * @param imported - Files that could be read.
 * @param refused - Files that could not.
 */
function describeImport(imported: readonly Pick<NewFile, 'movements'>[], refused: readonly RefusedFile[]): string {
  const count = imported.reduce((total, { movements }) => total + movements.length, 0)
  const text = `${showCount(count, 'movement')} read from ${showCount(imported.length, 'file')}.`
  return refused.length > 0 ? `${text} ${showCount(refused.length, 'file')} not imported.` : text
}

/**
 * Reads settings and rules from a file.
 * @param file - File chosen by the user.
 * @param current - Settings in use.
 */
async function readConfigChange(file: File, current: Settings): Promise<Loaded<Change>> {
  const loaded = await loadConfig(file, current)
  if ('problems' in loaded) return loaded
  const { settings, exclusions, conflicts, isOld } = loaded.content
  const notes = [
    conflicts.length > 0 && `These were there more than once with different answers, so you will be asked: ${conflicts.join(', ')}.`,
    exclusions.length > 0 && `Its texts to exclude are now rules: ${exclusions.map(({ name }) => name).join('; ')}.`,
    isOld && 'Settings and rules are now one file: when you have loaded both, download it and keep only that.',
  ].filter((note) => note !== false)
  return { content: { action: { type: 'loadConfig', config: loaded.content }, notes, settings } }
}

/**
 * Reads a saved session from a file.
 * @param file - File chosen by the user.
 */
async function readSessionChange(file: File): Promise<Loaded<Change>> {
  const loaded = await loadSessionFile(file)
  if ('problems' in loaded) return loaded
  const notes = loaded.content.demo ? ['This session has invented data. What was here before comes back with “Start with your files”.'] : []
  return { content: { action: { type: 'open', saved: loaded.content }, notes } }
}
