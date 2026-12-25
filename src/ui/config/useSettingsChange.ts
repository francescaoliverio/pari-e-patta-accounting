import { useState, type Dispatch } from 'react'
import type { SessionAction } from '../../core/session.ts'
import { editSettings, isSameSettings, type Settings } from '../../core/settings.ts'

type Props = { settings: Settings; dispatch: Dispatch<SessionAction>; announce: (text: string) => void }

/** Changes the settings, or keeps why it cannot be done. Tells whether they changed. */
export function useSettingsChange({ settings, dispatch, announce }: Props) {
  const [problem, setProblem] = useState<string | null>(null)

  /** Applies a change, or refuses it. */
  const change = (changes: Partial<Settings>): boolean => {
    const result = editSettings(settings, changes)
    if ('problem' in result) {
      setProblem(result.problem)
      announce(`Not saved. ${result.problem}`)
      return false
    }
    setProblem(null)
    if (isSameSettings(result.settings, settings)) return true
    dispatch({ type: 'changeSettings', settings: result.settings })
    announce('Settings changed.')
    return true
  }

  return { change, problem }
}
