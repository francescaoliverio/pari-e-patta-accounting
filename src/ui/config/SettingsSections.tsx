import { useId, useRef, type Dispatch } from 'react'
import type { Person } from '../../core/movement.ts'
import { PEOPLE } from '../../core/owner.ts'
import type { SessionAction } from '../../core/session.ts'
import { hasAccountNames, isSameSettings, type Settings } from '../../core/settings.ts'
import { NotDownloaded } from '../controls/Dot.tsx'
import { Icon } from '../controls/icons/Icon.tsx'
import { ListFields } from '../controls/ListFields.tsx'
import { MainButton } from '../controls/MainButton.tsx'
import { TextField } from '../controls/TextField.tsx'
import { ConfigSection } from './ConfigSection.tsx'
import styles from './ConfigScreen.module.css'
import { useSettingsChange } from './useSettingsChange.ts'

type Props = { settings: Settings; /** Settings of the last file loaded or downloaded. */ downloaded: Settings; dispatch: Dispatch<SessionAction>; announce: (text: string) => void }

/** Makes the function that tells whether a part of the settings is different from the file. */
function createComparer({ settings, downloaded }: Props) {
  return (take: (settings: Settings) => unknown) => !isSameSettings(settings, downloaded, take)
}

type FieldProps = { label: string; size: 'letter' | 'name'; isChanged: boolean; value: string; placeholder?: string; onCommit: (text: string) => void }

/** Text field with its label. */
function Field({ label, size, isChanged, ...props }: FieldProps) {
  const id = useId()
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <TextField {...props} id={id} className={styles[size]} aria-describedby={isChanged ? `${id}-state` : undefined} />
      {isChanged && <NotDownloaded id={`${id}-state`} isShort />}
    </div>
  )
}

/** The two people: their letter in the sheet, their name on the page, and how the banks write them. */
export function PeopleSection(props: Props) {
  const { settings } = props
  const { people, both } = settings
  const isChanged = createComparer(props)
  const { change, problem } = useSettingsChange(props)
  /** Changes one of the two people. */
  const changePerson = (person: Person, changes: Partial<Settings['people'][Person]>) => change({ people: { ...people, [person]: { ...people[person], ...changes } } })
  return (
    <ConfigSection
      title="People"
      hint="The letters go in the column “For” of the sheet. The names of the accounts are needed to recognize the transfers between you."
      isChanged={isChanged((all) => [all.people, all.both])}
      isOpen={!hasAccountNames(settings)}
      problem={problem}
    >
      <div className={styles.people}>
        {PEOPLE.map((person, index) => {
          const { letter, name, accountNames } = people[person]
          return (
            <fieldset key={person} className={styles.person}>
              <legend>{index === 0 ? 'First person' : 'Second person'}</legend>
              <Field label="Letter" size="letter" isChanged={isChanged((all) => all.people[person].letter)} value={letter} onCommit={(text) => changePerson(person, { letter: text })} />
              <Field
                label="Name"
                size="name"
                isChanged={isChanged((all) => all.people[person].name)}
                value={name}
                placeholder="Shown on the page"
                onCommit={(text) => changePerson(person, { name: text })}
              />
              <ListFields
                lists={[
                  {
                    key: 'accountNames',
                    label: 'Names of the account',
                    hint: 'As the banks write them, one for each line, such as “Alice Black”. The order of the words makes no difference.',
                    isChanged: isChanged((all) => all.people[person].accountNames),
                    lines: accountNames,
                  },
                ]}
                onSave={(read) => changePerson(person, { accountNames: read('accountNames') })}
              />
            </fieldset>
          )
        })}
      </div>
      <Field label="Letter for both" size="letter" isChanged={isChanged((all) => all.both)} value={both} onCommit={(text) => change({ both: text })} />
    </ConfigSection>
  )
}

/** Categories of the menus, and the ones that are income. */
export function CategoriesSection(props: Props & { /** Categories of the income and of the rules that are not in the whole list. */ unlisted: readonly string[] }) {
  const { settings, unlisted } = props
  const { categories, incomeCategories } = settings
  const { change, problem } = useSettingsChange(props)
  const content = useRef<HTMLDivElement>(null)
  const isChanged = createComparer(props)
  return (
    <ConfigSection
      title="Categories"
      hint="One for each line, written as in the sheet. The menus keep this order."
      count={categories.length === 1 ? '1 category' : `${categories.length} categories`}
      isChanged={isChanged((all) => [all.categories, all.incomeCategories])}
      problem={problem}
    >
      <div ref={content} tabIndex={-1} className={styles.group}>
        {/* With a refused change, the fields have what is not saved yet: adding here would lose it */}
        {unlisted.length > 0 && problem === null && (
          <div className={styles.missing}>
            <Icon name="warning" size="l" />
            <p>Used in the income or in the rules, but not in all the categories: {unlisted.join(', ')}.</p>
            <MainButton
              isQuiet
              icon="plus"
              onClick={() => {
                change({ categories: [...categories, ...unlisted] })
                // The button goes away with the warning
                content.current?.focus()
              }}
            >
              Add them
            </MainButton>
          </div>
        )}
        <ListFields
          lists={[
            { key: 'categories', label: 'All the categories', isChanged: isChanged((all) => all.categories), lines: categories },
            { key: 'always', label: 'Always income', hint: 'Copied in the income tab.', isChanged: isChanged((all) => all.incomeCategories.always), lines: incomeCategories.always },
            {
              key: 'onlyPositive',
              label: 'Income when money comes in',
              hint: 'Copied in the income tab only when the amount is positive, such as a gift you receive.',
              isChanged: isChanged((all) => all.incomeCategories.onlyPositive),
              lines: incomeCategories.onlyPositive,
            },
          ]}
          onSave={(read) => change({ categories: read('categories'), incomeCategories: { always: read('always'), onlyPositive: read('onlyPositive') } })}
        />
      </div>
    </ConfigSection>
  )
}

/** What to take off the names of the bank files. */
export function CleaningSection(props: Props) {
  const { settings } = props
  const { keepAfter, remove } = settings.nameCleaning
  const isChanged = createComparer(props)
  const { change, problem } = useSettingsChange(props)
  return (
    <ConfigSection
      title="Names from the bank"
      hint="What to take off the names that no rule recognizes. One text for each line. Capitals make no difference."
      isChanged={isChanged((all) => all.nameCleaning)}
      problem={problem}
    >
      <ListFields
        lists={[
          {
            key: 'keepAfter',
            label: 'Keep only what comes after',
            hint: '“SumUp *” makes “Bar Sunny” of “SumUp  *Bar Sunny”.',
            isChanged: isChanged((all) => all.nameCleaning.keepAfter),
            lines: keepAfter,
          },
          {
            key: 'remove',
            label: 'Take off',
            hint: '“Srl” also takes off “S.r.l.”. A text with dots, such as “S.A.”, needs its dots.',
            isChanged: isChanged((all) => all.nameCleaning.remove),
            lines: remove,
          },
        ]}
        onSave={(read) => change({ nameCleaning: { keepAfter: read('keepAfter'), remove: read('remove') } })}
      />
    </ConfigSection>
  )
}
