import { useLayoutEffect, useRef, useState, type Dispatch } from 'react'
import type { Person } from '../../core/movement.ts'
import type { SessionAction } from '../../core/session.ts'
import { showCount } from '../labels.ts'
import { loadBankFile, loadNames, loadSessionFile, loadSettings, type Loaded } from '../load-files.ts'

/** A bank file that was not imported, with the reasons. */
export type RefusedFile = { holder: Person; name: string; problems: string[] }

/** What to say next to the things that were loaded. Each one stays until the next file of the same kind. */
type FileNotes = { refused: RefusedFile[]; settings: string[]; rules: string[]; session: string[] }

/** What the user can do with files. */
export type FileActions = {
  notes: FileNotes
  onImport: (files: File[], holder: Person) => void
  onSettings: (file: File) => void
  onRules: (file: File) => void
  onSession: (file: File) => void
  /** Forgets what was wrong with the files, for example because they are no longer there. */
  onForgetNotes: () => void
}

/** Bank file ready to be imported. */
type NewFile = Extract<SessionAction, { type: 'import' }>['file']

const NO_NOTES: FileNotes = { refused: [], settings: [], rules: [], session: [] }

type Props = { dispatch: Dispatch<SessionAction>; announce: (text: string) => void; /** How many times the session started again. */ clearCount: number }

/** Reads the files that the user chooses, one after the other, and keeps what is wrong with them. When the session starts again, the files that were still being read are ignored. */
export function useFileActions({ dispatch, announce, clearCount }: Props): FileActions {
  const [{ notes, count }, setState] = useState({ notes: NO_NOTES, count: clearCount })
  if (count !== clearCount) setState({ notes: NO_NOTES, count: clearCount })
  const currentCount = useRef(clearCount)
  useLayoutEffect(() => {
    currentCount.current = clearCount
  }, [clearCount])
  const lastTask = useRef(Promise.resolve())

  /** Waits for what is already being read, so that files never arrive in a different order. */
  const run = (task: (isCurrent: () => boolean) => Promise<void>) => {
    const start = currentCount.current
    lastTask.current = lastTask.current.then(() => task(() => start === currentCount.current))
  }

  /** Changes some of the notes. */
  const setNotes = (change: (notes: FileNotes) => FileNotes) => setState((state) => ({ ...state, notes: change(state.notes) }))

  /** Imports the good files, and keeps the reasons for the others. */
  const importFiles = async (files: File[], holder: Person, isCurrent: () => boolean) => {
    const { imported, refused } = await readBankFiles(files, holder)
    if (!isCurrent()) return
    for (const file of imported) dispatch({ type: 'import', file })
    setNotes((current) => ({ ...current, refused: [...current.refused.filter((file) => file.holder !== holder), ...refused] }))
    announce(describeImport(imported, refused))
  }

  /** Loads a file of one of the other kinds, and says how it went. */
  const loadOne = async (kind: 'settings' | 'rules' | 'session', loading: Promise<Loaded<Change>>, isCurrent: () => boolean) => {
    const loaded = await loading
    if (!isCurrent()) return
    const hasFailed = 'problems' in loaded
    if (!hasFailed) dispatch(loaded.content.action)
    const lines = hasFailed ? ['This file was not loaded.', ...loaded.problems] : loaded.content.notes
    // A new session has nothing to do with the files of the one before
    setNotes((current) => ({ ...(kind === 'session' && !hasFailed ? NO_NOTES : current), [kind]: lines }))
    announce([...(hasFailed ? [] : [DONE[kind]]), ...lines].join(' '))
  }

  /** Imports the bank files of a person. */
  const onImport = (files: File[], holder: Person) => run((isCurrent) => importFiles(files, holder, isCurrent))
  /** Loads the settings. */
  const onSettings = (file: File) => run((isCurrent) => loadOne('settings', readSettingsChange(file), isCurrent))
  /** Loads the rules. */
  const onRules = (file: File) => run((isCurrent) => loadOne('rules', readRulesChange(file), isCurrent))
  /** Opens a saved session. */
  const onSession = (file: File) => run((isCurrent) => loadOne('session', readSessionChange(file), isCurrent))
  /** Forgets what was wrong with the files. */
  const onForgetNotes = () => setNotes(() => NO_NOTES)

  return { notes, onImport, onSettings, onRules, onSession, onForgetNotes }
}

/** What a file changes in the session, and what to know about it. */
type Change = { action: SessionAction; notes: string[] }

const DONE = { settings: 'Settings loaded.', rules: 'Rules loaded.', session: 'Session opened.' }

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
function describeImport(imported: readonly NewFile[], refused: readonly RefusedFile[]): string {
  const count = imported.reduce((total, { movements }) => total + movements.length, 0)
  const text = `${showCount(count, 'movement')} read from ${showCount(imported.length, 'file')}.`
  return refused.length > 0 ? `${text} ${showCount(refused.length, 'file')} not imported.` : text
}

/**
 * Reads the settings from a file.
 * @param file - File chosen by the user.
 */
async function readSettingsChange(file: File): Promise<Loaded<Change>> {
  const loaded = await loadSettings(file)
  if ('problems' in loaded) return loaded
  const { exclusions } = loaded.content
  const notes = exclusions.length > 0 ? [`Its texts to exclude are now rules: ${exclusions.map(({ name }) => name).join('; ')}.`] : []
  return { content: { action: { type: 'loadSettings', ...loaded.content }, notes } }
}

/**
 * Reads the rules from a file.
 * @param file - File chosen by the user.
 */
async function readRulesChange(file: File): Promise<Loaded<Change>> {
  const loaded = await loadNames(file)
  if ('problems' in loaded) return loaded
  const { rules, conflicts } = loaded.content
  const notes = conflicts.length > 0 ? [`These were there more than once with different answers, so you will be asked: ${conflicts.join(', ')}.`] : []
  return { content: { action: { type: 'loadRules', rules }, notes } }
}

/**
 * Reads a saved session from a file.
 * @param file - File chosen by the user.
 */
async function readSessionChange(file: File): Promise<Loaded<Change>> {
  const loaded = await loadSessionFile(file)
  return 'problems' in loaded ? loaded : { content: { action: { type: 'open', saved: loaded.content }, notes: [] } }
}
