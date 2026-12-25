import { describe, expect, it } from 'vitest'
import { readConfig, writeConfig } from '../../src/core/config-file.ts'
import { FileError } from '../../src/core/file-error.ts'
import { parseJson } from '../../src/core/json.ts'
import { EMPTY_SETTINGS } from '../../src/core/settings.ts'
import { nameRule, SETTINGS } from '../support/session.ts'

const RULES = [nameRule('Bar Turin', 'turin', { category: 'Bar', owner: 'both' }), nameRule('Gym', 'gym', { owner: 'B' }), nameRule('Rent', 'rent', { exclude: true })]
const OLD_SETTINGS = { people: { F: ['Alice Black'], M: ['Billie White'] }, excludedTexts: ['house rent'], incomeCategories: SETTINGS.incomeCategories }
const OLD_RULES = { version: 2, names: [{ ...RULES[1], owner: 'M' }] }

describe('readConfig', () => {
  it('gives back what was written, whatever the settings in use', () => {
    const text = writeConfig({ settings: SETTINGS, rules: RULES })
    expect(readConfig(parseJson(text), EMPTY_SETTINGS)).toEqual({ settings: SETTINGS, rules: RULES, exclusions: [], conflicts: [], isOld: false })
    expect(readConfig(parseJson(writeConfig({ settings: EMPTY_SETTINGS, rules: [] })), SETTINGS)).toMatchObject({ settings: EMPTY_SETTINGS, rules: [] })
  })

  it('writes the letters of the sheet, that the user can read', () => {
    const text = writeConfig({ settings: SETTINGS, rules: RULES })
    expect(parseJson(text)).toMatchObject({ version: 3, people: [{ letter: 'F' }, { letter: 'M' }], both: '2', rules: [{ owner: '2' }, { owner: 'M' }, { owner: null }] })
  })

  it('keeps the owners with their person when the file has the people in the other order', () => {
    const { A, B } = SETTINGS.people
    const swapped = parseJson(writeConfig({ settings: { ...SETTINGS, people: { A: B, B: A } }, rules: [nameRule('Gym', 'gym', { owner: 'A' })] }))
    expect(readConfig(swapped, SETTINGS)).toMatchObject({ settings: SETTINGS, rules: [{ name: 'Gym', owner: 'B' }] })
  })

  it('reads the two files of before, one after the other', () => {
    const first = readConfig(OLD_SETTINGS, EMPTY_SETTINGS)
    expect(first).toMatchObject({ rules: [], exclusions: [{ name: 'Excluded, house rent' }], isOld: true })
    expect(first.settings?.people.B).toEqual({ letter: 'M', name: '', accountNames: ['Billie White'] })
    expect(readConfig(OLD_RULES, first.settings ?? EMPTY_SETTINGS)).toEqual({ settings: null, rules: [RULES[1]], exclusions: [], conflicts: [], isOld: true })
  })

  it('refuses old rules when it does not know their letters, and says which ones it knows', () => {
    expect(() => readConfig(OLD_RULES, EMPTY_SETTINGS)).toThrow('names[0].owner is “M”, but the people of the settings are “A”, “B”, “2”')
  })

  it.each([
    [{ version: 3 }, 'people should be a list'],
    [{ version: 9, people: [] }, 'people'],
    [{ version: 9 }, 'version should be 3'],
  ])('refuses %j', (value, message) => {
    expect(() => readConfig(value, EMPTY_SETTINGS)).toThrow(FileError)
    expect(() => readConfig(value, EMPTY_SETTINGS)).toThrow(message)
  })
})
