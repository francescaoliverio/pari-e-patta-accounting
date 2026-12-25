import { describe, expect, it } from 'vitest'
import { FileError } from '../../src/core/file-error.ts'
import { parseJson } from '../../src/core/json.ts'
import { readNames, writeNames } from '../../src/core/names-file.ts'
import type { NameRule } from '../../src/core/names.ts'

const BAR: NameRule = { name: 'Bar Turin', category: 'Bar', owner: '2', exclude: false, recognizedBy: [{ match: 'exact', text: 'bar turin' }] }
const RENT: NameRule = { name: 'Rent', category: null, owner: null, exclude: true, recognizedBy: [{ match: 'contains', text: 'rent' }] }

/** Makes an entry of the old program. */
const old = (name: string | null, category: string | null, owner: string | null) => ({ nome_contabile: name, causale: category, di: owner })

describe('readNames, current format', () => {
  it('gives back what was written', () => {
    expect(readNames(parseJson(writeNames([BAR, RENT])))).toEqual({ rules: [BAR, RENT], conflicts: [] })
    expect(readNames(parseJson(writeNames([])))).toEqual({ rules: [], conflicts: [] })
  })

  it('prepares the texts to be compared, once each', () => {
    const recognizedBy = [
      { match: 'exact', text: ' BAR  Turin ' },
      { match: 'exact', text: 'bar turin' },
    ]
    expect(readNames({ version: 2, names: [{ ...BAR, recognizedBy }] }).rules).toEqual([BAR])
  })

  it('makes one name of two entries with the same name, and asks where they disagree', () => {
    const other = { ...BAR, name: 'BAR turin', owner: 'F' as const, recognizedBy: [{ match: 'contains' as const, text: 'turin' }] }
    expect(readNames({ version: 2, names: [BAR, other] })).toEqual({ rules: [{ ...BAR, owner: null, recognizedBy: [...BAR.recognizedBy, ...other.recognizedBy] }], conflicts: ['Bar Turin'] })
  })

  it('does not exclude the movements of a name when its entries disagree about it, and says so', () => {
    const [first, second] = [
      { ...BAR, exclude: true },
      { ...BAR, recognizedBy: [] },
    ]
    for (const names of [
      [first, second],
      [second, first],
    ])
      expect(readNames({ version: 2, names })).toEqual({ rules: [BAR], conflicts: ['Bar Turin'] })
  })

  it('reads where to look for a text, and does not write what is already meant', () => {
    const texts = [
      { match: 'exact', in: 'name', text: 'Bar Turin' },
      { match: 'exact', in: 'type', text: 'Dalla  Banca' },
      { match: 'contains', in: 'anywhere', text: 'rent' },
    ]
    const { rules } = readNames({ version: 2, names: [{ ...BAR, recognizedBy: texts }] })
    expect(rules[0]?.recognizedBy).toStrictEqual([
      { match: 'exact', text: 'bar turin' },
      { match: 'exact', in: 'type', text: 'dalla banca' },
      { match: 'contains', in: 'anywhere', text: 'rent' },
    ])
    expect(readNames(JSON.parse(writeNames(rules))).rules).toStrictEqual(rules)
    expect(() => readNames({ version: 2, names: [{ ...BAR, recognizedBy: [{ match: 'exact', in: 'note', text: 'a' }] }] })).toThrow(
      'names[0].recognizedBy[0].in should be one of "name", "type", "anywhere"',
    )
  })

  it('refuses the same text for two names, because it could not choose', () => {
    expect(() => readNames({ version: 2, names: [BAR, { ...RENT, recognizedBy: BAR.recognizedBy }] })).toThrow('two names: exact “bar turin”')
  })

  it('lists every wrong entry, with its position', () => {
    const wrong = [BAR, { ...BAR, owner: 'both' }, { ...BAR, name: ' ' }, { ...BAR, exclude: 'yes' }, { ...BAR, recognizedBy: [{ match: 'regex', text: 'a' }] }, { ...BAR, category: undefined }, 5]
    expect(() => readNames({ version: 2, names: wrong })).toThrow(
      new FileError(
        [
          'names[1].owner should be one of "F", "M", "2"',
          'names[2].name should be a text that is not empty',
          'names[3].exclude should be true or false',
          'names[4].recognizedBy[0].match should be one of "exact", "contains"',
          'names[5].category is missing: write null to be asked every time',
          'names[6] should be an object',
        ].join('\n'),
      ),
    )
  })

  it.each([
    [null, 'should be an object'],
    [[], 'should be an object'],
    [{}, 'empty'],
    [{ _note: 'x' }, 'empty'],
    [{ version: 2 }, 'names should be a list'],
    [{ version: 3, names: [] }, 'version should be 2'],
    [{ names: [] }, 'version should be 2'],
    [{ rules: [] }, '"rules" should be an object'],
  ])('refuses %j and explains why', (value, message) => {
    expect(() => readNames(value)).toThrow(FileError)
    expect(() => readNames(value)).toThrow(message)
  })
})

describe('readNames, format of the old program', () => {
  it('makes one name of the entries with the same nome_contabile, without the comments', () => {
    const content = { _note: 'anything', 'BAR  Turin': old('Bar Turin', 'Bar', '2'), 'bar turin srl - transazione c-less': old('Bar Turin', 'Bar', '2') }
    expect(readNames(content)).toEqual({ rules: [{ ...BAR, recognizedBy: [...BAR.recognizedBy, { match: 'exact', text: 'bar turin srl' }] }], conflicts: [] })
  })

  it('asks where the entries of a name disagree, and says which name it is', () => {
    const content = { 'bar turin': old('Bar Turin', 'Bar', '2'), 'bar turin srl': old('bar turin', 'Dinners', '2') }
    expect(readNames(content)).toMatchObject({ rules: [{ name: 'Bar Turin', category: null, owner: '2' }], conflicts: ['Bar Turin'] })
  })

  it('gives to nobody a text that had two names, and says which text it is', () => {
    const content = { shop: old('One', 'Bar', '2'), 'shop - transazione c-less': old('Two', 'Bar', '2') }
    const { rules, conflicts } = readNames(content)
    expect(conflicts).toEqual(['shop'])
    expect(rules.map(({ name, recognizedBy }) => [name, recognizedBy])).toEqual([
      ['One', []],
      ['Two', []],
    ])
  })

  it('uses the text as the name when there is none, and skips the entries without answers', () => {
    const content = { shop: old(null, 'Bar', ''), 'shop - transazione c-less': old('', 'Bar', null), other: old(null, null, null) }
    expect(readNames(content)).toEqual({ rules: [{ ...BAR, name: 'shop', owner: null, recognizedBy: [{ match: 'exact', text: 'shop' }] }], conflicts: [] })
  })

  it('names the wrong entries', () => {
    const content = { good: old(null, null, null), first: old('A', 'B', 'both'), second: 5, ' - transazione c-less': old(null, null, null), third: { causale: null, di: null } }
    expect(() => readNames(content)).toThrow(/^"first"\.di .*\n"second" should be an object\n" - transazione c-less" has no text to look for\n"third"\.nome_contabile is missing/)
  })
})
