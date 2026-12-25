import type { Dispatch } from 'react'
import { findUnlistedCategories } from '../../core/categories.ts'
import type { SessionAction, SessionHistory } from '../../core/session.ts'
import { MainButton } from '../controls/MainButton.tsx'
import type { Message } from '../labels.ts'
import styles from './ConfigScreen.module.css'
import { RulesSection } from './RulesSection.tsx'
import { CategoriesSection, CleaningSection, PeopleSection } from './SettingsSections.tsx'

type Props = { history: SessionHistory; dispatch: Dispatch<SessionAction>; announce: (text: string) => void; message: Message; onFiles: () => void }

/** Screen to see and change the settings and the rules, also to write the first ones without a file. */
export function ConfigScreen({ history, dispatch, announce, message, onFiles }: Props) {
  const { session, downloaded } = history
  const tools = { settings: session.settings, downloaded: downloaded.settings, dispatch, announce }
  return (
    <div className={styles.screen}>
      <PeopleSection {...tools} />
      <CategoriesSection {...tools} unlisted={findUnlistedCategories(session)} />
      <CleaningSection {...tools} />
      <RulesSection session={session} downloaded={downloaded.rules} dispatch={dispatch} announce={announce} message={message} />
      <div className={styles.end}>
        <p>Every change applies at once, and Undo takes it back. To keep the settings for the next times, download them from the files page.</p>
        <MainButton onClick={onFiles}>Go to the files</MainButton>
      </div>
    </div>
  )
}
