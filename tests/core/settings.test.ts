import { describe, expect, it } from 'vitest'
import { FileError } from '../../src/core/file-error.ts'
import { parseJson } from '../../src/core/json.ts'
import { readSettings } from '../../src/core/settings.ts'

const SETTINGS = {
  people: { F: ['Ada Neri', 'Ada N.'], M: ['Bianca Rossi'] },
  excludedTexts: ['affitto casa'],
  incomeCategories: { always: ['Stipendio', 'Extra'], onlyPositive: ['Regali'] },
}

describe('readSettings', () => {
  it('accepts correct settings, also with nothing to exclude', () => {
    expect(readSettings(SETTINGS)).toEqual(SETTINGS)
    expect(readSettings({ ...SETTINGS, excludedTexts: [] }).excludedTexts).toEqual([])
  })

  it.each([
    [null, 'The settings file'],
    [[], 'The settings file'],
    [{}, 'people'],
    [{ ...SETTINGS, people: { F: ['Ada Neri'] } }, 'people.M'],
    [{ ...SETTINGS, people: { F: ['Ada Neri'], M: [] } }, 'people.M'],
    [{ ...SETTINGS, people: { F: ['Ada Neri', 3], M: ['Bianca Rossi'] } }, 'people.F[1]'],
    [{ ...SETTINGS, excludedTexts: ['ok', ' '] }, 'excludedTexts[1]'],
    [{ ...SETTINGS, excludedTexts: 'affitto' }, 'excludedTexts'],
    [{ ...SETTINGS, incomeCategories: { always: [] } }, 'incomeCategories.onlyPositive'],
    [{ ...SETTINGS, incomeCategories: { always: ['Regali'], onlyPositive: ['regali'] } }, 'regali'],
  ])('refuses %j and says that the problem is in %s', (value, path) => {
    expect(() => readSettings(value)).toThrow(FileError)
    expect(() => readSettings(value)).toThrow(path)
  })
})

describe('parseJson', () => {
  it('reads JSON, and explains when a text is something else', () => {
    expect(parseJson('{"a":1}')).toEqual({ a: 1 })
    expect(() => parseJson('DATA CONTABILE;')).toThrow(FileError)
  })
})
