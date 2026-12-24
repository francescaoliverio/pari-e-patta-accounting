import { describe, expect, it } from 'vitest'
import { FileError } from '../../src/core/file-error.ts'
import { parseJson } from '../../src/core/json.ts'
import { readSession, writeSession } from '../../src/core/session-file.ts'
import type { Session } from '../../src/core/session.ts'
import { ingFile, satispayFile } from '../support/files.ts'

const SESSION: Session = {
  files: [
    ingFile([{}], { id: '1', balanceRows: [{ line: 1, kind: 'opening', amount: -5 }], unreadable: [{ line: 9, reason: 'why', text: 'a;b' }] }),
    satispayFile([{ balanceAfter: 0, note: ' two\tspaces ' }], { id: '2', holder: 'M' }),
  ],
  settings: { people: { F: ['Alice Black'], M: ['Billie White'] }, excludedTexts: [], incomeCategories: { always: [], onlyPositive: [] } },
  rules: [{ match: 'contains', text: 'bar', name: null, category: 'Bar', owner: '2' }],
  edits: { '2:2': { name: null, category: 'Dinner', owner: 'F', note: '', exclusion: 'recover' } },
}

/** Saves the session, replaces one piece of the text and reads it back. */
const readChanged = (piece: string, replacement: string) => {
  const text = writeSession(SESSION)
  expect(text).toContain(piece)
  return () => readSession(parseJson(text.replace(piece, replacement)))
}

describe('readSession', () => {
  it('gives back the same session, days included', () => {
    const session = readSession(parseJson(writeSession(SESSION)))
    expect(session).toEqual(SESSION)
    expect(session.files[0]?.movements[0]?.date).toBeInstanceOf(Temporal.PlainDate)
  })

  it('accepts an empty session', () => {
    const empty: Session = { files: [], settings: null, rules: [], edits: {} }
    expect(readSession(parseJson(writeSession(empty)))).toEqual(empty)
  })

  it.each([
    ['"version":1', '"version":2', 'version'],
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
    ['"2:2"', '"2:7"', 'edits.2:7'],
    ['"match":"contains"', '"match":"any"', 'rules[0].match'],
    ['"excludedTexts":[]', '"excludedTexts":[""]', 'excludedTexts[0]'],
  ])('refuses a file where %s became %s', (piece, replacement, message) => {
    expect(readChanged(piece, replacement)).toThrow(FileError)
    expect(readChanged(piece, replacement)).toThrow(message)
  })
})
