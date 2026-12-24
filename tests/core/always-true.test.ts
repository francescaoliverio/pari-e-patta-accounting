import { describe, expect, it } from 'vitest'
import { checkBalance } from '../../src/core/balance.ts'
import { exportRows } from '../../src/core/export.ts'
import { parseJson } from '../../src/core/json.ts'
import type { Rule } from '../../src/core/rules.ts'
import { readSession, writeSession } from '../../src/core/session-file.ts'
import { listSessionRows } from '../../src/core/session-rows.ts'
import { EMPTY_HISTORY, sessionReducer, type SessionAction, type SessionHistory } from '../../src/core/session.ts'
import type { Settings } from '../../src/core/settings.ts'
import { importIng, importSatispay } from '../support/files.ts'
import { inventMovements } from '../support/movements.ts'
import { createRandom, type Random } from '../support/random.ts'

const SETTINGS: Settings = { people: { F: ['Neri Ada'], M: ['Bianca Rossi'] }, excludedTexts: ['compleanno'], incomeCategories: { always: ['Extra'], onlyPositive: ['Regali'] } }
const RULES: Rule[] = [
  { match: 'exact', text: 'bar sport', name: 'Bar Sport', category: 'Bar', owner: '2' },
  { match: 'contains', text: 'online', name: 'Shop', category: null, owner: null },
  { match: 'contains', text: 'libri', name: null, category: 'Regali', owner: 'F' },
]

/** Imports two overlapping files for each person, and loads settings and rules. */
function importAll(random: Random, count: number): SessionHistory {
  const [forF, forM] = [inventMovements(random, count), inventMovements(random, count)]
  const actions: SessionAction[] = [
    { type: 'import', file: importIng(forF, '', 'F') },
    { type: 'import', file: importSatispay(forF, '', 'F') },
    { type: 'import', file: importIng(forM, '', 'M') },
    { type: 'import', file: importSatispay(forM.slice(0, Math.ceil(count / 2)), '', 'M') },
    { type: 'import', file: importSatispay(forM, '', 'M') },
    { type: 'loadSettings', settings: SETTINGS },
    { type: 'loadRules', rules: RULES },
  ]
  return actions.reduce(sessionReducer, EMPTY_HISTORY)
}

/** Invents something the user can do to some of the movements. */
function inventEdit(random: Random, ids: readonly string[]): SessionAction {
  const chosen = Array.from({ length: random.integer(1, 40) }, () => random.pick(ids))
  const changes = random.pick([
    { category: random.pick(['Bar', 'Extra', 'Regali', '', 'a\tb']), owner: random.pick(['F', 'M', '2', null] as const) },
    { name: random.pick(['Nuovo nome', '', '=nome', 'due\n righe']) },
    { note: random.pick(['nota', '', '"virgolette']) },
    { exclusion: random.pick(['exclude', 'recover', null] as const) },
  ])
  return { type: 'edit', ids: chosen, changes }
}

describe.each([1, 2, 3, 4, 5])('any session, with seed %i', (seed) => {
  const random = createRandom(seed)
  const count = 200
  const states = [importAll(random, count)]
  // Written at every step: a state changed in place later would no longer match its text
  const written = states.map(({ session }) => writeSession(session))
  const ids = listSessionRows(states[0]?.session ?? EMPTY_HISTORY.session).map(({ id }) => id)
  for (let step = 0; step < 60; step++) {
    // One more file arrives in the middle of the work
    const action: SessionAction = step === 30 ? { type: 'import', file: importSatispay(inventMovements(random, 50), '', 'F') } : inventEdit(random, ids)
    const next = sessionReducer(states.at(-1) ?? EMPTY_HISTORY, action)
    states.push(next)
    written.push(writeSession(next.session))
  }
  const last = states.at(-1) ?? EMPTY_HISTORY
  const rows = listSessionRows(last.session)

  it('has every row of the files, each with one id', () => {
    expect(rows).toHaveLength(count * 4.5 + 50)
    const listed = last.session.files.map(({ movements, balanceRows, unreadable }) => movements.length + balanceRows.length + unreadable.length)
    // The ING files also have the two balance rows
    expect(listed).toEqual([count + 2, count, count + 2, count / 2, count, 50])
    expect(new Set(rows.map(({ id }) => id)).size).toBe(rows.length)
  })

  it('matches the balances to the cent', () => {
    expect(last.session.files.map((file) => checkBalance(file)?.difference)).toEqual([0, 0, 0, 0, 0, 0])
  })

  it('exports every ready movement exactly once, in the block of its payer', () => {
    // The note becomes the id, so that each exported line can be traced back
    const traced = rows.map((row) => ({ ...row, answers: { ...row.answers, note: row.id } }))
    const { blocks, toReview, excluded } = exportRows(traced, SETTINGS.incomeCategories)
    const lines = blocks.flatMap(({ holder, tab, text }) => (text === '' ? [] : text.split('\n').map((line) => ({ holder, tab, cells: line.split('\t') }))))
    const byId = new Map(rows.map((row) => [row.id, row]))
    const ready = rows.filter(({ state }) => state === 'ready')
    expect(ready.length).toBeGreaterThan(50)
    expect(new Set(lines.map(({ cells }) => cells[5]))).toEqual(new Set(ready.map(({ id }) => id)))
    expect(lines).toHaveLength(ready.length)
    expect(ready.length + toReview + excluded).toBe(rows.length)
    for (const { holder, tab, cells } of lines) {
      const row = byId.get(cells[5] ?? '')
      const cents = Number(cells[2]?.replace(',', '')) * (tab === 'income' ? 1 : -1)
      expect(cells).toHaveLength(6)
      expect([row?.file.holder, row?.movement.amount]).toEqual([holder, cents + 0])
      expect(['F', 'M', '2']).toContain(cells[4])
      expect(cells[1]).not.toBe('')
      expect(cells[3]).not.toBe('')
    }
    const satispayIds = ready.flatMap(({ file, movement }) => (movement.externalId === null ? [] : [`${file.holder} ${movement.externalId}`]))
    expect(new Set(satispayIds).size).toBe(satispayIds.length)
  })

  it('is the same after saving and reloading', () => {
    expect(readSession(parseJson(writeSession(last.session)))).toEqual(last.session)
  })

  it('goes back through all the previous states', () => {
    // Actions that change nothing add no step, so the same session can be there more than once
    const sessions = [...new Set(states.map(({ session }) => session))]
    let current = last
    for (const session of sessions.toReversed().slice(1)) {
      current = sessionReducer(current, { type: 'undo' })
      expect(current.session).toBe(session)
    }
    expect(states.map(({ session }) => writeSession(session))).toEqual(written)
  })
})
