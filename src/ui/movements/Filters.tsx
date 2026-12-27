import { useId, useRef, useState, type ReactNode } from 'react'
import { formatDay, parseTypedDay } from '../../core/day.ts'
import { SOURCE_IDS, SOURCES } from '../../core/sources/sources.ts'
import { STATE_LABELS } from '../labels.ts'
import { useLetters } from '../letters.ts'
import { OWNERS, PEOPLE } from '../../core/owner.ts'
import { fillPeriod, isInOrder, WHOLE_PERIOD, type Period } from '../../core/period.ts'
import type { Row } from '../../core/row.ts'
import { countFilters, FIRST_VIEW, isChosen, NO_FILTERS, ROW_STATES, type Filters as ChosenFilters, type View } from '../../core/view.ts'
import { FOCUS_COLUMN, FOCUS_START } from '../controls/focus-group.ts'
import { MainButton } from '../controls/MainButton.tsx'
import { TextField } from '../controls/TextField.tsx'
import styles from './Filters.module.css'

type Props = {
  /** Movements of the period. */
  rows: readonly Row[]
  view: View
  chooseView: (changes: Partial<View>) => void
  period: Period
  /** Days of the files, shown until another period is chosen. */
  coverage: Period
  choosePeriod: (period: Period) => void
  announce: (message: string) => void
}

/** Period and filters. Each filter says how many movements of the period it would show by itself. On a narrow page they are behind a button, closed at first, that says how many are on. */
export function Filters({ rows, view, chooseView, period, coverage, choosePeriod, announce }: Props) {
  const letters = useLetters()
  const [isOpen, setIsOpen] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const id = useId()
  const count = countFilters(view, period)
  const shown = fillPeriod(period, coverage)
  /** Changes one of the two days, or says why it cannot. */
  const chooseDay = (change: Partial<Period>) => {
    const next = { ...period, ...change }
    if (isInOrder(fillPeriod(next, coverage))) choosePeriod(next)
    else announce('“From” cannot be after “To”. Change the other day first.')
  }

  /** Makes the buttons of one filter. */
  const makeOptions = <Key extends keyof ChosenFilters>(key: Key, options: readonly (readonly [ChosenFilters[Key], string])[]) => (
    <div className={styles.options} role="presentation" {...FOCUS_COLUMN}>
      {options.map(([value, label]) => {
        const choice: Partial<View> = { [key]: value }
        const isPressed = view[key] === value
        return (
          <button key={value} type="button" className={styles.option} aria-pressed={isPressed} {...(isPressed && FOCUS_START)} onClick={() => chooseView(choice)}>
            <span>{label}</span>
            <span>{rows.filter((row) => isChosen(row, { ...FIRST_VIEW, ...choice })).length}</span>
          </button>
        )
      })}
    </div>
  )

  /** Shows every day and every choice again. The search stays. */
  const clear = () => {
    choosePeriod(WHOLE_PERIOD)
    chooseView(NO_FILTERS)
    announce('Filters cleared.')
  }

  return (
    <aside className={styles.filters} aria-label="Filters">
      <div className={styles.toggle}>
        <MainButton ref={toggle} icon="caret" isQuiet aria-expanded={isOpen} aria-controls={id} onClick={() => setIsOpen(!isOpen)}>
          Filters{count > 0 && `, ${count} on`}
        </MainButton>
      </div>
      {/* Open while it has the focus, or the focus would be lost if the page became narrow. On a narrow page only the button closes it */}
      <div
        id={id}
        className={styles.all}
        onFocus={() => setIsOpen(true)}
        onBlur={({ currentTarget, relatedTarget }) => {
          if (!currentTarget.contains(relatedTarget) && !toggle.current?.checkVisibility()) setIsOpen(false)
        }}
      >
        <MainButton icon="close" isQuiet isDisabled={count === 0} onClick={clear}>
          Clear the filters
        </MainButton>
        <Slice title="Period">
          <DayField label="From" value={shown.from} coverage={coverage} announce={announce} onChoose={(from) => chooseDay({ from })} />
          <DayField label="To" value={shown.to} coverage={coverage} announce={announce} onChoose={(to) => chooseDay({ to })} />
        </Slice>
        <Slice title="Status" isLast>
          {makeOptions('state', [['all', 'All'], ['unlocked', 'Not locked'], ...ROW_STATES.map((state) => [state, STATE_LABELS[state]] as const)])}
        </Slice>
        <Slice title="Account of">{makeOptions('holder', [['all', 'All'], ...PEOPLE.map((person) => [person, letters[person]] as const)])}</Slice>
        <Slice title="For">{makeOptions('owner', [['all', 'All'], ...OWNERS.map((owner) => [owner, letters[owner]] as const)])}</Slice>
        <Slice title="Source">{makeOptions('source', [['all', 'All'], ...SOURCE_IDS.map((source) => [source, SOURCES[source].label] as const)])}</Slice>
      </div>
    </aside>
  )
}

/** One group of filters with its title. */
function Slice({ title, isLast = false, children }: { title: string; /** After the others, when they are in columns. */ isLast?: boolean; children: ReactNode }) {
  const id = useId()
  return (
    <fieldset aria-labelledby={id} className={isLast ? `${styles.slice} ${styles.last}` : styles.slice}>
      <h2 id={id} className={styles.title}>
        {title}
      </h2>
      {children}
    </fieldset>
  )
}

/** Day of the period, such as 20/12/2026 or 20/12. Empty means as far as the files go. */
function DayField({
  label,
  value,
  coverage,
  onChoose,
  announce,
}: { label: string; value: Temporal.PlainDate | null; onChoose: (day: Temporal.PlainDate | null) => void } & Pick<Props, 'coverage' | 'announce'>) {
  const id = useId()
  /** Chooses the day that was written, or says why it cannot. */
  const choose = (text: string) => {
    const day = parseTypedDay(text, coverage)
    if (day || text.trim() === '') onChoose(day)
    else announce(`“${text.trim()}” is not a day. Write it like 31/12/2026 or 31/12.`)
  }
  return (
    <div className={styles.day}>
      <label htmlFor={id}>{label}</label>
      <TextField id={id} placeholder="dd/mm/yyyy" autoComplete="off" value={value ? formatDay(value) : ''} onCommit={choose} />
    </div>
  )
}
