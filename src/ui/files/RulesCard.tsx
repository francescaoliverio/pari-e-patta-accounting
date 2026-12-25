import { useState, type Dispatch } from 'react'
import { findUnlistedCategories } from '../../core/categories.ts'
import { writeNames } from '../../core/names-file.ts'
import { findDifferences, listSavedRules } from '../../core/names.ts'
import { addRecommended } from '../../core/recommended.ts'
import { listChangedNames, sessionReducer, type SessionAction, type SessionHistory } from '../../core/session.ts'
import { Dialog } from '../controls/Dialog.tsx'
import { IconButton, IconFileField } from '../controls/IconButton.tsx'
import { MainButton } from '../controls/MainButton.tsx'
import { showCount } from '../labels.ts'
import { downloadText } from '../load-files.ts'
import { Choices, DataCard } from './DataCard.tsx'

type Props = { history: SessionHistory; dispatch: Dispatch<SessionAction>; notes: readonly string[]; announce: (text: string) => void; onChoose: (file: File) => void }

/** Rules: the names saved for the next times. The file is the only copy that lasts. */
export function RulesCard({ history, dispatch, notes, announce, onChoose }: Props) {
  const [isAsking, setIsAsking] = useState(false)
  const { session, downloaded } = history
  const saved = listSavedRules(session.names)
  const missing = findDifferences(saved, downloaded).size
  const changed = listChangedNames(session)
  const unlisted = findUnlistedCategories(session)

  /** Downloads the saved rules, after saving also the given names. */
  const download = (names: readonly string[]) => {
    const actions: SessionAction[] = names.length > 0 ? [{ type: 'saveNames', names }, { type: 'rulesDownloaded' }] : [{ type: 'rulesDownloaded' }]
    downloadText(writeNames(actions.reduce(sessionReducer, history).downloaded), 'pari-e-patta-rules.json')
    for (const action of actions) dispatch(action)
    setIsAsking(false)
    announce('Rules downloaded.')
  }

  /** Adds the recommended rules, and says it. */
  const addAll = () => {
    dispatch({ type: 'addRecommended' })
    announce('Recommended rules added: top-ups, savings and cashback of Satispay are excluded. You can change them like the others.')
  }

  return (
    <DataCard
      title="Rules"
      status={`${showCount(saved.length, 'name')} saved${missing > 0 ? `, ${missing} not downloaded` : ''}`}
      notes={[...notes, ...(unlisted.length > 0 ? [`Not in the categories of the settings: ${unlisted.join(', ')}.`] : [])]}
      isWarning={notes.length > 0 || unlisted.length > 0}
      actions={
        <>
          <IconFileField icon="upload" label="Load rules" onChoose={onChoose} />
          <IconButton
            icon="download"
            iconSize={22}
            label={missing > 0 ? 'Download the updated rules' : 'Download the rules'}
            hasDot={missing > 0}
            isDisabled={saved.length === 0 && missing === 0}
            onClick={() => (changed.length > 0 ? setIsAsking(true) : download([]))}
          />
        </>
      }
    >
      {addRecommended(session) !== session && (
        <Choices>
          <MainButton isQuiet icon="plus" onClick={addAll} title="Top-ups, savings and cashback of Satispay, always excluded">
            Add the recommended rules
          </MainButton>
        </Choices>
      )}
      {isAsking && (
        <Dialog title="Download the rules" onClose={() => setIsAsking(false)}>
          <p>
            {changed.length === 1 ? '1 name has changed since you saved it' : `${changed.length} names have changed since you saved them`}: {changed.join(', ')}.
          </p>
          <Choices>
            <MainButton onClick={() => download(changed)}>Save the changes and download</MainButton>
            <MainButton isQuiet onClick={() => download([])}>
              Download without the changes
            </MainButton>
          </Choices>
        </Dialog>
      )}
    </DataCard>
  )
}
