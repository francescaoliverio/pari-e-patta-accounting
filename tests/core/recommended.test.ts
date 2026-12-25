import { describe, expect, it } from 'vitest'
import { listSavedRules } from '../../src/core/names.ts'
import { listSessionRows } from '../../src/core/session-rows.ts'
import type { SessionHistory } from '../../src/core/session.ts'
import { ingFile, satispayFile } from '../support/files.ts'
import { load, nameRule, run, SETTINGS, shops, showAnswers, startWith } from '../support/session.ts'

const TOP_UP = { type: 'Addebito Diretto', name: 'SATISPAY EUROPE S.A.', description: "Creditor id. X Satispay Europe S.A. Id Mandato 1 Ricarica dell'app Satispay" }

/** Shows the name of each movement, and why it is excluded. */
const show = ({ session }: SessionHistory) => listSessionRows(session).map(({ answers, reason }) => [answers.name, reason])

describe('addRecommended', () => {
  it.each([
    ['Dalla Banca', 'Satispay top-up'],
    ['Verso la Banca', 'Satispay to bank'],
    ['Deposito Risparmi', 'Satispay savings'],
    ['Prelievo Risparmi', 'Satispay savings'],
    ['Deposito Investimento', 'Satispay investments'],
    ['Prelievo Investimento', 'Satispay investments'],
    ['Cashback', 'Satispay cashback'],
    ['Punti', 'Satispay cashback'],
  ])('excludes the Satispay type %s, also with the name of a known shop', (type, name) => {
    const before = startWith([satispayFile([{ type }])], [nameRule('Bar', 'bar turin', { category: 'Bar', owner: 'both' })])
    // Before, it waits for the user: it never becomes an expense by itself
    expect(listSessionRows(before.session)[0]).toMatchObject({ state: 'review', reason: null })
    expect(show(run(before, { type: 'addRecommended' }))).toEqual([[name, 'by-default']])
  })

  it('excludes the transfers of Satispay in the bank file, and cashback', () => {
    const files = [ingFile([TOP_UP, { type: 'Accredito Bonifico', name: 'Satispay', amount: 500 }]), satispayFile([{ type: 'Rimborso', name: 'Super CASHBACK' }])]
    expect(show(run(startWith(files), { type: 'addRecommended' }))).toEqual([
      ['Satispay top-up', 'by-default'],
      ['Satispay', 'by-default'],
      ['Satispay cashback', 'by-default'],
    ])
  })

  it('leaves ordinary movements in', () => {
    const types = ['a un Negozio', 'a una Persona', 'da una Persona', 'Rimborso', 'PagoPA', 'Carta Regalo', 'Regalo Ricevuto']
    const history = run(startWith([satispayFile(types.map((type) => ({ type }))), ingFile([{}, { type: 'Giroconto' }])]), { type: 'addRecommended' })
    expect(show(history).filter(([, reason]) => reason !== null)).toEqual([])
  })

  it('makes the names shorter, and keeps together the payments of PayPal', () => {
    const start = run(
      startWith([ingFile(shops('SumUp  *BAR SUNNY S.R.L.', 'PAYPAL *SHOP 12', 'SumUp *PayPal'))]),
      load({ settings: { ...SETTINGS, nameCleaning: { keepAfter: [], remove: ['snc', 'spa'] } } }),
    )
    expect(showAnswers(start)[0]).toBe('SumUp  *BAR SUNNY S.R.L., -, -')
    const history = run(start, { type: 'addRecommended' })
    expect(showAnswers(history)).toEqual(['Bar Sunny, -, -', 'PayPal, -, -', 'PayPal, -, -'])
    const { nameCleaning } = history.session.settings
    expect(nameCleaning.remove.slice(0, 3)).toEqual(['snc', 'spa', 'Srls'])
    expect(nameCleaning.remove).not.toContain('Snc')
  })

  it('keeps what the user decided about a text or a name, and adds nothing twice', () => {
    const mine = nameRule('Piggy bank', 'x', { recognizedBy: [{ match: 'exact', in: 'type', text: 'deposito risparmi' }] })
    const investments = nameRule('Satispay investments', 'books', { category: 'Extra', owner: 'both' })
    const history = run(startWith([satispayFile([{ type: 'Deposito Risparmi' }])], [mine, investments]), { type: 'addRecommended' })
    expect(show(history)).toEqual([['Piggy bank', null]])
    const saved = listSavedRules(history.session.names)
    expect(saved.find(({ name }) => name === 'Satispay savings')?.recognizedBy).toEqual([{ match: 'exact', in: 'type', text: 'prelievo risparmi' }])
    expect(saved.find(({ name }) => name === 'Satispay investments')).toMatchObject({ category: 'Extra', owner: 'both', exclude: false })
    expect(run(history, { type: 'addRecommended' })).toBe(history)
    expect(run(history, { type: 'undo' }).session.names).toHaveLength(2)
  })
})
