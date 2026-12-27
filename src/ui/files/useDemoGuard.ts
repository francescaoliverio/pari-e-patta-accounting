import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import type { FileActions } from './useFileActions.ts'

/** Files of the user that wait for an answer, and what to do with them. */
type Waiting = {
  /** Tells a question from the next one, also when it is about the same files. */
  number: number
  names: readonly string[]
  load: () => void
}

type Guard = {
  /** The same actions, that during the demo wait for the answer of the user. */
  actions: FileActions
  waiting: Waiting | null
  /** Leaves the demo, and loads the files that were waiting. */
  onConfirm: () => void
  onCancel: () => void
}

/** Stops the files of the user during the demo, so that they are never mixed with the invented ones. */
export function useDemoGuard(actions: FileActions, isDemo: boolean, onLeaveDemo: () => void): Guard {
  const [waiting, setWaiting] = useState<Waiting | null>(null)
  const count = useRef(0)
  /** Loads some files now, or after the answer. */
  const guard = (names: readonly string[], load: () => void) => {
    count.current += 1
    if (isDemo) setWaiting({ number: count.current, names, load })
    else load()
  }
  /** Imports the bank files of a person. */
  const onImport: FileActions['onImport'] = (files, holder) => {
    const names = files.map(({ name }) => name)
    guard(names, () => actions.onImport(files, holder))
  }
  /** Loads settings and rules. */
  const onConfig = (file: File) => guard([file.name], () => actions.onConfig(file))
  /** Opens a saved session. */
  const onSession = (file: File) => guard([file.name], () => actions.onSession(file))

  /** Leaves the demo, and then loads what was waiting. */
  const onConfirm = () => {
    // The page must know that the demo is over before a file starts to be read
    flushSync(() => {
      setWaiting(null)
      onLeaveDemo()
    })
    waiting?.load()
  }
  /** Forgets the files that were waiting. */
  const onCancel = () => setWaiting(null)

  return { actions: { ...actions, onImport, onConfig, onSession }, waiting, onConfirm, onCancel }
}
