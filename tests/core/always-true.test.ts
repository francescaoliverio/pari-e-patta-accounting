import { describe, expect, it } from 'vitest'
import { checkBalance } from '../../src/core/balance.ts'
import { readConfig, writeConfig } from '../../src/core/config-file.ts'
import { exportRows } from '../../src/core/export.ts'
import { parseJson } from '../../src/core/json.ts'
import { listRows } from '../../src/core/movement.ts'
import { listSavedRules, type NameRule } from '../../src/core/names.ts'
import { isInPeriod } from '../../src/core/period.ts'
import type { Row } from '../../src/core/row.ts'
import { readSession, writeSession } from '../../src/core/session-file.ts'
import { listSessionRows } from '../../src/core/session-rows.ts'
import { EMPTY_HISTORY, sessionReducer, type SessionAction, type SessionHistory } from '../../src/core/session.ts'
import { readOldExclusions, type Settings } from '../../src/core/settings.ts'
import { normalizeText } from '../../src/core/text.ts'
import { importIng, importSatispay } from '../support/files.ts'
import { inventMovements } from '../support/movements.ts'
import { createRandom, type Random } from '../support/random.ts'
import { load, nameRule } from '../support/session.ts'

const SETTINGS: Settings = {
  people: { A: { letter: 'F', name: '', accountNames: ['Black Alice'] }, B: { letter: 'M', name: 'Billie', accountNames: ['Billie White'] } },
  both: '2',
  incomeCategories: { always: ['Extra'], onlyPositive: ['Gifts'] },
  categories: ['Bar', 'Extra'],
  nameCleaning: { keepAfter: ['SumUp *'], remove: ['Srl'] },
}
const RULES: NameRule[] = [
  { name: 'Bar Turin', category: 'Bar', owner: 'both', exclude: false, recognizedBy: [{ match: 'exact', text: 'bar turin' }] },
  nameRule('Shop', 'online'),
  nameRule('Books', 'books', { category: 'Gifts', owner: 'A' }),
]
const PERIOD = { from: Temporal.PlainDate.from('2026-01-10'), to: Temporal.PlainDate.from('2026-03-20') }

const NAMES = ['Bar Turin', 'bar turin', 'Shop', 'Books', 'Café Zoë', 'MARKET 24', 'New name', '=name', 'Alice Black', ' ']
const TEXTS = ['bar', 'café', 'market', 'shop', 'o', 'books & co', '"', ' ']

/** Imports two overlapping files for each person, and loads settings and rules. */
function importAll(random: Random, count: number): SessionHistory {
  const [forF, forM] = [inventMovements(random, count), inventMovements(random, count)]
  const actions: SessionAction[] = [
    { type: 'import', file: importIng(forF, '', 'A') },
    { type: 'import', file: importSatispay(forF, '', 'A') },
    { type: 'import', file: importIng(forM, '', 'B') },
    { type: 'import', file: importSatispay(forM.slice(0, Math.ceil(count / 2)), '', 'B') },
    { type: 'import', file: importSatispay(forM, '', 'B') },
    load({ settings: SETTINGS, exclusions: readOldExclusions({ excludedTexts: ['birthday'] }) }),
    load({ rules: RULES }),
  ]
  return actions.reduce(sessionReducer, EMPTY_HISTORY)
}

/** Invents a change of the answers of some movements. */
function inventEdit(random: Random, rows: readonly Row[]): SessionAction {
  const ids = Array.from({ length: random.integer(1, 40) }, () => random.pick(rows).id)
  const changes = random.pick([
    { category: random.pick(['Bar', 'Extra', 'Gifts', '', 'a\tb']), owner: random.pick(['A', 'B', 'both', null] as const) },
    { name: random.pick(['New name', '', '=name', 'two\n lines']) },
    { note: random.pick(['note', '', '"quotes']) },
    { exclusion: random.pick(['exclude', 'recover', null] as const) },
  ])
  return { type: 'edit', ids, changes }
}

/** Invents anything the user can do. */
function inventAction(random: Random, { session }: SessionHistory): SessionAction {
  const rows = listSessionRows(session)
  const row = random.pick(rows)
  const ids = Array.from({ length: random.integer(1, 60) }, () => random.pick(rows).id)
  const name = random.pick([row.answers.name, random.pick(NAMES)])
  const text = {
    match: random.pick(['exact', 'contains'] as const),
    ...random.pick([{}, { in: 'type' as const }, { in: 'anywhere' as const }]),
    text: random.pick([row.movement.name, row.movement.type, random.pick(TEXTS)]),
  }
  return random.pick<() => SessionAction>([
    () => inventEdit(random, rows),
    () => ({ type: 'lock', ids }),
    () => ({ type: 'lock', ids: rows.slice(0, random.integer(1, rows.length)).map(({ id }) => id) }),
    () => ({ type: 'unlock', ids: ids.slice(0, 5) }),
    () => ({ type: 'split', movementId: row.movementId, others: random.pick([[], [Math.trunc(row.movement.amount / 2)], [-1], [-1, -2], [row.movement.amount]]) }),
    () => ({ type: 'renameGroup', from: row.answers.name, to: random.pick(NAMES) }),
    () => ({ type: 'nameRows', ids: ids.slice(0, 5), name, text: random.pick([null, text]) }),
    () => ({ type: random.pick(['addText', 'removeText'] as const), name, text }),
    () => ({
      type: 'setDefault',
      name,
      changes: random.pick([{ category: random.pick(['Bar', ' Extra ', ' ', null]) }, { owner: random.pick(['B', null] as const) }, { exclude: random.chance(0.3) }]),
    }),
    () => ({ type: 'saveNames', names: [name] }),
    () => ({ type: 'forgetName', name }),
    () => ({ type: 'removeName', name }),
    () => ({ type: 'editRule', name, change: { type: 'addText', name, text } }),
    () => ({ type: 'changeSettings', settings: { ...SETTINGS, nameCleaning: random.pick([SETTINGS.nameCleaning, { keepAfter: [], remove: [] }, { keepAfter: [], remove: ['Turin'] }]) } }),
    () => load({ rules: RULES }),
    () => ({ type: 'addRecommended' }),
  ])()
}

/** Takes from a row what a lock protects. */
const protectedPart = ({ answers: { category, owner, note }, amount, reason, state }: Row) => ({ category, owner, note, amount, reason, state })

describe.each([1, 2, 3, 4, 5, 6, 7, 8])('any session, with seed %i', (seed) => {
  const random = createRandom(seed)
  const count = 120
  const states = [importAll(random, count)]
  // Written at every step: a state changed in place later would no longer match its text
  const written = states.map(writeSession)
  const actions: SessionAction[] = []
  for (let step = 0; step < 80; step++) {
    const current = states.at(-1) ?? EMPTY_HISTORY
    // One more file arrives in the middle of the work
    const action: SessionAction = step === 40 ? { type: 'import', file: importSatispay(inventMovements(random, 50), '', 'A') } : inventAction(random, current)
    const next = sessionReducer(current, action)
    actions.push(action)
    states.push(next)
    written.push(writeSession(next))
  }
  const last = states.at(-1) ?? EMPTY_HISTORY
  const rowsByStep = states.map(({ session }) => listSessionRows(session))
  const rows = rowsByStep.at(-1) ?? []

  it('has every movement of the files, and its parts add up to the original amount', () => {
    for (const [step, stepRows] of rowsByStep.entries()) {
      expect(new Set(stepRows.map(({ id }) => id)).size).toBe(stepRows.length)
      const totals = Map.groupBy(stepRows, ({ movementId }) => movementId)
      const movements = listRows(states[step]?.session.files ?? [])
      expect(movements).toHaveLength(count * 4.5 + (step > 40 ? 50 : 0))
      expect([...totals.keys()]).toEqual(movements.map(({ id }) => id))
      expect(movements.filter(({ id, movement }) => totals.get(id)?.reduce((sum, { amount }) => sum + amount, 0) !== movement.amount)).toEqual([])
    }
  })

  it('matches the balances to the cent', () => {
    expect(last.session.files.map((file) => checkBalance(file)?.difference)).toEqual([0, 0, 0, 0, 0, 0])
  })

  it('changes only the name of a locked row', () => {
    let checked = 0
    for (const [step, action] of actions.entries()) {
      if (action.type === 'unlock' || action.type === 'import') continue
      const after = new Map(rowsByStep[step + 1]?.map((row) => [row.id, row]))
      for (const row of rowsByStep[step] ?? []) {
        if (!row.isLocked) continue
        checked++
        const next = after.get(row.id)
        expect(next && protectedPart(next)).toEqual(protectedPart(row))
      }
    }
    expect(checked).toBeGreaterThan(500)
  })

  it('never empties an answer, unless the user does it', () => {
    for (const [step, action] of actions.entries()) {
      if (['edit', 'split', 'import'].includes(action.type)) continue
      const after = new Map(rowsByStep[step + 1]?.map((row) => [row.id, row.answers]))
      const emptied = (rowsByStep[step] ?? []).filter(({ id, answers: { name, category, owner } }) => {
        const next = after.get(id)
        return !next || (name && !next.name) || (category && !next.category) || (owner && !next.owner)
      })
      expect(emptied).toEqual([])
    }
  })

  it('has each name once, and each text in one name', () => {
    for (const { session } of states) {
      const names = session.names.map(({ name }) => normalizeText(name))
      expect(new Set(names).size).toBe(names.length)
      const texts = session.names.flatMap(({ recognizedBy }) => recognizedBy.map(({ match, in: place, text }) => `${match} ${place} ${text}`))
      expect(new Set(texts).size).toBe(texts.length)
    }
  })

  it('always writes a file with settings and rules that can be read again', () => {
    for (const { session } of states) {
      const saved = listSavedRules(session.names)
      const { rules } = readConfig(parseJson(writeConfig({ settings: session.settings, rules: saved })), session.settings)
      expect(rules.flatMap(({ recognizedBy }) => recognizedBy)).toHaveLength(saved.flatMap(({ recognizedBy }) => recognizedBy).length)
    }
  })

  it('exports exactly the done movements of the period, each in the block of its payer', () => {
    // The note becomes the id, so that each exported line can be traced back
    const traced = rows.map((row) => ({ ...row, answers: { ...row.answers, note: row.id } }))
    const { blocks, unlocked } = exportRows(traced, SETTINGS, PERIOD)
    const lines = blocks.flatMap(({ holder, tab, text }) => (text === '' ? [] : text.split('\n').map((line) => ({ holder, tab, cells: line.split('\t') }))))
    const byId = new Map(rows.map((row) => [row.id, row]))
    const inPeriod = rows.filter(({ movement }) => isInPeriod(movement.date, PERIOD))
    const done = inPeriod.filter(({ state }) => state === 'done')
    expect(done.length).toBeGreaterThan(10)
    expect(lines).toHaveLength(done.length)
    expect(new Set(lines.map(({ cells }) => cells[5]))).toEqual(new Set(done.map(({ id }) => id)))
    expect(done.length + unlocked.A + unlocked.B + inPeriod.filter(({ state }) => state === 'excluded').length).toBe(inPeriod.length)
    for (const { holder, tab, cells } of lines) {
      const row = byId.get(cells[5] ?? '')
      const cents = Number(cells[2]?.replace(',', '')) * (tab === 'income' ? 1 : -1)
      expect(cells).toHaveLength(6)
      expect([row?.file.holder, row?.amount]).toEqual([holder, cents + 0])
      expect(['F', 'M', '2']).toContain(cells[4])
      expect(cells[1]).not.toBe('')
      expect(cells[3]).not.toBe('')
    }
    const whole = done.filter(({ part }) => part === 1)
    const satispayIds = whole.flatMap(({ file, movement }) => (movement.externalId === null ? [] : [`${file.holder} ${movement.externalId}`]))
    expect(new Set(satispayIds).size).toBe(satispayIds.length)
  })

  it('is the same after saving and reloading', () => {
    const { past: _past, ...saved } = last
    const text = writeSession(last)
    const read = readSession(parseJson(text))
    expect(read).toEqual(saved)
    // The same also as a text, or a second tab would take it for a change
    expect(writeSession(read)).toBe(text)
  })

  it('can always be read again after starting a new month', () => {
    const { past: _past, ...saved } = sessionReducer(last, { type: 'clear', keep: 'settings' })
    expect(readSession(parseJson(writeSession(saved)))).toEqual(saved)
  })

  it('goes back through all the previous states', () => {
    // Actions that change nothing add no step, so the same session can be there more than once
    const sessions = states.map(({ session }) => session).filter((session, index, all) => session !== all[index - 1])
    let current = last
    for (const session of sessions.toReversed().slice(1)) {
      current = sessionReducer(current, { type: 'undo' })
      expect(current.session).toBe(session)
    }
    expect(states.map(writeSession)).toEqual(written)
  })
})
