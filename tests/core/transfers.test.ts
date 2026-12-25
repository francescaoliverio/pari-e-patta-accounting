import { describe, expect, it } from 'vitest'
import { listRows, type Movement, type SourceFile } from '../../src/core/movement.ts'
import { findUnmatchedTransfers } from '../../src/core/transfers.ts'
import { ingFile, satispayFile } from '../support/files.ts'

/** Makes a top-up as the bank sees it. */
const debit = (day: string, amount = -5000): Partial<Movement> => ({
  type: 'Addebito Diretto',
  name: 'Satispay Europe S.A.',
  description: "Ricarica dell'app Satispay",
  date: Temporal.PlainDate.from(day),
  amount,
})

/** Makes a top-up as Satispay sees it. */
const topUp = (day: string, amount = 5000): Partial<Movement> => ({ type: 'Dalla Banca', date: Temporal.PlainDate.from(day), amount })

/** Ordinary payments at the two ends of the month, so that the file covers all of it. */
const MONTH = [{ date: Temporal.PlainDate.from('2026-01-01') }, { date: Temporal.PlainDate.from('2026-03-31') }]

/** Lists the ids of the transfers left alone. */
const unmatched = (...files: SourceFile[]) => findUnmatchedTransfers(listRows(files), files).map(({ id }) => id)

describe('findUnmatchedTransfers', () => {
  it('matches the same amount within five days, in both directions', () => {
    expect(unmatched(ingFile([debit('2026-02-06')]), satispayFile([topUp('2026-02-01')]))).toEqual([])
    expect(unmatched(ingFile([debit('2026-02-01')]), satispayFile([topUp('2026-02-06')]))).toEqual([])
    expect(unmatched(ingFile([debit('2026-02-07'), ...MONTH]), satispayFile([topUp('2026-02-01'), ...MONTH]))).toEqual(['2:2', '1:2'])
  })

  it('matches transfers from Satispay to the bank', () => {
    const day = Temporal.PlainDate.from('2026-02-01')
    const received = { type: 'Accredito Bonifico', name: 'Satispay Europe S.A.', amount: 3000, date: day }
    expect(unmatched(ingFile([received]), satispayFile([{ type: 'Verso la Banca', amount: -3000, date: day }]))).toEqual([])
    expect(unmatched(ingFile(MONTH), satispayFile([{ type: 'Verso la Banca', amount: -3000, date: day }]))).toEqual(['2:2'])
    expect(unmatched(ingFile([received]), satispayFile(MONTH))).toEqual(['1:2'])
  })

  it('uses each transfer once, also with the same amount every week', () => {
    const bank = ingFile([debit('2026-02-04'), debit('2026-02-11'), debit('2026-02-18')])
    expect(unmatched(bank, satispayFile([topUp('2026-02-15'), topUp('2026-02-08'), topUp('2026-02-01')]))).toEqual([])
    // One is missing: which one cannot be known for sure
    expect(unmatched(bank, satispayFile([topUp('2026-02-15'), topUp('2026-02-01'), ...MONTH]))).toHaveLength(1)
  })

  it('leaves alone as few as possible, and lists them by date', () => {
    expect(unmatched(ingFile([debit('2026-02-01'), debit('2026-02-05')]), satispayFile([topUp('2026-02-08'), topUp('2026-02-06')]))).toEqual([])
    expect(unmatched(ingFile([debit('2026-02-09', -1), debit('2026-02-01', -2), ...MONTH]), satispayFile([topUp('2026-02-05', 3), ...MONTH]))).toEqual(['1:3', '2:2', '1:2'])
  })

  it('does not match other amounts, other people or two rows of the same account', () => {
    expect(unmatched(ingFile([debit('2026-02-01')]), satispayFile([topUp('2026-02-01', 5001)]))).toHaveLength(2)
    expect(
      unmatched(ingFile([debit('2026-02-01')]), satispayFile([topUp('2026-02-01'), ...MONTH], { holder: 'B' }), satispayFile(MONTH, { id: '3' }), ingFile(MONTH, { id: '4', holder: 'B' })),
    ).toHaveLength(2)
    expect(unmatched(ingFile([debit('2026-02-01'), debit('2026-02-01')]), satispayFile(MONTH))).toHaveLength(2)
  })

  it('ignores ordinary payments and transfers that are not approved', () => {
    expect(unmatched(ingFile([{}]), satispayFile([{}, { ...topUp('2026-02-01'), status: 'Annullato' }]))).toEqual([])
  })

  it('says nothing about the days that the other account does not cover', () => {
    expect(unmatched(ingFile([debit('2026-02-01')]))).toEqual([])
    expect(unmatched(ingFile([debit('2026-02-10')]), satispayFile([{ date: Temporal.PlainDate.from('2026-02-01') }, { date: Temporal.PlainDate.from('2026-02-09') }]))).toEqual([])
    expect(unmatched(ingFile([debit('2026-02-09')]), satispayFile([{ date: Temporal.PlainDate.from('2026-02-01') }, { date: Temporal.PlainDate.from('2026-02-09') }]))).toEqual(['1:2'])
    expect(unmatched(ingFile([debit('2026-02-09')]), satispayFile([]))).toEqual([])
  })

  it('looks only at the days covered by the files of the same person', () => {
    expect(unmatched(ingFile([debit('2026-02-01')]), satispayFile(MONTH, { holder: 'B' }))).toEqual([])
  })
})
