import { describe, expect, it } from 'vitest'
import { FileError } from '../../src/core/file-error.ts'
import { groupByName } from '../../src/core/groups.ts'
import { listRows } from '../../src/core/movement.ts'
import { findRule, readRules, type Rule } from '../../src/core/rules.ts'
import { ingFile, satispayFile } from '../support/files.ts'

const BAR: Rule = { match: 'exact', text: 'bar sport', name: 'Bar Sport', category: 'Bar', owner: '2' }
const SHOP: Rule = { match: 'contains', text: 'online', name: 'Shop Online', category: null, owner: null }

describe('readRules', () => {
  it('reads the current format, and prepares the texts to be compared', () => {
    expect(readRules({ rules: [{ ...BAR, text: ' BAR  Sport ' }, SHOP] })).toEqual({ rules: [BAR, SHOP], collisions: [] })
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
    const old = { _note: 'anything', 'bar sport': { nome_contabile: 'Bar Sport', causale: 'Bar', di: '2' }, 'shop - transazione c-less': { nome_contabile: null, causale: null, di: null } }
    expect(readRules(old)).toEqual({ rules: [BAR, { match: 'exact', text: 'shop', name: null, category: null, owner: null }], collisions: [] })
  })

  it('reports the old entries that become the same name, and asks where they disagree', () => {
    const old = {
      'bar sport': { nome_contabile: 'Bar Sport', causale: 'Bar', di: '2' },
      'bar sport - transazione c-less': { nome_contabile: 'Bar Sport', causale: 'Cene', di: 'F' },
    }
    expect(readRules(old)).toEqual({ rules: [{ ...BAR, category: null, owner: null }], collisions: ['bar sport'] })
  })

  it('names the wrong old entries', () => {
    const old = { good: { nome_contabile: null, causale: null, di: null }, first: { nome_contabile: 'A', causale: 'B', di: 'both' }, second: 5, ' - transazione c-less': {} }
    expect(() => readRules(old)).toThrow(/^"first"\.di .*\n"second" should be an object\n" - transazione c-less"/)
  })

  it.each([null, [], 'x', { people: { F: [] } }])('refuses %j', (value) => {
    expect(() => readRules(value)).toThrow(FileError)
  })
})

describe('findRule', () => {
  it('compares the whole name or a part of it, whatever the case', () => {
    expect(findRule('BAR SPORT', [SHOP, BAR])).toBe(BAR)
    expect(findRule('Bar Sport 2', [SHOP, BAR])).toBeNull()
    expect(findRule('My ONLINE shop', [BAR, SHOP])).toBe(SHOP)
    expect(findRule('', [BAR, SHOP])).toBeNull()
  })

  it('stops at the first rule that matches', () => {
    const general: Rule = { ...SHOP, text: 'bar' }
    expect(findRule('Bar Sport', [general, BAR])).toBe(general)
    expect(findRule('Bar Sport', [BAR, general])).toBe(BAR)
  })
})

describe('groupByName', () => {
  it('groups the same name of any file, in alphabetical order, and keeps rows without a name apart at the end', () => {
    const files = [ingFile([{ name: 'Mercato' }, { name: '' }, { name: 'BAR SPORT' }, { name: '' }, { name: 'mercato' }, { name: 'Mercato' }]), satispayFile([{ name: 'Bar  Sport' }])]
    const groups = groupByName(listRows(files)).map(({ name, rows }) => [name, rows.map(({ id }) => id)])
    expect(groups).toEqual([
      ['BAR SPORT', ['1:4', '2:2']],
      ['Mercato', ['1:2', '1:6', '1:7']],
      ['', ['1:3']],
      ['', ['1:5']],
    ])
  })
})
