import { Dialog } from '../controls/Dialog.tsx'
import { MainButton } from '../controls/MainButton.tsx'
import { Choices } from './DataCard.tsx'

type Props = {
  /** Files of the user that are waiting. */
  names: readonly string[]
  onLeave: () => void
  onClose: () => void
}

/** Asks to leave the demo before a file of the user is loaded. */
export function LeaveDemoDialog({ names, onLeave, onClose }: Props) {
  return (
    <Dialog title="Start with your files" onClose={onClose}>
      <p>Your files cannot be mixed with the invented data. If you take it away, what you did with it goes away too, and this is loaded: {names.join(', ')}.</p>
      <Choices>
        <MainButton onClick={onLeave}>Take away the invented data</MainButton>
        <MainButton isQuiet onClick={onClose}>
          Keep it
        </MainButton>
      </Choices>
    </Dialog>
  )
}
