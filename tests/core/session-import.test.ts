import { describe, expect, it } from 'vitest'
import { listSessionRows } from '../../src/core/session-rows.ts'
import type { SessionHistory } from '../../src/core/session.ts'
import { ingFile, satispayFile } from '../support/files.ts'
import { nameRule, rowOf, run, startWith } from '../support/session.ts'

const RULES = [nameRule('Bar Turin', 'bar turin', { category: 'Bar', owner: 'both' })]
const [APPROVED, CANCELLED, WAITING] = [{}, { status: 'Annullato' }, { status: 'In corso' }]

/** Shows how each row counts. */
const show = (history: SessionHistory) =>
  listSessionRows(history.session).map(({ id, state, reason, isLocked, isDisputed }) => [id, state, reason, isLocked && 'locked', isDisputed && 'disputed'].filter(Boolean).join(' '))

/** Imports a Satispay file with one movement, always the same. */
const then = (change: object) => ({ type: 'import', file: satispayFile([change]) }) as const

describe('a payment that is approved in one file and cancelled in another', () => {
  it.each([
    ['approved, then cancelled', APPROVED, CANCELLED, ['1:2 review disputed', '2:2 excluded duplicate']],
    ['cancelled, then approved', CANCELLED, APPROVED, ['1:2 excluded duplicate', '2:2 review disputed']],
  ])('goes to review: %s', (_title, first, second, expected) => {
    expect(show(run(startWith([satispayFile([first])], RULES), then(second)))).toEqual(expected)
  })

  it('is unlocked, and keeps the answers', () => {
    const locked = run(startWith([satispayFile([APPROVED])], RULES), { type: 'edit', ids: ['1:2'], changes: { note: 'mine' } }, { type: 'lock', ids: ['1:2'] })
    const history = run(locked, then(CANCELLED))
    expect(rowOf(history, '1:2')).toMatchObject({ state: 'review', isLocked: false, isDisputed: true, answers: { category: 'Bar', owner: 'both', note: 'mine' } })
    expect(run(history, { type: 'lock', ids: ['1:2'] })).toBe(history)
    expect(run(history, { type: 'undo' }).session).toBe(locked.session)
  })

  it('is decided by the user, once', () => {
    const history = run(startWith([satispayFile([APPROVED])], RULES), then(CANCELLED))
    const kept = run(history, { type: 'edit', ids: ['1:2'], changes: { exclusion: 'recover' } })
    expect(show(kept)[0]).toBe('1:2 ready')
    expect(show(run(kept, then(CANCELLED)))[0]).toBe('1:2 ready')
    expect(show(run(history, { type: 'edit', ids: ['1:2'], changes: { exclusion: 'exclude' } }))[0]).toBe('1:2 excluded by-hand')
  })

  it('stays excluded when it was excluded by hand, or by a rule', () => {
    const excluded = run(startWith([satispayFile([APPROVED])], RULES), { type: 'edit', ids: ['1:2'], changes: { exclusion: 'exclude' } }, then(CANCELLED))
    expect(show(excluded)[0]).toBe('1:2 excluded by-hand')
    const internal = { type: 'Dalla Banca' }
    expect(
      show(
        run(
          startWith([satispayFile([internal])], [nameRule('Top-up', 'x', { exclude: true, recognizedBy: [{ match: 'exact', in: 'type', text: 'dalla banca' }] })]),
          then({ ...internal, ...CANCELLED }),
        ),
      )[0],
    ).toBe('1:2 excluded by-default')
  })
})

describe('a payment that was waiting', () => {
  const recovered = run(startWith([satispayFile([WAITING])], RULES), { type: 'edit', ids: ['1:2'], changes: { exclusion: 'recover' } })
  const locked = run(recovered, { type: 'lock', ids: ['1:2'] })

  it('goes to review if it was locked and is now cancelled', () => {
    expect(show(locked)).toEqual(['1:2 done locked'])
    expect(show(run(locked, then(CANCELLED)))).toEqual(['1:2 excluded duplicate', '2:2 review disputed'])
  })

  it('stays locked when it is approved with the same amount, and is counted once', () => {
    expect(show(run(locked, then(APPROVED)))).toEqual(['1:2 excluded duplicate', '2:2 done locked'])
    expect(show(run(locked, then({ amount: -121 })))).toEqual(['1:2 excluded duplicate', '2:2 ready'])
  })

  it('comes back if it was locked as excluded and is now approved, or the expense would be lost', () => {
    const excluded = run(startWith([satispayFile([WAITING])], RULES), { type: 'lock', ids: ['1:2'] })
    expect(show(excluded)).toEqual(['1:2 excluded not-approved locked'])
    expect(show(run(excluded, then(APPROVED)))).toEqual(['1:2 excluded duplicate', '2:2 ready'])
  })

  it('keeps its parts when they still fit, and joins them when they do not', () => {
    const split = run(recovered, { type: 'split', movementId: '1:2', others: [-20] }, { type: 'edit', ids: ['1:2/2'], changes: { note: 'second' } })
    const approved = run(split, then(APPROVED))
    expect(show(approved)).toEqual(['1:2 excluded duplicate', '2:2 ready', '2:2/2 ready'])
    expect(rowOf(approved, '2:2/2')).toMatchObject({ amount: -20, answers: { note: 'second' } })
    const smaller = run(split, then({ amount: -20 }))
    expect(show(smaller)).toEqual(['1:2 excluded duplicate', '2:2 ready'])
    // The answers of the second part would be about a part that is not there
    expect(smaller.session.edits).toEqual({})
  })
})

it('leaves a locked row as it is when the same file comes again', () => {
  const locked = run(startWith([ingFile([{}, {}])], RULES), { type: 'lock', ids: ['1:2', '1:3'] })
  expect(show(run(locked, { type: 'import', file: ingFile([{}, {}]) }))).toEqual(['1:2 done locked', '1:3 done locked', '2:2 excluded duplicate', '2:3 excluded duplicate'])
})

describe('a locked payment with a status never seen before', () => {
  const settled = { category: 'Bar', owner: 'both' } as const
  const locked = run(startWith([satispayFile([{ status: 'Suspended' }])]), { type: 'edit', ids: ['1:2'], changes: settled }, { type: 'lock', ids: ['1:2'] })

  it('goes to review when it is cancelled, or the expense would be counted without a word', () => {
    expect(show(locked)).toEqual(['1:2 done locked'])
    expect(show(run(locked, then(CANCELLED)))).toEqual(['1:2 review disputed', '2:2 excluded duplicate'])
  })

  it('is also what unlocks an approved one', () => {
    const approved = run(startWith([satispayFile([APPROVED])], RULES), { type: 'lock', ids: ['1:2'] })
    expect(show(run(approved, then({ status: 'Suspended' })))).toEqual(['1:2 excluded duplicate', '2:2 ready'])
  })
})

it('does not ask about a cancelled payment that was already locked as excluded', () => {
  const locked = run(startWith([satispayFile([WAITING])], RULES), { type: 'lock', ids: ['1:2'] })
  expect(show(run(locked, then(CANCELLED)))).toEqual(['1:2 excluded duplicate', '2:2 excluded not-approved'])
})

it('moves the decisions about thousands of payments in a moment', () => {
  /** Makes a file with many payments, all with the same status. */
  const file = (status: string) => satispayFile(Array.from({ length: 2000 }, () => ({ status })))
  const recovered = run(startWith([file('In corso')], RULES), { type: 'edit', ids: Array.from({ length: 2000 }, (_, index) => `1:${index + 2}`), changes: { note: 'mine' } })
  const start = performance.now()
  const history = run(recovered, { type: 'import', file: file('Approvato') })
  // It takes a few tens of milliseconds, and more than a second when all the decisions are copied for each payment
  expect(performance.now() - start).toBeLessThan(700)
  expect(Object.keys(history.session.edits)).toHaveLength(2000)
})
