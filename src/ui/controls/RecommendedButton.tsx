import type { Dispatch } from 'react'
import { addRecommended } from '../../core/recommended.ts'
import type { Session, SessionAction } from '../../core/session.ts'
import { MainButton } from './MainButton.tsx'

type Props = { session: Session; dispatch: Dispatch<SessionAction>; announce: (text: string) => void }

/** Button that adds the recommended rules. It is there only when some are missing. */
export function RecommendedButton({ session, dispatch, announce }: Props) {
  if (addRecommended(session) === session) return null
  /** Adds the rules, and says it. */
  const add = () => {
    dispatch({ type: 'addRecommended' })
    announce('Recommended rules added: top-ups, savings and cashback of Satispay are excluded, and the names are shorter. You can change them like the others.')
  }
  return (
    <MainButton isQuiet icon="plus" onClick={add} title="Top-ups, savings and cashback of Satispay always excluded, and names without SumUp or the kind of company">
      Add the recommended rules
    </MainButton>
  )
}
