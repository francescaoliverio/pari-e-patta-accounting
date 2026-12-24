import { useEffect } from 'react'

/** Ignores the files dropped outside the areas for them. The browser would open them in the place of the app. */
export function useStrayDrops(): void {
  useEffect(() => {
    /** Leaves alone the file fields, that take the files by themselves. */
    const ignore = (event: DragEvent) => {
      if (event.target instanceof HTMLInputElement && event.target.type === 'file') return
      event.preventDefault()
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'none'
    }
    addEventListener('dragover', ignore)
    addEventListener('drop', ignore)
    return () => {
      removeEventListener('dragover', ignore)
      removeEventListener('drop', ignore)
    }
  }, [])
}
