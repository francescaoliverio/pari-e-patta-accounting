import { useLayoutEffect, useRef, type RefObject } from 'react'

/** Adds a task to the queue. The task is told whether the session has started again in the meantime. */
type AddTask = (task: (isCurrent: () => boolean) => Promise<void>) => void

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
 * Makes the queue of the files to read. Each one waits for what is already being read, so that files never arrive in a different order.
 * @param clearCount - How many times the session started again.
 */
export function useFileQueue(clearCount: number): AddTask {
  const currentCount = useLatest(clearCount)
  const lastTask = useRef(Promise.resolve())
  return (task) => {
    const start = currentCount.current
    lastTask.current = lastTask.current.then(() => task(() => start === currentCount.current))
  }
}
