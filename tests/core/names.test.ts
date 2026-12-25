import { describe, expect, it } from 'vitest'
import { areSameRules, findDifferences, createNameFinder, findSavedState, isRecognized, type FileTexts, type NameEntry, type NameRule, type Recognition } from '../../src/core/names.ts'
import { createNameCleaner } from '../../src/core/suggested-name.ts'

const RULE: NameRule = {
  name: 'Bar Turin',
  category: 'Bar',
  owner: 'both',
  exclude: false,
  recognizedBy: [
    { match: 'exact', text: 'bar turin' },
    { match: 'contains', text: 'turin' },
  ],
}

/** Makes a name with only its texts. */
const entry = (name: string, ...recognizedBy: Recognition[]): NameEntry => ({ name, category: null, owner: null, exclude: false, recognizedBy, saved: [] })

/** Makes the texts of an ordinary payment. */
const named = (name: string, texts: Partial<FileTexts> = {}): FileTexts => ({ name, type: 'a un negozio', note: '', description: '', ...texts })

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
    expect(isRecognized(named(content), { match: 'contains', text })).toBe(expected)
  })

  it('compares the whole text when it is exact', () => {
    expect(isRecognized(named('bar turin'), { match: 'exact', text: 'bar turin' })).toBe(true)
    expect(isRecognized(named('bar turin 2'), { match: 'exact', text: 'bar turin' })).toBe(false)
  })

  it('looks only in the name, unless the text says another place', () => {
    const movement = named('claude smith', { type: 'dalla banca', note: 'house rent', description: 'bonifico a iban x0001234' })
    for (const text of ['dalla banca', 'rent', 'bonifico']) expect(isRecognized(movement, { match: 'contains', text })).toBe(false)
    expect(isRecognized(movement, { match: 'exact', in: 'type', text: 'dalla banca' })).toBe(true)
    expect(isRecognized(movement, { match: 'contains', in: 'type', text: 'banca' })).toBe(true)
    expect(isRecognized(movement, { match: 'exact', in: 'type', text: 'banca' })).toBe(false)
    for (const text of ['claude', 'dalla banca', 'rent', 'bonifico']) expect(isRecognized(movement, { match: 'contains', in: 'anywhere', text })).toBe(true)
    expect(isRecognized(movement, { match: 'exact', in: 'anywhere', text: 'house rent' })).toBe(true)
  })

  it('finds a piece of a code in all the texts, but nothing for an empty text', () => {
    const movement = named('claude smith', { description: 'bonifico a iban x0001234' })
    expect(isRecognized(movement, { match: 'contains', in: 'anywhere', text: '1234' })).toBe(true)
    expect(isRecognized(movement, { match: 'contains', in: 'anywhere', text: '' })).toBe(false)
    expect(isRecognized(movement, { match: 'exact', in: 'anywhere', text: '' })).toBe(false)
  })
})

describe('createNameFinder', () => {
  const clean = createNameCleaner({ keepAfter: ['SumUp *'], remove: [] })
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
    expect(createNameFinder(names, clean)(named(content))?.name).toBe(expected)
  })

  it('looks for the whole text of the file, then for the one without the card reader', () => {
    const sun = entry('Sun', { match: 'exact', text: 'bar sunny' })
    expect(createNameFinder([sun], clean)(named('SumUp  *BAR SUNNY'))?.name).toBe('Sun')
    expect(createNameFinder([sun, entry('Kiosk', { match: 'exact', text: 'sumup *bar sunny' })], clean)(named('SumUp  *BAR SUNNY'))?.name).toBe('Kiosk')
    expect(createNameFinder([entry('PayPal', { match: 'contains', text: 'paypal' }), entry('Films', { match: 'exact', text: 'paypal *films' })], clean)(named('PayPal *FILMS'))?.name).toBe('Films')
  })

  it('looks first in the type, then in all the texts, then in the name', () => {
    const [savings, shop, rent] = [
      entry('Savings', { match: 'contains', in: 'type', text: 'risparmi' }),
      entry('Shop', { match: 'exact', text: 'bar turin' }),
      entry('Rent', { match: 'contains', in: 'anywhere', text: 'house rent' }),
    ]
    const find = createNameFinder([...names, rent, shop, savings], clean)
    expect(find(named('Bar Turin', { type: 'Deposito Risparmi' }))?.name).toBe('Savings')
    expect(find(named('Bar Turin', { type: 'Deposito Risparmi', note: 'house rent' }))?.name).toBe('Savings')
    expect(find(named('Bar Turin', { note: 'HOUSE  rent' }))?.name).toBe('Rent')
    expect(createNameFinder([rent, shop], clean)(named('Bar Turin'))?.name).toBe('Shop')
    expect(createNameFinder([savings, entry('Deposits', { match: 'exact', in: 'type', text: 'deposito risparmi' })], clean)(named('', { type: 'Deposito Risparmi' }))?.name).toBe('Deposits')
  })

  it('does not depend on the order of the names, also with texts of the same length', () => {
    expect(createNameFinder(names, clean)(named('sun bar'))?.name).toBe('Short')
    expect(createNameFinder(names.toReversed(), clean)(named('sun bar'))?.name).toBe('Short')
    expect(createNameFinder(names.toReversed(), clean)(named('Bar Turin 2'))?.name).toBe('Long')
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
    { owner: 'A' as const },
    { exclude: true },
    { recognizedBy: [] },
    {
      recognizedBy: [
        { match: 'exact' as const, in: 'type' as const, text: 'bar turin' },
        { match: 'contains' as const, text: 'turin' },
      ],
    },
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
    expect(findDifferences([{ ...RULE, owner: 'A' }, market], [RULE, rent]).size).toBe(3)
  })
})
