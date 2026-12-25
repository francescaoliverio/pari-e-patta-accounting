import { describe, expect, it } from 'vitest'
import { FileError } from '../../src/core/file-error.ts'
import { parseJson } from '../../src/core/json.ts'
import { EMPTY_SETTINGS, readOldExclusions, readOldSettings, readSettings, writeSettings, type Settings } from '../../src/core/settings.ts'

const PERSON = { letter: 'F', name: 'Alice', accountNames: ['Alice Black', 'Alice B.'] }
const OTHER = { letter: 'M', name: '', accountNames: ['Billie White'] }
const FILE = {
  people: [PERSON, OTHER],
  both: '2',
  categories: ['Gifts', 'Bar'],
  incomeCategories: { always: ['Salary', 'Extra'], onlyPositive: ['Gifts'] },
  nameCleaning: { keepAfter: ['SumUp *'], remove: ['Srl'] },
}
const SETTINGS: Settings = { ...FILE, people: { A: PERSON, B: OTHER } }
const OLD_FILE = { ...FILE, people: { F: PERSON.accountNames, M: OTHER.accountNames } }

describe('readSettings', () => {
  it('gives back what was written', () => {
    expect(readSettings(writeSettings(SETTINGS), EMPTY_SETTINGS)).toEqual(SETTINGS)
    expect(readSettings(writeSettings(EMPTY_SETTINGS), SETTINGS)).toEqual(EMPTY_SETTINGS)
  })

  it('keeps who is who, whatever the order in the file, because the bank files already loaded are of someone', () => {
    expect(readSettings({ ...FILE, people: [OTHER, PERSON] }, SETTINGS)).toEqual(SETTINGS)
    expect(readSettings({ ...FILE, people: [OTHER, { ...PERSON, letter: 'X' }] }, SETTINGS).people.B).toEqual(OTHER)
    expect(readSettings({ ...FILE, people: [OTHER, PERSON] }, EMPTY_SETTINGS).people).toEqual({ A: OTHER, B: PERSON })
    expect(readSettings({ ...FILE, people: [{ ...PERSON, letter: 'B' }, OTHER] }, null).people.A.letter).toBe('B')
  })

  it('keeps the order of the categories, once each, and does without them, without names and without anything to take off them', () => {
    const { categories: _, nameCleaning: __, ...old } = FILE
    expect(readSettings(old, null)).toMatchObject({ categories: [], nameCleaning: { keepAfter: [], remove: [] } })
    expect(readSettings({ ...FILE, categories: ['Gifts', ' Bar', 'Bar'] }, null).categories).toEqual(['Gifts', 'Bar'])
    expect(readSettings({ ...FILE, people: [{ letter: 'F', accountNames: [] }, OTHER] }, null).people.A).toEqual({ letter: 'F', name: '', accountNames: [] })
  })

  it.each([
    [null, 'The file'],
    [{}, 'people'],
    [{ ...FILE, people: [PERSON] }, 'people should be two'],
    [{ ...FILE, people: [PERSON, OTHER, OTHER] }, 'people should be two'],
    [{ ...FILE, people: [{ ...PERSON, letter: ' ' }, OTHER] }, 'people[0].letter'],
    [{ ...FILE, people: [{ ...PERSON, name: 5 }, OTHER] }, 'people[0].name'],
    [{ ...FILE, people: [{ ...PERSON, accountNames: ['Alice Black', 3] }, OTHER] }, 'people[0].accountNames[1]'],
    [{ ...FILE, people: [PERSON, { ...OTHER, letter: 'f' }] }, 'different letters'],
    [{ ...FILE, both: 'M' }, 'different letters'],
    [{ ...FILE, both: '' }, 'both'],
    [{ ...FILE, categories: ['Bar', ''] }, 'categories[1]'],
    [{ ...FILE, nameCleaning: { keepAfter: [''] } }, 'nameCleaning.keepAfter[0]'],
    [{ ...FILE, incomeCategories: { always: [] } }, 'incomeCategories.onlyPositive'],
    [{ ...FILE, incomeCategories: { always: ['Gifts'], onlyPositive: ['gifts'] } }, 'gifts'],
  ])('refuses %j and says that the problem is in %s', (value, path) => {
    expect(() => readSettings(value, EMPTY_SETTINGS)).toThrow(FileError)
    expect(() => readSettings(value, EMPTY_SETTINGS)).toThrow(path)
  })
})

describe('readOldSettings', () => {
  it('takes the letters from the keys of the people, in any order', () => {
    const settings = { ...SETTINGS, people: { A: { ...PERSON, name: '' }, B: OTHER }, nameCleaning: { keepAfter: [], remove: [] } }
    expect(readOldSettings(OLD_FILE, EMPTY_SETTINGS)).toEqual(settings)
    expect(readOldSettings({ ...OLD_FILE, people: { M: OTHER.accountNames, F: PERSON.accountNames } }, SETTINGS)).toEqual(settings)
  })

  it.each([
    [{ ...OLD_FILE, people: { F: ['Alice Black'] } }, 'people should be two'],
    [{ ...OLD_FILE, people: { F: ['Alice Black'], M: [] } }, 'people.M'],
    [{ ...OLD_FILE, people: { F: ['Alice Black', 3], M: ['Billie White'] } }, 'people.F[1]'],
  ])('refuses %j and says that the problem is in %s', (value, path) => {
    expect(() => readOldSettings(value, EMPTY_SETTINGS)).toThrow(path)
  })
})

describe('readOldExclusions', () => {
  it('makes a rule of each text to exclude, once', () => {
    const recognizedBy = [{ match: 'contains', in: 'anywhere', text: 'house rent' }]
    expect(readOldExclusions({ ...OLD_FILE, excludedTexts: ['House  rent', 'house rent'] })).toEqual([{ name: 'Excluded, house rent', category: null, owner: null, exclude: true, recognizedBy }])
    expect(readOldExclusions(OLD_FILE)).toEqual([])
  })

  it.each([
    [['ok', ' '], 'excludedTexts[1]'],
    ['rent', 'excludedTexts'],
  ])('refuses %j', (excludedTexts, path) => {
    expect(() => readOldExclusions({ excludedTexts })).toThrow(path)
  })
})

describe('parseJson', () => {
  it('reads JSON, and explains when a text is something else', () => {
    expect(parseJson('{"a":1}')).toEqual({ a: 1 })
    expect(() => parseJson('DATA CONTABILE;')).toThrow(FileError)
  })
})
