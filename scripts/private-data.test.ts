import { describe, expect, it } from 'vitest'
import { findIbanLines, isMisplacedDataFile } from './private-data.mjs'

// Public example IBAN, built here so that this file passes its own check
const EXAMPLE_IBAN = ['IT60', 'X054', '2811', '1010', '0000', '0123', '456']

describe('isMisplacedDataFile', () => {
  it.each(['export.csv', 'data/Bank.XLSX', 'old.xls', 'src/tests/fixtures/export.csv', 'mappings.json', 'data/session.JSON', 'src/package.json'])('blocks %s', (path) => {
    expect(isMisplacedDataFile(path)).toBe(true)
  })

  it.each(['tests/fixtures/ing.csv', 'tests/fixtures/rules.json', 'package.json', '.claude/settings.json', 'src/core/csv.ts', 'README.md'])('accepts %s', (path) => {
    expect(isMisplacedDataFile(path)).toBe(false)
  })
})

describe('findIbanLines', () => {
  it('finds an IBAN with and without spaces, also in the middle of a sentence', () => {
    const text = ['first line', `IBAN ${EXAMPLE_IBAN.join('')} Note: RENT`, `paid to ${EXAMPLE_IBAN.join(' ')} TODAY`].join('\n')
    expect(findIbanLines(text)).toEqual([2, 3])
  })

  it('accepts an invented IBAN with wrong control digits', () => {
    expect(findIbanLines(EXAMPLE_IBAN.join('').replace('IT60', 'IT00'))).toEqual([])
  })
})
