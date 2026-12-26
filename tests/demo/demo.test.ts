import { describe, expect, it } from 'vitest'
import { checkBalance } from '../../src/core/balance.ts'
import { exportRows } from '../../src/core/export.ts'
import { parseJson } from '../../src/core/json.ts'
import { findOwnTransfer } from '../../src/core/kinds.ts'
import { listRows } from '../../src/core/movement.ts'
import { WHOLE_PERIOD } from '../../src/core/period.ts'
import { readSession, writeSession } from '../../src/core/session-file.ts'
import { listSessionRows } from '../../src/core/session-rows.ts'
import { EMPTY_HISTORY, sessionReducer, takeConfig } from '../../src/core/session.ts'
import { hasAccountNames, listLetters } from '../../src/core/settings.ts'
import { findUnmatchedTransfers } from '../../src/core/transfers.ts'
import { ROW_STATES } from '../../src/core/view.ts'
import { makeDemo } from '../../src/demo/demo.ts'

const DEMO = makeDemo()
const { files, settings } = DEMO.session
const ROWS = listSessionRows(DEMO.session)

/** Gives the movements for which something is true, by the name in the file. */
const namesOf = (isWanted: (row: (typeof ROWS)[number]) => boolean) => ROWS.filter(isWanted).map(({ movement }) => movement.name)

describe('makeDemo', () => {
  it('has one file of each source for each person, with every row read and about 30 movements', () => {
    expect(files.map(({ holder, source }) => `${holder} ${source}`)).toEqual(['A ing', 'A satispay', 'B ing', 'B satispay'])
    expect(files.flatMap(({ unreadable }) => unreadable)).toEqual([])
    expect(ROWS).toHaveLength(31)
    // Every movement of ING has a name, so its description was understood
    expect(listRows(files).filter(({ file, movement }) => file.source === 'ing' && movement.name === '')).toEqual([])
  })

  it('is all in November', () => {
    expect(new Set(ROWS.map(({ movement }) => movement.date.toPlainYearMonth().toString()))).toEqual(new Set(['2026-11']))
  })

  it('has balances that match, and every top-up in both accounts', () => {
    expect(files.map((file) => checkBalance(file)?.difference)).toEqual([0, 0, 0, 0])
    expect(findUnmatchedTransfers(ROWS, files)).toEqual([])
    expect(ROWS.filter((row) => findOwnTransfer(row) === 'top-up').map(({ file, amount }) => `${file.id} ${amount}`)).toEqual(['1 -5000', '2 5000', '3 -4000', '4 4000'])
  })

  it('has movements in each of the four states', () => {
    const counts = Map.groupBy(ROWS, ({ state }) => state)
    expect(ROW_STATES.filter((state) => (counts.get(state)?.length ?? 0) < 3)).toEqual([])
  })

  it('shows every case: a refund, a transfer between the two people, a cancelled payment, an income and shops without a rule', () => {
    expect(namesOf(({ movement, amount }) => movement.type === 'Pagamento Carta' && amount > 0)).toEqual(['SHOP ONLINE'])
    expect(namesOf(({ reason }) => reason === 'between-us')).toEqual(['Billie White', 'Alice Black'])
    expect(namesOf(({ movement }) => movement.status === 'Annullato')).toEqual(['Cinema Aurora'])
    expect(namesOf(({ answers }) => answers.category === 'Salary')).toEqual(['TEMPO STUDIO SRL', 'BLUE DOOR THEATRE'])
    const known = new Set(DEMO.session.names.map(({ name }) => name))
    expect(new Set(ROWS.filter(({ answers, reason }) => reason === null && !known.has(answers.name)).map(({ answers }) => answers.name)).size).toBeGreaterThanOrEqual(5)
  })

  it('has rows to copy, the letters A and B, and nothing left to download', () => {
    expect(hasAccountNames(settings)).toBe(true)
    expect(listLetters(settings)).toEqual({ A: 'A', B: 'B', both: '2' })
    const { blocks } = exportRows(ROWS, settings, WHOLE_PERIOD)
    expect(blocks.filter(({ tab }) => tab === 'expenses').every(({ count }) => count > 0)).toBe(true)
    expect(DEMO.downloaded).toEqual(takeConfig(DEMO.session))
  })

  it('is the same after it is saved and read back', () => {
    const { past: _, ...started } = sessionReducer(EMPTY_HISTORY, { type: 'startDemo', demo: DEMO })
    expect(readSession(parseJson(writeSession(started)))).toEqual(started)
  })
})
