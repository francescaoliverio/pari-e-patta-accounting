import { useEffect, useRef } from 'react'
import { findSharedFiles } from '../../core/duplicates.ts'
import { PEOPLE } from '../../core/owner.ts'
import type { Row } from '../../core/row.ts'
import { hasConfig } from '../../core/session.ts'
import { Icon } from '../controls/icons/Icon.tsx'
import { MainButton } from '../controls/MainButton.tsx'
import type { SessionTools } from '../useSession.ts'
import styles from './FilesScreen.module.css'
import { ConfigCard } from './ConfigCard.tsx'
import { DemoButton } from './DemoButton.tsx'
import { LeaveDemoDialog } from './LeaveDemoDialog.tsx'
import { PersonFiles } from './PersonFiles.tsx'
import { SessionCard } from './SessionCard.tsx'
import { useDemoGuard } from './useDemoGuard.ts'
import type { FileActions } from './useFileActions.ts'

type Props = { tools: SessionTools; rows: readonly Row[]; actions: FileActions; announce: (text: string) => void; onGo: () => void; onEdit: () => void }

/** Screen to load the bank files, settings and rules, and a saved session. Without any file, it can also load an invented month. */
export function FilesScreen({ tools, rows, actions: fileActions, announce, onGo, onEdit }: Props) {
  const { session, demo } = tools.history
  const { files, settings } = session
  const { actions, waiting, onConfirm, onCancel } = useDemoGuard(fileActions, demo !== null, () => tools.onClear('beforeDemo'))
  const goButton = useRef<HTMLButtonElement>(null)
  const names = { A: settings.people.A.name || settings.people.A.letter, B: settings.people.B.name || settings.people.B.letter }
  const shared = findSharedFiles(files)
  const disputed = rows.filter(({ isDisputed }) => isDisputed).length

  // The button of the demo goes away with the focus, and the next step is next to it. On a narrow page the line and the files are above, out of view
  const wasDemo = useRef(demo !== null)
  useEffect(() => {
    if (demo && !wasDemo.current && document.activeElement === document.body) {
      goButton.current?.focus({ preventScroll: true })
      scrollTo(0, 0)
    }
    wasDemo.current = demo !== null
  }, [demo])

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
          {files.length === 0 &&
            actions.notes.demo.map((note) => (
              <strong key={note}>
                {note}
                <br />
              </strong>
            ))}
          Everything stays in this browser. Nothing is sent anywhere.
          {disputed > 0 && (
            <>
              <br />
              <strong>{disputed === 1 ? '1 payment is' : `${disputed} payments are`} approved in one file and cancelled in another: look in “To review”.</strong>
            </>
          )}
        </p>
        <div className={styles.buttons}>
          {files.length === 0 && <DemoButton hasConfig={hasConfig(session)} onDemo={actions.onDemo} />}
          <MainButton ref={goButton} isLarge isDisabled={files.length === 0} onClick={onGo} title={files.length === 0 ? 'Add a bank file first' : undefined}>
            Go to the movements
            <Icon name="arrowRight" size={22} />
          </MainButton>
        </div>
      </div>
      {/* A new dialog for each question: the one that is closing would also close the next */}
      {waiting && <LeaveDemoDialog key={waiting.number} names={waiting.names} onLeave={onConfirm} onClose={onCancel} />}
    </div>
  )
}
