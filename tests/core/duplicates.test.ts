import { describe, expect, it } from 'vitest'
import { findDuplicates, findSharedFiles } from '../../src/core/duplicates.ts'
import { listRows } from '../../src/core/movement.ts'
import { importIng, importSatispay, ingFile, satispayFile } from '../support/files.ts'
import { inventMovements } from '../support/movements.ts'
import { createRandom } from '../support/random.ts'

const NEXT_DAY = Temporal.PlainDate.from('2026-02-03')

describe('findDuplicates', () => {
  it('keeps two identical coffees of the same file', () => {
    expect(findDuplicates(listRows([ingFile([{}, {}])]))).toEqual(new Map())
  })

  it('recognizes the coffees of an overlapping file one by one', () => {
    const files = [ingFile([{}], { id: '1' }), ingFile([{}, {}], { id: '2' })]
    expect(findDuplicates(listRows(files))).toEqual(new Map([['2:2', '1:2']]))
  })

  it.each([{ date: NEXT_DAY }, { bookedOn: NEXT_DAY }, { amount: -121 }, { type: 'Giroconto' }, { description: 'Carta presso Bar Porto' }])('keeps rows that differ in %o', (change) => {
    expect(findDuplicates(listRows([ingFile([{}], { id: '1' }), ingFile([change], { id: '2' })])).size).toBe(0)
  })

  it('keeps the same row in the accounts of two people', () => {
    expect(findDuplicates(listRows([ingFile([{}], { id: '1', holder: 'F' }), ingFile([{}], { id: '2', holder: 'M' })])).size).toBe(0)
    expect(findDuplicates(listRows([satispayFile([{}], { id: '1', holder: 'F' }), satispayFile([{}], { id: '2', holder: 'M' })])).size).toBe(0)
  })

  it('recognizes Satispay rows by id, whatever else is in them', () => {
    const files = [satispayFile([{ externalId: 'a' }, { externalId: 'b' }], { id: '1' }), satispayFile([{ externalId: 'b', name: 'Other' }], { id: '2' })]
    expect(findDuplicates(listRows(files))).toEqual(new Map([['2:2', '1:3']]))
  })

  it('keeps the approved row when the older file still says that it is waiting', () => {
    const files = [satispayFile([{ status: 'In corso' }], { id: '1' }), satispayFile([{}], { id: '2' })]
    expect(findDuplicates(listRows(files))).toEqual(new Map([['1:2', '2:2']]))
  })

  it('keeps a status never seen before, in any order, so that the user sees it', () => {
    const [waiting, approved, unknown] = [{ status: 'In corso' }, {}, { status: 'New Status' }]
    const files = [satispayFile([approved], { id: '1' }), satispayFile([unknown], { id: '2' }), satispayFile([waiting], { id: '3' })]
    expect(findDuplicates(listRows(files))).toEqual(
      new Map([
        ['1:2', '2:2'],
        ['3:2', '2:2'],
      ]),
    )
  })

  it('keeps the first of two copies that are both approved or both waiting', () => {
    expect(findDuplicates(listRows([satispayFile([{}], { id: '1' }), satispayFile([{}], { id: '2' })]))).toEqual(new Map([['2:2', '1:2']]))
    const waiting = [{ status: 'In corso' }]
    expect(findDuplicates(listRows([satispayFile(waiting, { id: '1' }), satispayFile(waiting, { id: '2' })]))).toEqual(new Map([['2:2', '1:2']]))
  })

  it('finds every row of a file imported twice, and only the shared ones of overlapping files', () => {
    const movements = inventMovements(createRandom(1), 1000)
    expect(findDuplicates(listRows([importIng(movements, '1', 'F'), importIng(movements, '2', 'F')])).size).toBe(1000)
    // Files are exported by whole days, so the cut is where the day changes
    const older = movements.filter(({ day }) => day.toString() <= '2026-08-01')
    const newer = movements.filter(({ day }) => day.toString() > '2026-05-01')
    expect(older.length + newer.length).toBeGreaterThan(1000)
    const files = [importIng(older, '1', 'F'), importIng(newer, '2', 'F')]
    expect(listRows(files).length - findDuplicates(listRows(files)).size).toBe(1000)
  })
})

describe('findSharedFiles', () => {
  it('finds the same export imported for both people, also when one is longer', () => {
    const movements = inventMovements(createRandom(2), 100)
    const files = [importIng(movements, '1', 'F'), importSatispay(movements, '2', 'F'), importIng(movements.slice(0, 40), '3', 'M'), importSatispay(movements, '4', 'M')]
    expect(findSharedFiles(files).map((pair) => pair.map(({ id }) => id))).toEqual([
      ['1', '3'],
      ['2', '4'],
    ])
  })

  it('says nothing about the files of one person, empty files, or people with a few equal rows', () => {
    const [mine, other] = [{ description: 'mine' }, { description: 'other' }]
    expect(findSharedFiles([ingFile([{}]), ingFile([{}], { id: '2' })])).toEqual([])
    expect(findSharedFiles([ingFile([]), ingFile([], { id: '2', holder: 'M' })])).toEqual([])
    expect(findSharedFiles([ingFile([{}, mine]), ingFile([{}, other], { id: '2', holder: 'M' })])).toEqual([])
  })
})
