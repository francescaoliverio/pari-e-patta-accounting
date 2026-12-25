import { describe, expect, it } from 'vitest'
import { EMPTY_HISTORY } from '../../src/core/session.ts'
import { describeSession, forgetDamaged, loadSession, saveSession, SESSION_KEY, type GetStorage } from '../../src/ui/session-store.ts'
import { ingFile } from '../support/files.ts'
import { run, shops, startWith } from '../support/session.ts'

/** Makes a storage that can hold a few characters. */
function makeStorage(content: Record<string, string> = {}, room = Infinity): GetStorage {
  const items = new Map(Object.entries(content))
  const storage: ReturnType<GetStorage> = {
    /** Gives a saved text. */
    getItem(key) {
      return items.get(key) ?? null
    },
    /** Keeps a text, if there is room for it together with the others. */
    setItem(key, value) {
      const others = [...items].filter(([other]) => other !== key).reduce((total, [, text]) => total + text.length, 0)
      if (others + value.length > room) throw new DOMException('no room', 'QuotaExceededError')
      items.set(key, value)
    },
    /** Deletes a text. */
    removeItem(key) {
      items.delete(key)
    },
  }
  return () => storage
}

/** Behaves like a browser that blocks the storage: also asking for it is an error. */
const blocked: GetStorage = () => {
  throw new DOMException('no access', 'SecurityError')
}

const HISTORY = run(startWith([ingFile(shops('Bar Sunny'))]), { type: 'edit', ids: ['1:2'], changes: { note: 'mine' } })

describe('session kept in the browser', () => {
  it('is the same when the page opens again, without the steps to undo', () => {
    const storage = makeStorage()
    expect(saveSession(storage, describeSession(HISTORY))).toBe('saved')
    const { past: _past, ...saved } = HISTORY
    expect(loadSession(storage)).toEqual({ saved, damaged: null, state: 'saved' })
  })

  it('leaves nothing when it is empty', () => {
    const storage = makeStorage()
    saveSession(storage, describeSession(HISTORY))
    expect(describeSession(EMPTY_HISTORY)).toBeNull()
    saveSession(storage, null)
    expect(storage().getItem(SESSION_KEY)).toBeNull()
    expect(loadSession(storage)).toEqual({ saved: null, damaged: null, state: 'saved' })
  })

  it.each(['{"version":2,"files":[', '{"version":99}', 'x'])('is put aside when it is damaged, and the new work does not replace it: %s', (text) => {
    const storage = makeStorage({ [SESSION_KEY]: text })
    expect(loadSession(storage)).toEqual({ saved: null, damaged: text, state: 'saved' })
    saveSession(storage, describeSession(HISTORY))
    expect(loadSession(storage)).toMatchObject({ damaged: text, saved: { session: HISTORY.session } })
    forgetDamaged(storage)
    expect(loadSession(storage).damaged).toBeNull()
  })

  it('is put aside also when there is no room for two copies of it', () => {
    const storage = makeStorage({ [SESSION_KEY]: 'damaged' }, 'damaged'.length + 2)
    expect(loadSession(storage).damaged).toBe('damaged')
    expect(loadSession(storage)).toEqual({ saved: null, damaged: 'damaged', state: 'saved' })
    expect(storage().getItem(SESSION_KEY)).toBeNull()
  })

  it('says when there is no room, and keeps the last one that was saved', () => {
    const text = describeSession(HISTORY) ?? ''
    const storage = makeStorage({ [SESSION_KEY]: text }, text.length)
    expect(saveSession(storage, `${text} `)).toBe('full')
    expect(storage().getItem(SESSION_KEY)).toBe(text)
  })

  it('never stops the page when the storage is blocked', () => {
    expect(loadSession(blocked)).toEqual({ saved: null, damaged: null, state: 'blocked' })
    expect(saveSession(blocked, 'x')).toBe('blocked')
    expect(() => forgetDamaged(blocked)).not.toThrow()
  })
})
