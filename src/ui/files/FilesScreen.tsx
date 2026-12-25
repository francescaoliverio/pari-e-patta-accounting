import { findSharedFiles } from '../../core/duplicates.ts'
import { PEOPLE } from '../../core/owner.ts'
import type { Row } from '../../core/row.ts'
import { Icon } from '../controls/icons/Icon.tsx'
import { MainButton } from '../controls/MainButton.tsx'
import type { SessionTools } from '../useSession.ts'
import styles from './FilesScreen.module.css'
import { ConfigCard } from './ConfigCard.tsx'
import { PersonFiles } from './PersonFiles.tsx'
import { SessionCard } from './SessionCard.tsx'
import type { FileActions } from './useFileActions.ts'

type Props = { tools: SessionTools; rows: readonly Row[]; actions: FileActions; announce: (text: string) => void; onGo: () => void; onEdit: () => void }

/** Screen to load the bank files, settings and rules, and a saved session. */
export function FilesScreen({ tools, rows, actions, announce, onGo, onEdit }: Props) {
  const { files, settings } = tools.history.session
  const names = { A: settings.people.A.name || settings.people.A.letter, B: settings.people.B.name || settings.people.B.letter }
  const shared = findSharedFiles(files)
  const disputed = rows.filter(({ isDisputed }) => isDisputed).length
  return (
    <div className={styles.screen}>
      <div className={styles.row}>
        {PEOPLE.map((holder) => (
          <PersonFiles
            key={holder}
            holder={holder}
            names={names}
            files={files.filter((file) => file.holder === holder)}
            shared={shared}
            refused={actions.notes.refused.filter((file) => file.holder === holder)}
            onImport={actions.onImport}
          />
        ))}
      </div>
      <div className={styles.row}>
        <ConfigCard history={tools.history} dispatch={tools.dispatch} notes={actions.notes.config} announce={announce} onChoose={actions.onConfig} onEdit={onEdit} />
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
