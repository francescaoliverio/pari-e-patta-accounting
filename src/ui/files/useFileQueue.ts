import { useLayoutEffect, useRef, type RefObject } from 'react'

/** Reads the files one after the other. */
type FileQueue = {
  /** Waits for what is already being read, so that files never arrive in a different order. The task is told whether the session has started again in the meantime. */
  run: (task: (isCurrent: () => boolean) => Promise<void>) => void
  /** Goes up when the user chooses some files, and when they are read. */
  changes: RefObject<number>
}

/**
 * Keeps a value for the code that runs later, when the page can have a newer one.
 * @param value - Value of the page as it is now.
 */
export function useLatest<Value>(value: Value): RefObject<Value> {
  const latest = useRef(value)
  useLayoutEffect(() => {
    latest.current = value
  }, [value])
  return latest
}

/**
 * Makes the queue of the files to read.
 * @param clearCount - How many times the session started again.
 */
export function useFileQueue(clearCount: number): FileQueue {
  const currentCount = useLatest(clearCount)
  const lastTask = useRef(Promise.resolve())
  const changes = useRef(0)
  /** Adds a task to the queue. */
  const run: FileQueue['run'] = (task) => {
    const start = currentCount.current
    changes.current += 1
    lastTask.current = lastTask.current.then(async () => {
      await task(() => start === currentCount.current)
      changes.current += 1
    })
  }
  return { run, changes }
}
