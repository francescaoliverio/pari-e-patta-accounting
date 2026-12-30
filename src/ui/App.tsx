import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { areSameRules, listSavedRules } from '../core/names.ts'
import { isSameSettings, listLetters } from '../core/settings.ts'
import { hasConfig, type SessionHistory } from '../core/session.ts'
import { listSessionRows } from '../core/session-rows.ts'
import styles from './App.module.css'
import { ConfigScreen } from './config/ConfigScreen.tsx'
import { DemoLine } from './DemoLine.tsx'
import { FilesScreen } from './files/FilesScreen.tsx'
import { useFileActions } from './files/useFileActions.ts'
import { Icon } from './controls/icons/Icon.tsx'
import { useStrayDrops } from './files/useStrayDrops.ts'
import { Header } from './Header.tsx'
import { SAVE_LABELS, type Message } from './labels.ts'
import { LettersContext } from './letters.ts'
import { MovementsScreen } from './movements/MovementsScreen.tsx'
import { isTextField } from './text-field.ts'
import { useSession } from './useSession.ts'

const SCREEN_LABELS = { files: 'Files', movements: 'Movements', config: 'Settings and rules' }

/** The whole app: the header and one of the three screens. */
export function App() {
  const tools = useSession()
  const { history, dispatch, saveState, clearCount } = tools
  const { session, past, demo } = history
  const [screen, setScreen] = useState<keyof typeof SCREEN_LABELS>(session.files.length > 0 ? 'movements' : 'files')
  const [message, setMessage] = useState<Message>({ number: 0, text: '' })
  const main = useRef<HTMLElement>(null)
  const rows = useMemo(() => listSessionRows(session), [session])

  /** Shows a message and has it read aloud. */
  const announce = useCallback((text: string) => setMessage(({ number }) => ({ number: number + 1, text })), [])
  const actions = useFileActions({ dispatch, announce, session, isDemo: demo !== null, isOnFiles: screen === 'files', clearCount })
  const letters = useMemo(() => listLetters(session.settings), [session.settings])
  useStrayDrops()

  /** Goes back by one change. */
  const undo = () => {
    if (past.length === 0) return
    dispatch({ type: 'undo' })
    actions.onForgetNotes()
    announce('Undone.')
    // It can take away the file whose rows had the focus. The movements look for a better place by themselves
    setTimeout(() => {
      if (screen !== 'movements' && document.activeElement === document.body) main.current?.focus({ preventScroll: true })
    })
  }

  /** Takes away the invented data, and goes where the user can add the first file. */
  const leaveDemo = () => {
    tools.onClear('beforeDemo')
    announce(describeLeaving(demo))
    setScreen('files')
    // The button goes away with the line. From the movements, the focus moves with the screen
    main.current?.focus({ preventScroll: true })
  }

  // The work goes on, so without a word the user would close the page and lose it
  const lastSaveState = useRef(saveState)
  useEffect(() => {
    if (lastSaveState.current !== saveState && saveState !== 'saved') announce(SAVE_LABELS[saveState])
    lastSaveState.current = saveState
  })

  useUndoKeys(undo, screen === 'files')

  // Where the focus was is no longer on the page. Not when the page opens
  const lastScreen = useRef(screen)
  useEffect(() => {
    if (lastScreen.current !== screen) {
      scrollTo(0, 0)
      main.current?.focus({ preventScroll: true })
    }
    lastScreen.current = screen
  }, [screen])

  return (
    <LettersContext value={letters}>
      <div className={styles.app}>
        <Header
          onFiles={screen === 'files' ? undefined : () => setScreen('files')}
          hasUnsavedConfig={!areSameRules(listSavedRules(session.names), history.downloaded.rules) || !isSameSettings(session.settings, history.downloaded.settings)}
          canUndo={past.length > 0}
          onUndo={undo}
        />
        {screen !== 'files' && saveState !== 'saved' && (
          <p className={styles.unsaved}>
            <Icon name="warning" size="l" />
            {SAVE_LABELS[saveState]}
          </p>
        )}
        <main ref={main} className={styles.main} tabIndex={-1} aria-label={SCREEN_LABELS[screen]}>
          {screen !== 'config' && <DemoLine isDemo={demo !== null} onLeave={leaveDemo} />}
          {screen === 'files' && <FilesScreen tools={tools} rows={rows} actions={actions} announce={announce} onGo={() => setScreen('movements')} onEdit={() => setScreen('config')} />}
          {screen === 'config' && <ConfigScreen history={history} dispatch={dispatch} announce={announce} message={message} onFiles={() => setScreen('files')} />}
          {screen === 'movements' && <MovementsScreen history={history} rows={rows} dispatch={dispatch} announce={announce} message={message} onFiles={() => setScreen('files')} />}
        </main>
        <output className="visually-hidden">
          <span key={message.number}>{message.text}</span>
        </output>
      </div>
    </LettersContext>
  )
}

/** Says what is on the page after the demo. */
function describeLeaving(demo: SessionHistory['demo']): string {
  if (demo && demo.before.session.files.length > 0) return 'The invented data is gone. Your files are back.'
  return demo && hasConfig(demo.before.session) ? 'The invented data is gone. Your settings and rules are back.' : 'The invented data is gone.'
}

/** Undoes with Cmd+Z or Ctrl+Z, except inside a text field, where the browser undoes the typing. A dialog that asks to confirm something can stop it, because the change would be behind it. */
function useUndoKeys(undo: () => void, isStoppedByDialogs: boolean) {
  useEffect(() => {
    /** Tells the undo of the page from all the other keys. */
    const handleKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey || event.key.toLowerCase() !== 'z' || isTextField(event.target)) return
      if (isStoppedByDialogs && document.querySelector('dialog[open]')) return
      event.preventDefault()
      undo()
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  })
}
