import { describe, expect, it } from 'vitest'
import { parseJson } from '../../src/core/json.ts'
import { EMPTY_SETTINGS } from '../../src/core/settings.ts'
import { readConfig, writeConfig } from '../../src/core/config-file.ts'
import { findSavedState, listSavedRules } from '../../src/core/names.ts'
import { readSession, writeSession } from '../../src/core/session-file.ts'
import { listChangedNames } from '../../src/core/session.ts'
import { countTaken, resolveName } from '../../src/core/session-names.ts'
import { listSessionRows } from '../../src/core/session-rows.ts'
import { ingFile } from '../support/files.ts'
import { load, nameRule, rowOf, run, SETTINGS, shops, showAnswers, startWith } from '../support/session.ts'

const BAR = nameRule('Bar Sunny', 'bar sunny', { category: 'Bar', owner: 'both' })
const MARKET = nameRule('Market', 'market', { category: 'Groceries', owner: 'A' })

describe('renameGroup', () => {
  it('renames the whole group, its texts and its saved rule, and the rows keep following the default', () => {
    const history = run(startWith([ingFile(shops('SumUp *BAR SUNNY', 'Bar Sunny 2'))], [BAR]), { type: 'renameGroup', from: 'Bar Sunny', to: '  The   Sun ' })
    expect(showAnswers(history)).toEqual(['The Sun, Bar, both', 'The Sun, Bar, both'])
    expect(history.session.edits).toEqual({})
    expect(history.session.names).toEqual([{ ...BAR, name: 'The Sun', saved: [BAR] }])
    expect(listChangedNames(history.session)).toEqual(['The Sun'])
  })

  it('learns the whole text of the movements that had no name yet', () => {
    const history = run(startWith([ingFile(shops('EMP*1', 'EMP*1', 'EMP*2'))]), { type: 'renameGroup', from: 'EMP*1', to: 'Digital' })
    expect(showAnswers(history)).toEqual(['Digital, -, -', 'Digital, -, -', 'Emp*2, -, -'])
    const later = run(history, { type: 'import', file: ingFile([{ name: 'emp*1', description: 'another day' }]) })
    expect(showAnswers(later).at(-1)).toBe('Digital, -, -')
  })

  it('does not touch the capitals of a name that is known, given by the user or in the rules', () => {
    const history = run(
      startWith([ingFile(shops('EMP', 'OTHER', 'SumUp  *OTHER SHOP'))], [nameRule('EMP', 'emp')]),
      { type: 'edit', ids: ['1:3'], changes: { name: 'MINE' } },
      load({ settings: SETTINGS }),
    )
    expect(showAnswers(history)).toEqual(['EMP, -, -', 'MINE, -, -', 'Other Shop, -, -'])
  })

  it('learns the text without the card reader, so that the same shop is recognized with another one', () => {
    const history = run(startWith([ingFile(shops('SumUp  *Bar Sunny'))]), load({ settings: SETTINGS }), { type: 'renameGroup', from: 'Bar Sunny', to: 'Kiosk' })
    expect(history.session.names[0]?.recognizedBy).toEqual([{ match: 'exact', text: 'bar sunny' }])
    const later = run(history, { type: 'import', file: ingFile([{ name: 'Bar Sunny', description: 'another day' }]) })
    expect(showAnswers(later)).toEqual(['Kiosk, -, -', 'Kiosk, -, -'])
  })

  it('keeps the answers of the movements when what to take off the names changes', () => {
    const start = run(startWith([ingFile(shops('Bar Sunny Srl', 'Bar Luna'))]), { type: 'setDefault', name: 'Bar Sunny Srl', changes: { category: 'Bar', owner: 'both' } })
    const history = run(start, load({ settings: SETTINGS }))
    expect(showAnswers(history)).toEqual(['Bar Sunny, Bar, both', 'Bar Luna, -, -'])
    expect(showAnswers(run(history, { type: 'undo' }))).toEqual(['Bar Sunny Srl, Bar, both', 'Bar Luna, -, -'])
  })

  it('joins two groups when the name is in use, also with other capitals: the default of the existing one wins, and the rows keep what they had', () => {
    const history = startWith([ingFile(shops('Bar Sunny', 'Market', 'Market'))], [BAR, { ...MARKET, owner: null }])
    const joined = run(history, { type: 'renameGroup', from: 'Market', to: 'bar SUNNY' })
    expect(showAnswers(joined)).toEqual(['Bar Sunny, Bar, both', 'Bar Sunny, Groceries, both', 'Bar Sunny, Groceries, both'])
    const [entry, ...others] = joined.session.names
    expect(others).toEqual([])
    expect(entry).toMatchObject({ ...BAR, recognizedBy: [...BAR.recognizedBy, ...MARKET.recognizedBy] })
    // Until the joined name is saved, the file still has both rules
    expect(listSavedRules(joined.session.names)).toHaveLength(2)
    expect(run(joined, { type: 'undo' }).session).toBe(history.session)
  })

  it('joins also a name that is only in the rules, or only in the files', () => {
    expect(showAnswers(run(startWith([ingFile(shops('Other'))], [BAR]), { type: 'renameGroup', from: 'Other', to: 'bar sunny' }))).toEqual(['Bar Sunny, Bar, both'])
    const raw = run(startWith([ingFile(shops('Bar Sunny', 'Market'))], [MARKET]), { type: 'renameGroup', from: 'Market', to: 'BAR SUNNY' })
    // The existing group had no default, so there is none
    expect(showAnswers(raw)).toEqual(['Bar Sunny, -, -', 'Bar Sunny, Groceries, A'])
  })

  it('changes only the capitals without joining anything', () => {
    const history = run(startWith([ingFile(shops('BAR SUNNY', 'Bar Sunny'))]), { type: 'renameGroup', from: 'BAR SUNNY', to: 'Bar Sunny' })
    expect(showAnswers(history)).toEqual(['Bar Sunny, -, -', 'Bar Sunny, -, -'])
  })

  it('follows with the rows that have a name of their own, and with the locked ones, or the group would split', () => {
    const history = run(
      startWith([ingFile(shops('Bar Sunny', 'Other'))], [BAR]),
      { type: 'edit', ids: ['1:3'], changes: { name: 'Bar Sunny' } },
      { type: 'lock', ids: ['1:2', '1:3'] },
      { type: 'renameGroup', from: 'Bar Sunny', to: 'Sun' },
    )
    expect(showAnswers(history)).toEqual(['Sun, Bar, both', 'Sun, Bar, both'])
    expect(rowOf(history, '1:2').state).toBe('done')
  })

  it('names the movements that have no text, and learns nothing from them', () => {
    const history = run(startWith([ingFile([{ name: '' }])]), { type: 'renameGroup', from: '', to: 'Fee' })
    expect(showAnswers(history)).toEqual(['Fee, -, -'])
    expect(history.session.names[0]?.recognizedBy).toEqual([])
  })

  it.each(['', '  ', 'Bar Sunny'])('does nothing for "%s"', (to) => {
    const history = startWith([ingFile(shops('Bar Sunny'))], [BAR])
    expect(run(history, { type: 'renameGroup', from: 'Bar Sunny', to })).toBe(history)
  })
})

describe('edit of one name', () => {
  it('changes only that row, and teaches nothing', () => {
    const history = run(startWith([ingFile(shops('Bar Sunny', 'Bar Sunny'))], [BAR]), { type: 'edit', ids: ['1:2'], changes: { name: 'Gift' } })
    expect(showAnswers(history)).toEqual(['Gift, -, -', 'Bar Sunny, Bar, both'])
    expect(history.session.names).toEqual([{ ...BAR, saved: [BAR] }])
  })
})

describe('nameRows', () => {
  const files = [ingFile([...shops('EMP DIGITAL*77', 'EMPORIUM', 'TEMPO STUDIO', 'Bar Sunny')])]

  it('names the chosen rows only', () => {
    const history = run(startWith(files, [BAR]), { type: 'nameRows', ids: ['1:2', '1:5'], name: ' emp ', text: null })
    // A row that changes name keeps the answers it had
    expect(showAnswers(history)).toEqual(['emp, -, -', 'Emporium, -, -', 'Tempo Studio, -, -', 'emp, Bar, both'])
    expect(history.session.names).toHaveLength(1)
  })

  it('with a text takes also the others that have it, and the chosen ones that do not', () => {
    const history = run(startWith(files, [BAR]), { type: 'nameRows', ids: ['1:2', '1:4'], name: 'bar SUNNY', text: { match: 'contains', text: ' EMP ' } })
    expect(showAnswers(history)).toEqual(['Bar Sunny, Bar, both', 'Bar Sunny, Bar, both', 'Bar Sunny, Bar, both', 'Bar Sunny, Bar, both'])
    expect(Object.keys(history.session.edits)).toEqual(['1:4'])
    expect(run(history, { type: 'undo' }).session.edits).toEqual({})
  })

  it('leaves the locked rows, and does nothing without a name', () => {
    const history = run(startWith(files, [BAR]), { type: 'lock', ids: ['1:5'] })
    expect(run(history, { type: 'nameRows', ids: ['1:5'], name: 'New', text: null })).toBe(history)
    expect(run(history, { type: 'nameRows', ids: ['1:2'], name: ' ', text: null })).toBe(history)
  })
})

describe('texts', () => {
  it('are of one name only: adding one takes it from the other', () => {
    const history = run(startWith([ingFile(shops('Bar Sunny'))], [BAR, MARKET]), { type: 'addText', name: 'Market', text: { match: 'contains', text: 'BAR  sunny' } })
    expect(showAnswers(history)).toEqual(['Market, Bar, both'])
    expect(history.session.names.map(({ name, recognizedBy }) => [name, recognizedBy.length])).toEqual([
      ['Bar Sunny', 0],
      ['Market', 2],
    ])
  })

  it('give back the name proposed from the file when they are removed, with the answers the row had', () => {
    const history = run(startWith([ingFile(shops('SUMUP BAR SUNNY'))], [BAR]), { type: 'removeText', name: 'Bar Sunny', text: { match: 'contains', text: 'bar sunny' } })
    expect(showAnswers(history)).toEqual(['Sumup Bar Sunny, Bar, both'])
  })

  it('do nothing when they are empty, repeated or missing', () => {
    const history = startWith([ingFile(shops('Bar Sunny'))], [BAR])
    expect(run(history, { type: 'addText', name: 'Bar Sunny', text: { match: 'contains', text: ' ' } })).toBe(history)
    expect(run(history, { type: 'addText', name: 'Bar Sunny', text: { match: 'contains', text: 'BAR sunny' } })).toBe(history)
    expect(run(history, { type: 'removeText', name: 'Bar Sunny', text: { match: 'exact', text: 'bar sunny' } })).toBe(history)
  })
})

describe('setDefault', () => {
  const history = run(startWith([ingFile(shops('Bar Sunny', 'Bar Sunny', 'Bar Sunny'))], [BAR]), { type: 'edit', ids: ['1:3'], changes: { category: 'Mine' } }, { type: 'lock', ids: ['1:4'] })

  it('fills the rows without an answer of their own, and never the locked ones', () => {
    expect(showAnswers(run(history, { type: 'setDefault', name: 'Bar Sunny', changes: { category: 'New' } }))).toEqual(['Bar Sunny, New, both', 'Bar Sunny, Mine, both', 'Bar Sunny, Bar, both'])
  })

  it('leaves what the rows had when it is emptied', () => {
    const emptied = run(history, { type: 'setDefault', name: 'Bar Sunny', changes: { category: null, owner: null } })
    expect(showAnswers(emptied)).toEqual(showAnswers(history))
    expect(showAnswers(run(emptied, { type: 'import', file: ingFile(shops('Bar Sunny', 'Bar Sunny', 'Bar Sunny', 'Bar Sunny')) })).at(-1)).toBe('Bar Sunny, -, -')
  })

  it('excludes all the movements of the name, except the locked and the recovered ones', () => {
    const excluded = run(history, { type: 'edit', ids: ['1:3'], changes: { exclusion: 'recover' } }, { type: 'setDefault', name: 'Bar Sunny', changes: { exclude: true } })
    expect(['1:2', '1:3', '1:4'].map((id) => [rowOf(excluded, id).state, rowOf(excluded, id).reason])).toEqual([
      ['excluded', 'by-default'],
      ['ready', null],
      ['done', null],
    ])
    const recovered = run(excluded, { type: 'edit', ids: ['1:2'], changes: { exclusion: 'recover' } })
    expect(rowOf(recovered, '1:2').state).toBe('ready')
    expect(rowOf(run(excluded, { type: 'setDefault', name: 'Bar Sunny', changes: { exclude: false } }), '1:2').state).toBe('ready')
  })

  it('does nothing when nothing changes, and works for a name that nobody knew', () => {
    expect(run(history, { type: 'setDefault', name: 'bar sunny', changes: { category: 'Bar' } })).toBe(history)
    const other = run(startWith([ingFile(shops('Alice Black'))]), { type: 'setDefault', name: 'Alice Black', changes: { owner: 'B' } })
    expect(showAnswers(other)).toEqual(['Alice Black, -, B'])
  })
})

describe('saved names', () => {
  it('are saved as they are, forgotten, and saved again', () => {
    const changed = run(startWith([ingFile(shops('Bar Sunny'))], [BAR]), { type: 'setDefault', name: 'Bar Sunny', changes: { owner: 'B' } })
    expect(listSavedRules(changed.session.names)).toEqual([BAR])
    const saved = run(changed, { type: 'saveNames', names: ['bar sunny'] })
    expect(listSavedRules(saved.session.names)).toEqual([{ ...BAR, owner: 'B' }])
    expect(listChangedNames(saved.session)).toEqual([])
    const forgotten = run(saved, { type: 'forgetName', name: 'Bar Sunny' })
    expect(listSavedRules(forgotten.session.names)).toEqual([])
    expect(showAnswers(forgotten)).toEqual(showAnswers(saved))
    expect(findSavedState(forgotten.session.names[0] ?? null)).toBe('none')
  })

  it('never have the same text in two names, or the file could not be read again', () => {
    const history = run(
      startWith([ingFile(shops('Bar Sunny'))], [BAR, MARKET]),
      { type: 'addText', name: 'Market', text: { match: 'contains', text: 'bar sunny' } },
      { type: 'saveNames', names: ['Market'] },
    )
    expect(listSavedRules(history.session.names).map(({ name, recognizedBy }) => [name, recognizedBy.map(({ text }) => text)])).toEqual([
      ['Bar Sunny', []],
      ['Market', ['market', 'bar sunny']],
    ])
  })
})

describe('loadRules', () => {
  it('uses the default of the file and keeps the texts of both, the other names and the answers', () => {
    const before = run(
      startWith([ingFile(shops('SUNNY*1', 'Market', 'Alice Black'))]),
      { type: 'renameGroup', from: 'SUNNY*1', to: 'bar sunny' },
      { type: 'setDefault', name: 'Alice Black', changes: { owner: 'B' } },
    )
    const loaded = run(before, load({ rules: [BAR, MARKET] }))
    expect(showAnswers(loaded)).toEqual(['Bar Sunny, Bar, both', 'Market, Groceries, A', 'Alice Black, -, B'])
    expect(listChangedNames(loaded.session)).toEqual(['Bar Sunny'])
    expect(loaded.downloaded).toEqual(before.downloaded)
  })

  it('never makes a name without letters, which could not be saved', () => {
    const history = startWith([ingFile([{ name: '' }])])
    const attempts = [
      { type: 'saveNames', names: [' '] },
      { type: 'setDefault', name: '', changes: { owner: 'A' } },
      { type: 'addText', name: ' ', text: { match: 'exact', text: 'a' } },
    ] as const
    for (const action of attempts) expect(run(history, action)).toBe(history)
  })

  it('changes nothing when the same file is loaded again', () => {
    const history = startWith([ingFile(shops('Bar Sunny'))], [BAR, MARKET])
    expect(run(history, load({ rules: [BAR, MARKET] })).session).toBe(history.session)
  })
})

describe('saved rules', () => {
  const renamed = run(startWith([ingFile(shops('Bar Sunny', 'Market'))], [BAR, MARKET]), { type: 'renameGroup', from: 'Bar Sunny', to: 'Cafe' })

  it('never have the same name twice, also when the file with the old name is loaded again', () => {
    const history = run(renamed, load({ rules: [BAR] }), { type: 'clear', keep: 'settings' })
    expect(listSavedRules(history.session.names)).toEqual([BAR, MARKET])
    expect(readSession(parseJson(writeSession(history))).session).toEqual(history.session)
  })

  it('give a name to the last one that is saved with it', () => {
    const history = run(renamed, { type: 'renameGroup', from: 'Market', to: 'Bar Sunny' }, { type: 'saveNames', names: ['Bar Sunny'] })
    const rules = listSavedRules(history.session.names)
    expect(rules).toEqual([{ ...MARKET, name: 'Bar Sunny' }])
    expect(readConfig(parseJson(writeConfig({ settings: EMPTY_SETTINGS, rules })), EMPTY_SETTINGS)).toMatchObject({ rules, conflicts: [] })
  })
})

it('a default category has no extra spaces, and a blank one is no default', () => {
  const history = startWith([ingFile(shops('Bar Sunny'))], [BAR])
  expect(run(history, { type: 'setDefault', name: 'Bar Sunny', changes: { category: ' Dinners ' } }).session.names[0]?.category).toBe('Dinners')
  expect(run(history, { type: 'setDefault', name: 'Bar Sunny', changes: { category: '  ' } }).session.names[0]?.category).toBeNull()
  expect(run(history, { type: 'setDefault', name: 'Bar Sunny', changes: { owner: 'A' } }).session.names[0]?.category).toBe('Bar')
})

it('a group has one spelling, also when the names of its movements have other capitals', () => {
  const history = run(startWith([ingFile(shops('A', 'B', 'c'))]), { type: 'edit', ids: ['1:2'], changes: { name: 'Mine' } }, { type: 'edit', ids: ['1:3'], changes: { name: 'MINE' } })
  expect(showAnswers(history)).toEqual(['Mine, -, -', 'Mine, -, -', 'c, -, -'])
})

it('the movements that join a name with "Exclude" are excluded too, and come back when it is turned off', () => {
  const history = run(startWith([ingFile(shops('Bar Sunny', 'Rent'))], [BAR, nameRule('Rent', 'rent', { exclude: true })]), { type: 'renameGroup', from: 'Bar Sunny', to: 'Rent' })
  expect(rowOf(history, '1:2')).toMatchObject({ reason: 'by-default', answers: { category: 'Bar', owner: 'both' } })
  expect(rowOf(run(history, { type: 'setDefault', name: 'Rent', changes: { exclude: false } }), '1:2').state).toBe('ready')
})

describe('countTaken', () => {
  const history = run(startWith([ingFile(shops('EMP DIGITAL', 'EMPORIUM', 'EMPORIUM', 'TEMPO STUDIO', 'EMP TWO'))], [nameRule('Emporium', 'emporium')]), {
    type: 'edit',
    ids: ['1:6'],
    changes: { name: 'Mine' },
  })

  it.each([
    ['contains', ' EMP', 1],
    ['contains', 'emporium', 2],
    ['exact', 'emporium', 2],
    ['exact', 'emp', 0],
    ['contains', 'mpo', 0],
    ['contains', ' ', 0],
  ] as const)('says how many movements a text really takes: %s "%s" takes %i', (match, text, count) => {
    expect(countTaken(history.session, { match, text })).toBe(count)
    const named = run(history, { type: 'nameRows', ids: [], name: 'New', text: { match, text } })
    expect(showAnswers(named).filter((answers) => answers.startsWith('New,'))).toHaveLength(count)
  })
})

it('resolveName gives the name in use, whatever its capitals and spaces', () => {
  const { session } = startWith([ingFile(shops('Bar Sunny', 'Market 2'))], [nameRule('The Sun', 'bar sunny')])
  expect(resolveName(session, ' the  sun ')).toEqual({ name: 'The Sun', isUsed: true })
  expect(resolveName(session, 'MARKET 2')).toEqual({ name: 'Market 2', isUsed: true })
  expect(resolveName(session, ' New  one ')).toEqual({ name: 'New one', isUsed: false })
})

it('keeps a movement excluded when its name joins one that is not', () => {
  const start = startWith([ingFile([{ name: 'Rent' }, { name: 'Bar Sunny' }])], [nameRule('Rent', 'rent', { exclude: true }), nameRule('Bar Sunny', 'bar', { category: 'Bar', owner: 'both' })])
  const { session } = run(start, { type: 'renameGroup', from: 'Rent', to: 'Bar Sunny' })
  expect(listSessionRows(session).map(({ answers, reason }) => [answers.name, reason])).toEqual([
    ['Bar Sunny', 'by-hand'],
    ['Bar Sunny', null],
  ])
})

it('counts a movement again when a wrong text is taken away from an excluded name', () => {
  const start = startWith([ingFile([{ name: 'Market 24' }])], [nameRule('Rent', 'rent', { exclude: true }), nameRule('Market 24', 'market 24', { category: 'Groceries', owner: 'both' })])
  const text = { match: 'exact', text: 'market 24' } as const
  const excluded = run(start, { type: 'addText', name: 'Rent', text })
  expect(listSessionRows(excluded.session).map(({ reason }) => reason)).toEqual(['by-default'])
  expect(listSessionRows(run(excluded, { type: 'removeText', name: 'Rent', text }).session).map(({ reason }) => reason)).toEqual([null])
})
