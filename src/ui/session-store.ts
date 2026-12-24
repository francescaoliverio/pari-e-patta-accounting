import { parseJson } from '../core/json.ts'
import { readSession, writeSession, type SavedSession } from '../core/session-file.ts'
import { EMPTY_HISTORY, type SessionHistory } from '../core/session.ts'

export const SESSION_KEY = 'session'

/** A session that could not be read is moved here, so that the new work does not replace it. */
const DAMAGED_KEY = 'session-damaged'

/** Gives the part of the storage that is used here. Asking for it is already an error where it is blocked. */
export type GetStorage = () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/** How the saving in the browser is going. `other`: another tab saved something that this one cannot read. */
export type SaveState = 'saved' | 'full' | 'blocked' | 'other'

/** What was found in the browser when the page opened. */
export type StoredSession = {
  saved: SavedSession | null
  /** Text of a session that could not be read, for the user to download. */
  damaged: string | null
  state: SaveState
}

/**
 * Reads the session kept in the browser. It never fails: the page must work also without it.
 * @param getStorage - Gives the storage of the browser.
 */
export function loadSession(getStorage: GetStorage): StoredSession {
  try {
    const storage = getStorage()
    const text = storage.getItem(SESSION_KEY)
    if (text === null) return { saved: null, damaged: storage.getItem(DAMAGED_KEY), state: 'saved' }
    const saved = parseSession(text)
    if (saved) return { saved, damaged: storage.getItem(DAMAGED_KEY), state: 'saved' }
    // First out and then in, because there may not be room for two
    storage.removeItem(SESSION_KEY)
    putAside(storage, text)
    return { saved: null, damaged: text, state: 'saved' }
  } catch {
    return { saved: null, damaged: null, state: 'blocked' }
  }
}

/**
 * Puts a damaged session aside. If it does not fit it is still on the page, to be downloaded.
 * @param storage - Storage of the browser.
 * @param text - Text that could not be read.
 */
function putAside(storage: ReturnType<GetStorage>, text: string): void {
  try {
    storage.setItem(DAMAGED_KEY, text)
  } catch {
    // The page still has the text
  }
}

/**
 * Keeps the session in the browser. An empty one leaves nothing behind.
 * @param getStorage - Gives the storage of the browser.
 * @param text - Session as text, or `null` when there is nothing to keep.
 */
export function saveSession(getStorage: GetStorage, text: string | null): SaveState {
  try {
    if (text === null) getStorage().removeItem(SESSION_KEY)
    else getStorage().setItem(SESSION_KEY, text)
    return 'saved'
  } catch (error) {
    return error instanceof DOMException && error.name === 'QuotaExceededError' ? 'full' : 'blocked'
  }
}

/**
 * Forgets the session that could not be read.
 * @param getStorage - Gives the storage of the browser.
 */
export function forgetDamaged(getStorage: GetStorage): void {
  try {
    getStorage().removeItem(DAMAGED_KEY)
  } catch {
    // Where the storage is blocked there is nothing to forget
  }
}

/**
 * Reads the text of a session, or gives `null` if it is damaged or of another version.
 * @param text - Text found in the browser.
 */
export function parseSession(text: string): SavedSession | null {
  try {
    return readSession(parseJson(text))
  } catch {
    return null
  }
}

/**
 * Writes what is kept in the browser, or `null` when the session is empty.
 * @param history - Current session.
 */
export function describeSession(history: SessionHistory): string | null {
  const text = writeSession(history)
  return text === writeSession(EMPTY_HISTORY) ? null : text
}
