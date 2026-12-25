import { describe, expect, it } from 'vitest'
import { FileError } from '../../src/core/file-error.ts'
import { parseJson } from '../../src/core/json.ts'
import { readSession, writeSession } from '../../src/core/session-file.ts'
import { listSessionRows } from '../../src/core/session-rows.ts'
import { EMPTY_HISTORY, sessionReducer } from '../../src/core/session.ts'
import type { SavedSession } from '../../src/core/session-file.ts'
import { ingFile, satispayFile } from '../support/files.ts'

const RULE = { name: 'Bar', category: 'Breakfast', owner: '2', exclude: false, recognizedBy: [{ match: 'contains', text: 'bar' }] } as const

const FILES = [
  ingFile([{}], { id: '1', balanceRows: [{ line: 1, kind: 'opening', amount: -5 }], unreadable: [{ line: 9, reason: 'why', text: 'a;b' }] }),
  satispayFile([{ balanceAfter: 0, note: ' two\tspaces ' }], { id: '2', holder: 'M' }),
]

const SESSION: SavedSession = {
  session: {
    files: FILES,
    settings: { people: { F: ['Alice Black'], M: ['Billie White'] }, incomeCategories: { always: [], onlyPositive: [] }, categories: ['Bar'] },
    names: [{ ...RULE, saved: [{ ...RULE, owner: null }] }],
    edits: {
      '2:2': { name: null, category: 'Dinner', owner: 'F', note: '', exclusion: 'recover', lock: null },
      '2:2/2': { name: 'Other', category: null, owner: null, note: '', exclusion: null, lock: { reason: 'by-hand' } },
    },
    splits: { '2:2': [-20] },
  },
  downloaded: [RULE],
  period: { from: Temporal.PlainDate.from('2026-01-31'), to: null },
}

/** Saves the session, replaces one piece of the text and reads it back. */
const readChanged = (piece: string, replacement: string) => {
  const text = writeSession(SESSION)
  expect(text).toContain(piece)
  return () => readSession(parseJson(text.replace(piece, replacement)))
}

describe('readSession', () => {
  it('gives back the same session, days included', () => {
    const saved = readSession(parseJson(writeSession(SESSION)))
    expect(saved).toEqual(SESSION)
    expect(saved.session.files[0]?.movements[0]?.date).toBeInstanceOf(Temporal.PlainDate)
  })

  it('accepts an empty session', () => {
    const { past, ...empty } = EMPTY_HISTORY
    expect(readSession(parseJson(writeSession(EMPTY_HISTORY)))).toEqual(empty)
    expect(past).toEqual([])
  })

  it('goes back to what was there before opening a session', () => {
    const opened = sessionReducer(EMPTY_HISTORY, { type: 'open', saved: SESSION })
    expect(opened.session).toBe(SESSION.session)
    expect(sessionReducer(opened, { type: 'undo' }).session).toBe(EMPTY_HISTORY.session)
  })

  it('opens a session of the version before, where some exclusions were not rules yet', () => {
    const old = writeSession(SESSION).replace('"version":3', '"version":2').replace('"settings":{', '"settings":{"excludedTexts":["Turin"],').replace('"reason":"by-hand"', '"reason":"internal"')
    const { session, downloaded } = readSession(parseJson(old))
    expect(session.edits['2:2/2']?.lock).toEqual({ reason: 'by-default' })
    expect(session.names.map(({ name, exclude, saved }) => [name, exclude, saved.length])).toEqual([
      ['Bar', false, 1],
      ['Excluded, turin', true, 1],
    ])
    expect(listSessionRows(session).map(({ id, state, answers }) => [id, state, answers.name])).toEqual([
      ['1:2', 'excluded', 'Excluded, turin'],
      ['2:2', 'ready', 'Bar'],
      ['2:2/2', 'excluded', 'Other'],
    ])
    expect(downloaded).toEqual([RULE])
  })

  it.each([
    ['"version":3', '"version":1', 'version'],
    ['"2026-02-01"', '"2026-02-31"', 'files[0].movements[0].date'],
    ['"2026-02-01"', '"2026-02-01T10:00"', 'files[0].movements[0].date'],
    ['"amount":-120', '"amount":-1.5', 'files[0].movements[0].amount'],
    ['"amount":-120', '"amount":"-120"', 'files[0].movements[0].amount'],
    ['"holder":"M"', '"holder":"X"', 'files[1].holder'],
    ['"source":"ing"', '"source":"other"', 'files[0].source'],
    ['"id":"2"', '"id":"1"', 'ids'],
    ['"line":9', '"line":2', 'files[0] has the same line twice'],
    ['"status":"Approvato"', '"status":null', 'files[1] has Satispay movements without status'],
    ['"externalId":"id-0"', '"externalId":null', 'files[1] has Satispay movements without status or ID'],
    ['"amount":-120', '"amount":-1e300', 'files[0].movements[0].amount'],
    ['"name":"Bar Turin"', '"name":5', 'files[0].movements[0].name'],
    ['"kind":"opening"', '"kind":"first"', 'balanceRows[0].kind'],
    ['"owner":"F"', '"owner":"both"', 'edits.2:2.owner'],
    ['"exclusion":"recover"', '"exclusion":true', 'edits.2:2.exclusion'],
    ['"2:2":{', '"2:7":{', 'edits.2:7'],
    ['"2:2/2"', '"2:2/3"', 'edits.2:2/3'],
    ['"lock":{"reason":"by-hand"}', '"lock":true', 'edits.2:2/2.lock'],
    ['"reason":"by-hand"', '"reason":"x"', 'edits.2:2/2.lock.reason'],
    ['[-20]', '[20]', 'splits.2:2 does not add up'],
    ['[-20]', '[-120]', 'splits.2:2 does not add up'],
    ['"2:2":[-20]', '"2:9":[-20]', 'splits.2:9 does not add up'],
    ['"from":"2026-01-31"', '"from":"yesterday"', 'period.from'],
    ['"match":"contains"', '"match":"any"', 'names[0].recognizedBy[0].match'],
  ])('refuses a file where %s became %s', (piece, replacement, message) => {
    expect(readChanged(piece, replacement)).toThrow(FileError)
    expect(readChanged(piece, replacement)).toThrow(message)
  })
})
