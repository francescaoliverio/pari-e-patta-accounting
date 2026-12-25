import { useRef } from 'react'
import { GROUP_KEYS, SORT_KEYS, type View } from '../../core/view.ts'
import { IconButton } from '../controls/IconButton.tsx'
import { Icon } from '../controls/icons/Icon.tsx'
import { SelectBox } from './SelectBox.tsx'
import styles from './Toolbar.module.css'

const GROUP_LABELS: Record<View['groupBy'], string> = { name: 'Name', state: 'Status', category: 'Category', holder: 'Account of', owner: 'For', none: 'Nothing' }
const SORT_LABELS: Record<View['sortBy'], string> = { date: 'Date', name: 'Name', amount: 'Amount', owner: 'For' }

type Props = {
  view: View
  chooseView: (changes: Partial<View>) => void
  isAnyOpen: boolean
  onToggleAll: () => void
  /** Movements that pass the filters, also the ones of a closed group, and how many of them are selected. */
  count: number
  selected: number
  onSelectAll: (isOn: boolean) => void
}

/** Open and close all, select all, search, grouping and sorting. */
export function Toolbar({ view, chooseView, isAnyOpen, onToggleAll, count, selected, onSelectAll }: Props) {
  const search = useRef<HTMLInputElement>(null)
  return (
    <div className={styles.toolbar}>
      <IconButton icon={isAnyOpen ? 'closeAll' : 'openAll'} label={isAnyOpen ? 'Close all' : 'Open all'} onClick={onToggleAll} />
      <SelectBox label="Select all the movements shown" count={count} selected={selected} onSelect={onSelectAll} />
      <div className={`field-group ${styles.find}`}>
        <input ref={search} type="search" aria-label="Find a movement" placeholder="Find" value={view.search} onChange={(event) => chooseView({ search: event.currentTarget.value })} />
        {view.search === '' ? (
          <Icon name="find" size={18} />
        ) : (
          <IconButton
            icon="close"
            iconSize={16}
            label="Clear the search"
            onClick={() => {
              chooseView({ search: '' })
              search.current?.focus()
            }}
          />
        )}
      </div>
      <label className={styles.choice}>
        Group by
        <select value={view.groupBy} onChange={(event) => chooseView({ groupBy: GROUP_KEYS.find((grouping) => grouping === event.currentTarget.value) ?? 'name' })}>
          {GROUP_KEYS.map((grouping) => (
            <option key={grouping} value={grouping}>
              {GROUP_LABELS[grouping]}
            </option>
          ))}
        </select>
      </label>
      <label className={styles.choice}>
        Sort by
        <select value={view.sortBy} onChange={(event) => chooseView({ sortBy: SORT_KEYS.find((sorting) => sorting === event.currentTarget.value) ?? 'date' })}>
          {SORT_KEYS.map((sorting) => (
            <option key={sorting} value={sorting}>
              {SORT_LABELS[sorting]}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}
