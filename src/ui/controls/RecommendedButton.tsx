import type { Dispatch } from 'react'
import { addRecommended } from '../../core/recommended.ts'
import type { Session, SessionAction } from '../../core/session.ts'
import { RECOMMENDED_SUMMARY } from '../../core/sources/recommended.ts'
import { MainButton } from './MainButton.tsx'

type Props = { session: Session; dispatch: Dispatch<SessionAction>; announce: (text: string) => void }

/** Button that adds the recommended rules. It is there only when some are missing. */
export function RecommendedButton({ session, dispatch, announce }: Props) {
  if (addRecommended(session) === session) return null
  /** Adds the rules, and says it. */
  const add = () => {
    dispatch({ type: 'addRecommended' })
    announce(`Recommended rules added: ${RECOMMENDED_SUMMARY}. You can change them like the others.`)
  }
  return (
    <MainButton isQuiet icon="plus" onClick={add} title={`With them, ${RECOMMENDED_SUMMARY}`}>
      Add the recommended rules
    </MainButton>
  )
}
