import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useReducer, useRef, useState, type Dispatch } from 'react'
import { EMPTY_HISTORY, sessionReducer, type Kept, type SessionAction, type SessionHistory } from '../core/session.ts'
import { describeSession, forgetDamaged, loadSession, parseSession, saveSession, SESSION_KEY, type SaveState } from './session-store.ts'

/** Gives the storage of the browser. It fails where the storage is blocked. */
const getStorage = () => localStorage

/** The session, and how it is kept in the browser. */
export type SessionTools = {
  history: SessionHistory
  dispatch: Dispatch<SessionAction>
  saveState: SaveState
  /** Text of a session that could not be read. */
  damaged: string | null
  onForgetDamaged: () => void
  /** Starts again in all the tabs, with the settings and the saved names, with nothing, or with what was there before the demo. */
  onClear: (keep: Kept) => void
  /** How many times it started again: what was being read before does not belong to the new session. */
  clearCount: number
}

/** Holds the session, saves it in the browser after each change, and follows what another tab does. */
export function useSession(): SessionTools {
  const [stored] = useState(() => loadSession(getStorage))
  const [history, dispatch] = useReducer(sessionReducer, stored.saved ? { ...stored.saved, past: [] } : EMPTY_HISTORY)
  const [saveState, setSaveState] = useState(stored.state)
  const [damaged, setDamaged] = useState(stored.damaged)
  const [clearCount, setClearCount] = useState(0)
  const text = useMemo(() => describeSession(history), [history])
  /** What is in the browser now. A tab writes only what is different, or two tabs would answer each other forever. */
  const lastText = useRef(text)

  // Before anything else can happen: later, another tab could save in the meantime, and this older text would replace it
  useLayoutEffect(() => {
    if (text === lastText.current || saveState === 'other') return
    lastText.current = text
    setSaveState(saveSession(getStorage, text))
  }, [text, saveState])

  /** Takes the session that another tab has saved. The one that was here can be undone. */
  const follow = (found: string | null) => {
    if (found === lastText.current) return
    // A session that disappears was not always deleted by the user: the work on the page stays, and is saved with the next change
    const saved = found === null ? null : parseSession(found)
    if (found !== null && !saved) {
      setSaveState('other')
      return
    }
    lastText.current = saved && describeSession({ ...saved, past: [] })
    setSaveState('saved')
    if (saved) dispatch({ type: 'follow', saved })
  }

  /** Starts again in this tab. */
  const clear = (keep: Kept) => {
    if (keep === 'nothing') {
      forgetDamaged(getStorage)
      setDamaged(null)
      // Also when this tab was not saving: nothing must be left behind
      lastText.current = null
      setSaveState(saveSession(getStorage, null))
    }
    dispatch({ type: 'clear', keep })
    setClearCount((count) => count + 1)
  }

  /** Starts again like another tab. */
  const handleCleared = (keep: Kept) => {
    // After the demo the other tab may already have added and saved a file of the user: this one must not write over it
    if (keep === 'beforeDemo') lastText.current = describeSession(sessionReducer(history, { type: 'clear', keep }))
    clear(keep)
  }

  // If saving did not work, what is in the browser is older than the page
  const tellOtherTabs = useOtherTabs({ onFound: follow, onCleared: handleCleared, canCheck: saveState === 'saved' })

  /** Deletes the session that could not be read, and uses the room it leaves. */
  const onForgetDamaged = () => {
    forgetDamaged(getStorage)
    setDamaged(null)
    if (saveState !== 'other') setSaveState(saveSession(getStorage, text))
  }

  /** Starts again everywhere. */
  const onClear = (keep: Kept) => {
    clear(keep)
    tellOtherTabs(keep)
  }

  return { history, dispatch, saveState, damaged, onForgetDamaged, onClear, clearCount }
}

type OtherTabs = {
  /** Receives what is in the browser now, `null` when there is no session. */
  onFound: (found: string | null) => void
  /** Another tab started again. */
  onCleared: (keep: Kept) => void
  /** Whether to look again when the tab comes back to the front. A tab that was asleep can have missed a change. */
  canCheck: boolean
}

/** Listens to what the other tabs save. Gives the function that tells them to start again: from the storage alone they could not know that it was done on purpose. */
function useOtherTabs({ onFound, onCleared, canCheck }: OtherTabs): (keep: Kept) => void {
  const channel = useRef<BroadcastChannel | null>(null)
  const handleFound = useEffectEvent(onFound)
  const handleCleared = useEffectEvent(onCleared)
  const checkAgain = useEffectEvent(() => {
    if (document.visibilityState !== 'visible' || !canCheck) return
    try {
      handleFound(getStorage().getItem(SESSION_KEY))
    } catch {
      // Not readable is not the same as empty: the work on the page stays
    }
  })

  useEffect(() => {
    const stop = new AbortController()
    const tabs = new BroadcastChannel(SESSION_KEY)
    channel.current = tabs
    /** Follows only the session. Without a key the whole storage was emptied. */
    const handleStorage = ({ key, newValue }: StorageEvent) => {
      if (key === SESSION_KEY || key === null) handleFound(newValue)
    }
    /** Starts again like the other tab. */
    const handleMessage = ({ data }: MessageEvent<unknown>) => {
      if (data === 'settings' || data === 'nothing' || data === 'beforeDemo') handleCleared(data)
    }
    /** Looks again when the tab comes back. */
    const handleVisibility = () => checkAgain()
    addEventListener('storage', handleStorage, stop)
    tabs.addEventListener('message', handleMessage, stop)
    document.addEventListener('visibilitychange', handleVisibility, stop)
    return () => {
      stop.abort()
      tabs.close()
    }
  }, [])

  return (keep) => channel.current?.postMessage(keep)
}
