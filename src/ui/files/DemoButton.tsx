import { useState } from 'react'
import { Dialog } from '../controls/Dialog.tsx'
import { MainButton } from '../controls/MainButton.tsx'
import { Choices } from './DataCard.tsx'

type Props = {
  /** The user already has some settings or rules. */
  hasConfig: boolean
  onDemo: () => void
}

/** Button that loads an invented month, to try the app without a file. It asks before it takes the place of settings and rules. */
export function DemoButton({ hasConfig, onDemo }: Props) {
  const [isAsking, setIsAsking] = useState(false)
  return (
    <>
      <MainButton isQuiet onClick={() => (hasConfig ? setIsAsking(true) : onDemo())}>
        Try it with invented data
      </MainButton>
      {isAsking && (
        <Dialog title="Try it with invented data" onClose={() => setIsAsking(false)}>
          <p>The invented data has its own settings and rules. Yours are put aside, and come back when you press “Start with your files”.</p>
          <Choices>
            <MainButton
              onClick={() => {
                setIsAsking(false)
                onDemo()
              }}
            >
              Use the invented data
            </MainButton>
            <MainButton isQuiet onClick={() => setIsAsking(false)}>
              Keep mine
            </MainButton>
          </Choices>
        </Dialog>
      )}
    </>
  )
}
