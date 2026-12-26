import { useRef, useState } from 'react'
import { findDifferences, listSavedRules } from '../../core/names.ts'
import { writeSession } from '../../core/session-file.ts'
import { forgetBefore } from '../../core/session.ts'
import { Dialog } from '../controls/Dialog.tsx'
import { IconButton, IconFileField } from '../controls/IconButton.tsx'
import { MainButton } from '../controls/MainButton.tsx'
import { SAVE_LABELS, showCount } from '../labels.ts'
import { downloadText } from '../load-files.ts'
import { describeSession } from '../session-store.ts'
import type { SessionTools } from '../useSession.ts'
import { Choices, DataCard } from './DataCard.tsx'
import type { FileActions } from './useFileActions.ts'

/** Work in progress: open, download and clear it. */
export function SessionCard({ tools, actions, announce }: { tools: SessionTools; actions: FileActions; announce: (text: string) => void }) {
  const notes = actions.notes.session
  const card = useRef<HTMLElement>(null)
  const [isClearing, setIsClearing] = useState(false)
  const { history, saveState, damaged, onForgetDamaged, onClear } = tools
  const isEmpty = describeSession(history) === null
  const missing = findDifferences(listSavedRules(history.session.names), history.downloaded.rules).size

  /** Starts again, with or without settings and saved names. */
  const clear = (keep: 'settings' | 'nothing') => {
    onClear(keep)
    setIsClearing(false)
    announce(keep === 'nothing' ? 'Everything was deleted from this browser.' : 'New session started.')
  }

  return (
    <DataCard
      ref={card}
      title="Session"
      status={SAVE_LABELS[saveState]}
      notes={damaged === null ? notes : [...notes, 'The last session could not be read. You can download it as it is.']}
      isWarning={saveState !== 'saved' || damaged !== null || notes.length > 0}
      actions={
        <>
          <IconFileField icon="upload" label="Open a saved session" onChoose={actions.onSession} />
          <IconButton icon="download" iconSize={22} label="Download the session" isDisabled={isEmpty} onClick={() => downloadText(writeSession(forgetBefore(history)), 'pari-e-patta-session.json')} />
          <IconButton
            icon="trash"
            iconSize={22}
            label={history.demo ? 'Clear the session. Only for your own data' : 'Clear the session'}
            isDisabled={history.demo !== null || (isEmpty && damaged === null)}
            onClick={() => setIsClearing(true)}
          />
        </>
      }
    >
      {damaged !== null && (
        <Choices>
          <MainButton isQuiet icon="download" onClick={() => downloadText(damaged, 'pari-e-patta-damaged-session.json')}>
            Download the damaged session
          </MainButton>
          <MainButton
            isQuiet
            icon="trash"
            onClick={() => {
              onForgetDamaged()
              announce('The damaged session was deleted.')
              // This button goes away with it
              card.current?.focus()
            }}
          >
            Delete it
          </MainButton>
        </Choices>
      )}
      {isClearing && (
        <Dialog title="Clear the session" onClose={() => setIsClearing(false)}>
          <p>The movements and your answers are deleted from this browser. This cannot be undone.</p>
          {missing > 0 && (
            <p>
              <strong>{showCount(missing, 'change')} to the saved names not downloaded yet.</strong> If you delete everything, they are lost.
            </p>
          )}
          <Choices>
            <MainButton onClick={() => clear('settings')}>Start a new session</MainButton>
            <MainButton isQuiet onClick={() => clear('nothing')}>
              Delete everything
            </MainButton>
          </Choices>
          <p>A new session keeps the settings and the saved names. Deleting everything leaves only the theme.</p>
        </Dialog>
      )}
    </DataCard>
  )
}
