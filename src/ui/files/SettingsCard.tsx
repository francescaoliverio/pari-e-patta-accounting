import type { Settings } from '../../core/settings.ts'
import { IconFileField } from '../controls/IconButton.tsx'
import { DataCard } from './DataCard.tsx'

/** Settings: names of the people, texts to exclude and categories. */
export function SettingsCard({ settings, notes, onChoose }: { settings: Settings | null; notes: readonly string[]; onChoose: (file: File) => void }) {
  return (
    <DataCard
      title="Settings"
      status={settings ? 'Loaded' : 'Not loaded'}
      notes={[...notes, ...(settings ? [] : ['Without them the transfers between you are not recognized, and nothing can be copied.'])]}
      isWarning={!settings || notes.length > 0}
      actions={<IconFileField icon="upload" label="Load settings" onChoose={onChoose} />}
    />
  )
}
