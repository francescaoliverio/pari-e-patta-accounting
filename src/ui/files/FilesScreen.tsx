import { findSharedFiles } from '../../core/duplicates.ts'
import type { Row } from '../../core/row.ts'
import { Icon } from '../controls/icons/Icon.tsx'
import { MainButton } from '../controls/MainButton.tsx'
import type { SessionTools } from '../useSession.ts'
import styles from './FilesScreen.module.css'
import { PersonFiles } from './PersonFiles.tsx'
import { RulesCard } from './RulesCard.tsx'
import { SessionCard } from './SessionCard.tsx'
import { SettingsCard } from './SettingsCard.tsx'
import type { FileActions } from './useFileActions.ts'

type Props = { tools: SessionTools; rows: readonly Row[]; actions: FileActions; announce: (text: string) => void; onGo: () => void }

/** Screen to load the bank files, the settings, the rules and a saved session. */
export function FilesScreen({ tools, rows, actions, announce, onGo }: Props) {
  const { files } = tools.history.session
  const shared = findSharedFiles(files)
  const disputed = rows.filter(({ isDisputed }) => isDisputed).length
  return (
    <div className={styles.screen}>
      <div className={styles.row}>
        {(['F', 'M'] as const).map((holder) => (
          <PersonFiles
            key={holder}
            holder={holder}
            files={files.filter((file) => file.holder === holder)}
            shared={shared}
            refused={actions.notes.refused.filter((file) => file.holder === holder)}
            onImport={actions.onImport}
          />
        ))}
      </div>
      <div className={styles.row}>
        <SettingsCard settings={tools.history.session.settings} notes={actions.notes.settings} onChoose={actions.onSettings} />
        <RulesCard history={tools.history} dispatch={tools.dispatch} notes={actions.notes.rules} announce={announce} onChoose={actions.onRules} />
        <SessionCard tools={tools} actions={actions} announce={announce} />
      </div>
      <div className={styles.end}>
        <p>
          Everything stays in this browser. Nothing is sent anywhere.
          {disputed > 0 && (
            <>
              <br />
              <strong>{disputed === 1 ? '1 payment is' : `${disputed} payments are`} approved in one file and cancelled in another: look in “To review”.</strong>
            </>
          )}
        </p>
        <MainButton isLarge isDisabled={files.length === 0} onClick={onGo} title={files.length === 0 ? 'Add a bank file first' : undefined}>
          Go to the movements
          <Icon name="arrowRight" size={22} />
        </MainButton>
      </div>
    </div>
  )
}
