import { describe, expect, it } from 'vitest'
import { RECOMMENDED_CLEANING } from '../../src/core/sources/recommended.ts'
import { createNameCleaner } from '../../src/core/suggested-name.ts'

const suggestName = createNameCleaner(RECOMMENDED_CLEANING)

describe('createNameCleaner', () => {
  it.each([
    ['SumUp  *Bar Sunny', 'Bar Sunny'],
    ['SUMUP *Bar Sunny', 'Bar Sunny'],
    ['sumup*Bar Sunny', 'Bar Sunny'],
    ['Sumup Bar Sunny', 'Sumup Bar Sunny'],
    ['SumUp  *', 'SumUp  *'],
  ])('takes the card reader off "%s"', (text, expected) => {
    expect(suggestName(text)).toBe(expected)
  })

  it.each([
    ['Bar Sunny srl', 'Bar Sunny'],
    ['Bar Sunny S.R.L.', 'Bar Sunny'],
    ['Bar Sunny S.r.l.s.', 'Bar Sunny'],
    ['Bar Sunny S R L', 'Bar Sunny'],
    ['Bar Sunny, Snc', 'Bar Sunny'],
    ['Bar Sunny di Black Alice & C. S.n.c.', 'Bar Sunny di Black Alice'],
    ['Bar Sunny - SAS', 'Bar Sunny'],
    ['Bar Sunny S.r.l. Roma', 'Bar Sunny Roma'],
    ['Bar Black & C.', 'Bar Black'],
    ['Bar Sunny GmbH', 'Bar Sunny'],
    ['SumUp  *Bar Sunny Srl', 'Bar Sunny'],
  ])('takes the kind of company off "%s"', (text, expected) => {
    expect(suggestName(text)).toBe(expected)
  })

  it.each(['Srl', 'Spa of Roses', 'Hotel & Spa', 'Sassy Rose', 'Bar Spartan', 'Market SA', 'Bar Sunny S.A.', 'Bar Sunny S.p.A.', 'Bar Sunny Soc. Coop.', 'Coop Roma', 'Black & Co'])(
    'does not take for a kind of company a part of "%s"',
    (text) => {
      expect(suggestName(text)).toBe(text)
    },
  )

  it.each([
    ['BAR SUNNY', 'Bar Sunny'],
    ['SumUp  *BAR SUNNY S.R.L.', 'Bar Sunny'],
    ['MARKET 24H VIA ROMA', 'Market 24h Via Roma'],
    ["D'ANGELO BAKERY", "D'Angelo Bakery"],
    ["ALICE'S BAR", "Alice's Bar"],
    ["CAFE' ZOË", "Cafe' Zoë"],
    ['ÉLAN S.MARIA', 'Élan S.Maria'],
    ['H&M', 'H&M'],
    ['24', '24'],
  ])('writes "%s" with only the first letters as capitals', (text, expected) => {
    expect(suggestName(text)).toBe(expected)
  })

  it.each(['Bar SUNNY', 'iBar', 'bar sunny'])('does not change "%s", that is not all in capitals', (text) => {
    expect(suggestName(text)).toBe(text)
  })

  it('leaves an empty text empty', () => {
    expect(suggestName('')).toBe('')
  })

  it.each([
    [{ keepAfter: [], remove: [] }, 'SumUp  *Bar Sunny Srl', 'SumUp  *Bar Sunny Srl'],
    [{ keepAfter: [], remove: [] }, 'BAR SUNNY SRL', 'Bar Sunny Srl'],
    [{ keepAfter: ['Shop Pay*', 'POS'], remove: [] }, 'shop  pay * Bar Sunny', 'Bar Sunny'],
    [{ keepAfter: ['Shop Pay*', 'POS'], remove: [] }, 'pos Bar Sunny', 'Bar Sunny'],
    [{ keepAfter: ['pos'], remove: [] }, 'Bar Compos Uno', 'Bar Compos Uno'],
    [{ keepAfter: [], remove: ['via Roma'] }, 'Bar Sunny, Via  Roma', 'Bar Sunny'],
    [{ keepAfter: [], remove: ['S.A.'] }, 'Bar Sunny S.A.', 'Bar Sunny'],
    [{ keepAfter: [], remove: ['S.p.A.'] }, 'Bar Sunny SpA', 'Bar Sunny SpA'],
    [{ keepAfter: ['(*)'], remove: ['.*', '[a'] }, '1(*)Bar [a Sunny', 'Bar Sunny'],
    [{ keepAfter: [], remove: ['.', '-'] }, 'Bar & Sunny - Roma', 'Bar & Sunny - Roma'],
  ])('knows only what is in %j, and takes its signs as they are', (cleaning, text, expected) => {
    expect(createNameCleaner(cleaning)(text)).toBe(expected)
  })
})
