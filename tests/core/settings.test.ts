import { describe, expect, it } from 'vitest'
import { FileError } from '../../src/core/file-error.ts'
import { parseJson } from '../../src/core/json.ts'
import { readSettings } from '../../src/core/settings.ts'

const SETTINGS = {
  people: { F: ['Alice Black', 'Alice B.'], M: ['Billie White'] },
  excludedTexts: ['house rent'],
  incomeCategories: { always: ['Salary', 'Extra'], onlyPositive: ['Gifts'] },
  categories: ['Gifts', 'Bar'],
}

describe('readSettings', () => {
  it('accepts correct settings, also with nothing to exclude', () => {
    expect(readSettings(SETTINGS)).toEqual(SETTINGS)
    expect(readSettings({ ...SETTINGS, excludedTexts: [] }).excludedTexts).toEqual([])
  })

  it('keeps the order of the categories, once each, and does without them', () => {
    const { categories: _, ...old } = SETTINGS
    expect(readSettings(old).categories).toEqual([])
    expect(readSettings({ ...SETTINGS, categories: ['Gifts', ' Bar', 'Bar'] }).categories).toEqual(['Gifts', 'Bar'])
  })

  it.each([
    [null, 'The settings file'],
    [[], 'The settings file'],
    [{}, 'people'],
    [{ ...SETTINGS, people: { F: ['Alice Black'] } }, 'people.M'],
    [{ ...SETTINGS, people: { F: ['Alice Black'], M: [] } }, 'people.M'],
    [{ ...SETTINGS, people: { F: ['Alice Black', 3], M: ['Billie White'] } }, 'people.F[1]'],
    [{ ...SETTINGS, excludedTexts: ['ok', ' '] }, 'excludedTexts[1]'],
    [{ ...SETTINGS, excludedTexts: 'rent' }, 'excludedTexts'],
    [{ ...SETTINGS, categories: ['Bar', ''] }, 'categories[1]'],
    [{ ...SETTINGS, incomeCategories: { always: [] } }, 'incomeCategories.onlyPositive'],
    [{ ...SETTINGS, incomeCategories: { always: ['Gifts'], onlyPositive: ['gifts'] } }, 'gifts'],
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
