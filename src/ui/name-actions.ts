import type { SavedState } from '../core/names.ts'
import type { SessionAction } from '../core/session.ts'

/** Changes of names, texts, defaults and saved rules. */
export type NameChange = Extract<SessionAction, { name: string; type: 'addText' | 'removeText' | 'setDefault' | 'forgetName' }> | Extract<SessionAction, { type: 'renameGroup' | 'saveNames' }>

/** What the dialog of a name can do. */
export type NameActions = {
  /** Applies a change, and says it. */
  change: (action: NameChange, message: string) => void
  /** Gives a new name to all the movements of a name. */
  rename: (from: string, typed: string) => void
  /** Saves a name for the next times, or forgets it when it is already saved as it is. */
  toggleSaved: (name: string, saved: SavedState) => void
}
