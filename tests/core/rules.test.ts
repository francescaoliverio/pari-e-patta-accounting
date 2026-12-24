import { describe, expect, it } from 'vitest'
import { FileError } from '../../src/core/file-error.ts'
import { groupByName } from '../../src/core/groups.ts'
import { listRows } from '../../src/core/movement.ts'
import { findRule, readRules, type Rule } from '../../src/core/rules.ts'
import { ingFile, satispayFile } from '../support/files.ts'

const BAR: Rule = { match: 'exact', text: 'bar turin', name: 'Bar Turin', category: 'Bar', owner: '2' }
const SHOP: Rule = { match: 'contains', text: 'online', name: 'Shop Online', category: null, owner: null }

describe('readRules', () => {
  it('reads the current format, and prepares the texts to be compared', () => {
    expect(readRules({ rules: [{ ...BAR, text: ' BAR  Turin ' }, SHOP] })).toEqual({ rules: [BAR, SHOP], collisions: [] })
  })

  it('takes an empty answer as a question to ask every time', () => {
    expect(readRules({ rules: [{ ...BAR, category: '', owner: '' }] }).rules).toEqual([{ ...BAR, category: null, owner: null }])
  })

  it('lists every wrong rule, with its position', () => {
    const wrong = [BAR, { ...BAR, owner: '2, split' }, { ...BAR, match: 'regex' }, { ...BAR, text: ' ' }, 'x', { match: 'exact', text: 'a', name: null, category: null }]
    expect(() => readRules({ rules: wrong })).toThrow(
      new FileError(
        [
          'rules[1].owner should be one of "F", "M", "2"',
          'rules[2].match should be one of "exact", "contains"',
          'rules[3].text should be a text that is not empty',
          'rules[4] should be an object',
          'rules[5].owner is missing: write null to be asked every time',
        ].join('\n'),
      ),
    )
  })

  it('converts the rules of the old program, without its comments', () => {
    const old = { _note: 'anything', 'bar turin': { nome_contabile: 'Bar Turin', causale: 'Bar', di: '2' }, 'shop - transazione c-less': { nome_contabile: null, causale: null, di: null } }
    expect(readRules(old)).toEqual({ rules: [BAR, { match: 'exact', text: 'shop', name: null, category: null, owner: null }], collisions: [] })
  })

  it('reports the old entries that become the same name, and asks where they disagree', () => {
    const old = {
      'bar turin': { nome_contabile: 'Bar Turin', causale: 'Bar', di: '2' },
      'bar turin - transazione c-less': { nome_contabile: 'Bar Turin', causale: 'Dinners', di: 'F' },
    }
    expect(readRules(old)).toEqual({ rules: [{ ...BAR, category: null, owner: null }], collisions: ['bar turin'] })
  })

  it('names the wrong old entries', () => {
    const old = {
      good: { nome_contabile: null, causale: null, di: null },
      first: { nome_contabile: 'A', causale: 'B', di: 'both' },
      second: 5,
      ' - transazione c-less': { nome_contabile: null, causale: null, di: null },
    }
    expect(() => readRules(old)).toThrow(/^"first"\.di .*\n"second" should be an object\n" - transazione c-less" has no name to look for$/)
  })

  it.each([
    [null, 'should be an object'],
    [[], 'should be an object'],
    [{}, 'empty'],
    [{ rules: { a: 1 } }, 'rules should be a list'],
    [{ rules: [BAR], 'bar turin': {} }, 'there is "bar turin"'],
    [{ people: { F: [] } }, '"people"'],
  ])('refuses %j and explains why', (value, message) => {
    expect(() => readRules(value)).toThrow(FileError)
    expect(() => readRules(value)).toThrow(message)
  })

  it('compares old names like all the others, and asks for the name when two entries disagree on it', () => {
    const answers = { causale: 'Bar', di: '2' }
    const old = { 'BAR  Turin': { nome_contabile: 'Bar Turin', ...answers }, 'bar turin': { nome_contabile: 'Bar', ...answers }, bar_turin: { nome_contabile: 'Bar', ...answers } }
    expect(readRules(old).rules.map(({ text, name }) => [text, name])).toEqual([
      ['bar turin', null],
      ['bar_turin', 'Bar'],
    ])
  })
})

describe('findRule', () => {
  it('compares the whole name or a part of it, whatever the case', () => {
    expect(findRule('BAR  TURIN', [SHOP, BAR])).toBe(BAR)
    expect(findRule('Bar Turin 2', [SHOP, BAR])).toBeNull()
    expect(findRule('My ONLINE shop', [BAR, SHOP])).toBe(SHOP)
    expect(findRule('', [BAR, SHOP])).toBeNull()
  })

  it('stops at the first rule that matches', () => {
    const general: Rule = { ...SHOP, text: 'bar' }
    expect(findRule('Bar Turin', [general, BAR])).toBe(general)
    expect(findRule('Bar Turin', [BAR, general])).toBe(BAR)
  })
})

describe('groupByName', () => {
  it('groups the same name of any file, in alphabetical order, and keeps rows without a name apart at the end', () => {
    const files = [ingFile([{ name: 'Market' }, { name: '' }, { name: 'BAR TURIN' }, { name: '' }, { name: 'market' }, { name: 'Market' }]), satispayFile([{ name: 'Bar  Turin' }])]
    const groups = groupByName(listRows(files)).map(({ name, rows }) => [name, rows.map(({ id }) => id)])
    expect(groups).toEqual([
      ['BAR TURIN', ['1:4', '2:2']],
      ['Market', ['1:2', '1:6', '1:7']],
      ['', ['1:3']],
      ['', ['1:5']],
    ])
  })
})
