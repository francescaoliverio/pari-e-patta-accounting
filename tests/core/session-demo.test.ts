import { describe, expect, it } from 'vitest'
import { parseJson } from '../../src/core/json.ts'
import { readSession, writeSession } from '../../src/core/session-file.ts'
import { EMPTY_HISTORY, forgetBefore, takeConfig, type SessionHistory } from '../../src/core/session.ts'
import { ingFile } from '../support/files.ts'
import { load, nameRule, run, SETTINGS, shops, startWith } from '../support/session.ts'

const INVENTED = startWith([ingFile(shops('Invented Bar'))], [nameRule('Invented Bar', 'invented')])
const DEMO = { session: INVENTED.session, downloaded: takeConfig(INVENTED.session) }

/** Settings and rules of the user: one rule is not in a file yet. */
const MINE = run(EMPTY_HISTORY, load({ settings: SETTINGS, rules: [nameRule('Market', 'market')] }), { type: 'renameGroup', from: 'Market', to: 'Market 24' })

/** Takes away the steps to undo, that are never saved. */
const withoutPast = ({ past: _past, ...saved }: SessionHistory) => saved

/** Saves the session and reads it back, like a reload. */
const reload = (history: SessionHistory): SessionHistory => ({ ...readSession(parseJson(writeSession(history))), past: [] })

/** A session as it was saved before the demo existed. */
const SAVED_BEFORE =
  '{"version":3,"files":[{"id":"1","name":"ing.csv","holder":"A","source":"ing","movements":[{"line":2,"date":"2026-02-01","bookedOn":"2026-02-02","name":"Bar Turin","amount":-120,"type":"Pagamento Carta","status":null,"note":"","description":"Carta presso Bar Turin","externalId":null,"balanceAfter":null}],"balanceRows":[],"unreadable":[]}],"settings":{"people":[{"letter":"A","name":"","accountNames":[]},{"letter":"B","name":"","accountNames":[]}],"both":"2","categories":[],"incomeCategories":{"always":[],"onlyPositive":[]},"nameCleaning":{"keepAfter":[],"remove":[]}},"names":[{"name":"Bar Turin","category":"Bar","owner":"both","exclude":false,"recognizedBy":[{"match":"contains","text":"bar turin"}],"saved":[{"name":"Bar Turin","category":"Bar","owner":"both","exclude":false,"recognizedBy":[{"match":"contains","text":"bar turin"}]}]}],"edits":{"1:2":{"name":null,"category":"Bar","owner":"both","note":"mine","exclusion":null,"lock":{"reason":null}}},"splits":{},"downloaded":{"settings":{"people":[{"letter":"A","name":"","accountNames":[]},{"letter":"B","name":"","accountNames":[]}],"both":"2","categories":[],"incomeCategories":{"always":[],"onlyPositive":[]},"nameCleaning":{"keepAfter":[],"remove":[]}},"rules":[]},"period":{"from":null,"to":null}}'

describe('demo', () => {
  it.each([
    ['nothing', EMPTY_HISTORY],
    ['settings and rules', MINE],
  ])('takes the place of %s, and gives it back when it is left, also after a reload', (_, before) => {
    const started = run(before, { type: 'startDemo', demo: DEMO })
    expect(started).toMatchObject(DEMO)
    expect(started.demo).not.toBeNull()
    for (const history of [started, reload(started), run(started, { type: 'lock', ids: ['1:2'] }, { type: 'removeName', name: 'Invented Bar' })]) {
      const left = run(history, { type: 'clear', keep: 'beforeDemo' })
      expect(withoutPast(left)).toEqual(withoutPast(before))
      expect(run(left, { type: 'undo' })).toEqual(history)
    }
  })

  it('can be undone, and then there is nothing to leave', () => {
    const undone = run(MINE, { type: 'startDemo', demo: DEMO }, { type: 'undo' })
    expect(undone).toEqual(MINE)
    expect(run(undone, { type: 'clear', keep: 'beforeDemo' })).toBe(undone)
  })

  it('never takes the place of a real file, and never starts twice', () => {
    const real = startWith([ingFile(shops('Bar Sunny'))])
    expect(run(real, { type: 'startDemo', demo: DEMO })).toBe(real)
    const started = run(MINE, { type: 'startDemo', demo: DEMO })
    expect(run(started, { type: 'startDemo', demo: DEMO })).toBe(started)
  })

  it('does not leave its settings in a new session', () => {
    const started = run(MINE, { type: 'startDemo', demo: DEMO })
    expect(run(started, { type: 'clear', keep: 'settings' })).toEqual(run(MINE, { type: 'clear', keep: 'settings' }))
    expect(run(started, { type: 'clear', keep: 'nothing' })).toEqual(EMPTY_HISTORY)
  })

  it('goes away when a session is opened, and comes back with undo', () => {
    const started = run(EMPTY_HISTORY, { type: 'startDemo', demo: DEMO })
    const opened = run(started, { type: 'open', saved: readSession(parseJson(SAVED_BEFORE)) })
    expect(opened.demo).toBeNull()
    expect(run(opened, { type: 'undo' })).toEqual(started)
  })

  it.each([
    ['a real month', startWith([ingFile(shops('Bar Sunny'))], [nameRule('Bar Sunny', 'sunny')])],
    ['settings and rules', MINE],
    ['the demo, started over settings and rules', run(MINE, { type: 'startDemo', demo: DEMO })],
  ])('opened from a file gives back %s, and not what was in the file', (_, mine) => {
    const saved = withoutPast(run(EMPTY_HISTORY, load({ rules: [nameRule('Other', 'other')] }), { type: 'startDemo', demo: DEMO }))
    const opened = run(mine, { type: 'open', saved })
    expect(opened.session).toEqual(DEMO.session)
    expect(withoutPast(run(opened, { type: 'clear', keep: 'beforeDemo' }))).toEqual({ ...withoutPast(mine), ...mine.demo?.before, demo: null })
  })

  it('is downloaded without what the user had before it', () => {
    const started = run(MINE, { type: 'startDemo', demo: DEMO })
    expect(forgetBefore(started)).toEqual({ ...started, demo: run(EMPTY_HISTORY, { type: 'startDemo', demo: DEMO }).demo })
    expect(writeSession(forgetBefore(started))).not.toContain('Alice')
    expect(forgetBefore(MINE)).toBe(MINE)
  })

  it('never takes a file of the user', () => {
    const started = run(MINE, { type: 'startDemo', demo: DEMO })
    expect(run(started, { type: 'import', file: ingFile(shops('Bar Sunny')) })).toBe(started)
    expect(run(started, load({ rules: [nameRule('Bar Sunny', 'sunny')] }))).toBe(started)
  })

  it('is the same in another tab, also when what was there before is different', () => {
    const saved = withoutPast(run(EMPTY_HISTORY, { type: 'startDemo', demo: DEMO }))
    expect(withoutPast(run(MINE, { type: 'follow', saved }))).toEqual(saved)
  })
})

describe('session saved before the demo existed', () => {
  it('still opens as a real one, with everything the user did', () => {
    const { session, demo } = readSession(parseJson(SAVED_BEFORE))
    expect(demo).toBeNull()
    expect(session.files.map(({ name, movements }) => [name, movements.length])).toEqual([['ing.csv', 1]])
    expect(session.edits['1:2']).toMatchObject({ note: 'mine', lock: { reason: null } })
    expect(session.names.map(({ name }) => name)).toEqual(['Bar Turin'])
  })

  it('is written again in the same way, so that a tab with the version before can read it', () => {
    expect(writeSession(readSession(parseJson(SAVED_BEFORE)))).toBe(SAVED_BEFORE)
  })
})

describe('session with invented data', () => {
  it('has another version, so that a tab with the code before the demo does not take it for a real one', () => {
    expect(parseJson(writeSession(run(MINE, { type: 'startDemo', demo: DEMO })))).toMatchObject({ version: 4, demo: { before: { version: 3 } } })
  })

  it.each([
    ['null', 'demo should be'],
    ['"yes"', 'demo should be'],
    ['{}', 'The session file should be'],
    ['{"before":{"version":3}}', 'files should be'],
  ])('is refused when it says %s about what was there before', (demo, message) => {
    expect(() => readSession(parseJson(SAVED_BEFORE.replace('"version":3,', `"version":4,"demo":${demo},`)))).toThrow(message)
  })
})
