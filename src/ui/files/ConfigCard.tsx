import { useState, type Dispatch } from 'react'
import { findUnlistedCategories } from '../../core/categories.ts'
import { writeConfig } from '../../core/config-file.ts'
import { findDifferences } from '../../core/names.ts'
import { listChangedNames, sessionReducer, takeConfig, type SessionAction, type SessionHistory } from '../../core/session.ts'
import { hasAccountNames, isSameSettings } from '../../core/settings.ts'
import { Dialog } from '../controls/Dialog.tsx'
import { IconButton, IconFileField } from '../controls/IconButton.tsx'
import { MainButton } from '../controls/MainButton.tsx'
import { RecommendedButton } from '../controls/RecommendedButton.tsx'
import { showCount } from '../labels.ts'
import { downloadText } from '../load-files.ts'
import { Choices, DataCard } from './DataCard.tsx'

type Props = {
  history: SessionHistory
  dispatch: Dispatch<SessionAction>
  notes: readonly string[]
  announce: (text: string) => void
  onChoose: (file: File) => void
  /** Opens the screen of the settings and the rules. */
  onEdit: () => void
}

/** Settings and rules: people, categories, and the names saved for the next times. The file is the only copy that lasts. */
export function ConfigCard({ history, dispatch, notes, announce, onChoose, onEdit }: Props) {
  const [isAsking, setIsAsking] = useState(false)
  const { session, downloaded } = history
  const { settings, rules } = takeConfig(session)
  const missing = findDifferences(rules, downloaded.rules).size
  const hasChanged = missing > 0 || !isSameSettings(settings, downloaded.settings)
  const changed = listChangedNames(session)
  const unlisted = findUnlistedCategories(session)
  const warnings = [
    ...(hasAccountNames(settings) ? [] : ['Without the names of the two people, the transfers between you are not recognized, and nothing can be copied.']),
    ...(unlisted.length > 0 ? [`Not in your categories: ${unlisted.join(', ')}.`] : []),
  ]

  /** Downloads settings and saved rules, after saving also the given names. */
  const download = (names: readonly string[]) => {
    const actions: SessionAction[] = names.length > 0 ? [{ type: 'saveNames', names }, { type: 'configDownloaded' }] : [{ type: 'configDownloaded' }]
    downloadText(writeConfig(actions.reduce(sessionReducer, history).downloaded), 'pari-e-patta-settings.json')
    for (const action of actions) dispatch(action)
    setIsAsking(false)
    announce('Settings and rules downloaded.')
  }

  return (
    <DataCard
      title="Settings and rules"
      status={`${showCount(rules.length, 'name')} saved${missing > 0 ? `, ${missing} not downloaded` : ''}`}
      notes={[...notes, ...warnings]}
      isWarning={notes.length > 0 || warnings.length > 0}
      actions={
        <>
          <IconFileField icon="upload" label="Load settings and rules" onChoose={onChoose} />
          <IconButton
            icon="download"
            iconSize={22}
            label={hasChanged ? 'Download the updated settings and rules' : 'Download settings and rules'}
            hasDot={hasChanged}
            onClick={() => (changed.length > 0 ? setIsAsking(true) : download([]))}
          />
        </>
      }
    >
      <Choices>
        <MainButton isQuiet icon="sliders" onClick={onEdit}>
          View and change
        </MainButton>
        <RecommendedButton session={session} dispatch={dispatch} announce={announce} />
      </Choices>
      {isAsking && (
        <Dialog title="Download settings and rules" onClose={() => setIsAsking(false)}>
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
