import { describe, expect, it } from 'vitest'
import { areSameRules, findDifferences, createNameFinder, findSavedState, isRecognized, type NameEntry, type NameRule, type Recognition } from '../../src/core/names.ts'

const RULE: NameRule = {
  name: 'Bar Turin',
  category: 'Bar',
  owner: '2',
  exclude: false,
  recognizedBy: [
    { match: 'exact', text: 'bar turin' },
    { match: 'contains', text: 'turin' },
  ],
}

/** Makes a name with only its texts. */
const entry = (name: string, ...recognizedBy: Recognition[]): NameEntry => ({ name, category: null, owner: null, exclude: false, recognizedBy, saved: [] })

describe('isRecognized', () => {
  it.each([
    ['emp digital*77', 'emp', true],
    ['emporium', 'emp', true],
    ['emp digital*77', '*77', true],
    ['tempo studio srl', 'emp', false],
    ['my emporium', 'emp', true],
    ['sumup *bar sunny', 'bar sunny', true],
    ['sumup *bar sunny', '*bar', true],
    ['café élan', 'elan', false],
    ['café latte', 'é', false],
    ['market24', '24', false],
    ['anything', '', false],
  ])('looks for the start of a word: in "%s", "%s" is %s', (content, text, expected) => {
    expect(isRecognized(content, { match: 'contains', text })).toBe(expected)
  })

  it('compares the whole text when it is exact', () => {
    expect(isRecognized('bar turin', { match: 'exact', text: 'bar turin' })).toBe(true)
    expect(isRecognized('bar turin 2', { match: 'exact', text: 'bar turin' })).toBe(false)
  })
})

describe('createNameFinder', () => {
  const names = [
    entry('Short', { match: 'contains', text: 'bar' }),
    entry('Long', { match: 'contains', text: 'bar turin' }),
    entry('Whole', { match: 'exact', text: 'bar turin' }),
    entry('Sun', { match: 'contains', text: 'sun' }),
  ]

  it.each([
    ['BAR  Turin', 'Whole'],
    ['Bar Turin 2', 'Long'],
    ['Bar', 'Short'],
    ['Market', undefined],
    ['', undefined],
  ])('finds for "%s" the name %s: whole text first, then the longest part', (content, expected) => {
    expect(createNameFinder(names)(content)?.name).toBe(expected)
  })

  it('does not depend on the order of the names, also with texts of the same length', () => {
    expect(createNameFinder(names)('sun bar')?.name).toBe('Short')
    expect(createNameFinder(names.toReversed())('sun bar')?.name).toBe('Short')
    expect(createNameFinder(names.toReversed())('Bar Turin 2')?.name).toBe('Long')
  })
})

describe('findSavedState', () => {
  it('compares the values, not their order', () => {
    expect(findSavedState(null)).toBe('none')
    expect(findSavedState({ ...RULE, saved: [] })).toBe('none')
    expect(findSavedState({ ...RULE, saved: [{ ...RULE, recognizedBy: RULE.recognizedBy.toReversed() }] })).toBe('same')
    expect(findSavedState({ ...RULE, saved: [RULE, { ...RULE, name: 'Joined' }] })).toBe('changed')
  })

  it.each([
    { name: 'Bar turin' },
    { category: null },
    { owner: 'F' as const },
    { exclude: true },
    { recognizedBy: [] },
    { recognizedBy: [RULE.recognizedBy[0] ?? { match: 'exact' as const, text: '' }] },
  ])('sees a change of %o', (change) => {
    expect(findSavedState({ ...RULE, saved: [{ ...RULE, ...change }] })).toBe('changed')
    expect(areSameRules([RULE], [{ ...RULE, ...change }])).toBe(false)
  })
})

describe('findDifferences', () => {
  it('counts each name once: changed, added or removed', () => {
    const [market, rent] = [
      { ...RULE, name: 'Market' },
      { ...RULE, name: 'Rent' },
    ]
    expect(findDifferences([RULE, market], [market, RULE]).size).toBe(0)
    expect(findDifferences([{ ...RULE, owner: 'F' }, market], [RULE, rent]).size).toBe(3)
  })
})
