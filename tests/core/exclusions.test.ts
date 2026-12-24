import { describe, expect, it } from 'vitest'
import { findExclusion } from '../../src/core/exclusions.ts'
import type { Movement } from '../../src/core/movement.ts'
import { firstRow, ingFile, satispayFile } from '../support/files.ts'

const OPTIONS = { names: ['Ada Neri', 'Bianca Rossi'], texts: ['affitto  casa'] }

/** Finds the reason for an ING movement. */
const ing = (movement: Partial<Movement>, options = OPTIONS) => findExclusion(firstRow(ingFile([movement])), options)

/** Finds the reason for a Satispay movement. */
const satispay = (movement: Partial<Movement>, options = OPTIONS) => findExclusion(firstRow(satispayFile([movement])), options)

const TOP_UP = { type: 'Addebito Diretto', name: 'Satispay Europe S.A.', description: "Creditor id. X Satispay Europe S.A. Id Mandato 1 Ricarica dell'app Satispay" }

describe('findExclusion', () => {
  it('leaves ordinary payments in', () => {
    expect(ing({})).toBeNull()
    expect(satispay({})).toBeNull()
  })

  it.each(['In corso', 'Annullato'])('excludes the status %s before any other reason', (status) => {
    expect(satispay({ status })).toBe('not-approved')
    expect(satispay({ status, type: 'Dalla Banca' })).toBe('not-approved')
    expect(satispay({ status, type: 'Tipo Nuovo' })).toBe('not-approved')
  })

  it.each(['Dalla Banca', 'Verso la Banca', 'Deposito Risparmi', 'Prelievo Risparmi', 'Deposito Investimento', 'Prelievo Investimento', 'Cashback', 'Punti'])(
    'excludes the Satispay type %s',
    (type) => {
      expect(satispay({ type })).toBe('internal')
    },
  )

  it.each(['a un Negozio', 'a una Persona', 'da una Persona', 'Rimborso', 'PagoPA', 'Carta Regalo', 'Regalo Ricevuto'])('leaves the Satispay type %s in', (type) => {
    expect(satispay({ type })).toBeNull()
  })

  it('excludes a refund only when it is cashback', () => {
    expect(satispay({ type: 'Rimborso', name: 'Super CASHBACK' })).toBe('internal')
    expect(satispay({ type: 'a un Negozio', name: 'Cashback Bar' })).toBeNull()
  })

  it('excludes the top-up of Satispay from the bank, but not other debits of Satispay', () => {
    expect(ing(TOP_UP)).toBe('internal')
    expect(ing({ ...TOP_UP, description: 'Creditor id. X Satispay Europe S.A. Id Mandato 1 Altro' })).toBeNull()
    expect(ing({ ...TOP_UP, name: 'Luce Chiara SPA' })).toBeNull()
    expect(ing({ ...TOP_UP, type: 'Pagamento Carta' })).toBeNull()
    expect(ing({ ...TOP_UP, name: 'SATISPAY EUROPE S.A.', description: TOP_UP.description.toUpperCase() })).toBe('internal')
  })

  it('excludes the transfer from Satispay to the bank', () => {
    expect(ing({ type: 'Accredito Bonifico', name: 'SATISPAY EUROPE S.A.', amount: 500 })).toBe('internal')
    expect(ing({ type: 'Accredito Bonifico', name: 'Satispay', amount: 500 })).toBe('internal')
    expect(ing({ type: 'Accredito Bonifico', name: 'Satispayer Rossi', amount: 500 })).toBeNull()
  })

  it.each(['Ada Neri', 'NERI ADA', 'rossi  bianca'])('excludes transfers with %s', (name) => {
    expect(ing({ type: 'Bonifico In Uscita', name })).toBe('between-us')
    expect(ing({ type: 'Accredito Bonifico', name })).toBe('between-us')
    expect(ing({ type: 'Accredito Bonifico Estero', name })).toBe('between-us')
    expect(satispay({ type: 'a una Persona', name })).toBe('between-us')
    expect(satispay({ type: 'da una Persona', name })).toBe('between-us')
  })

  it.each([
    ['Bonifico In Uscita', 'Ada Neri Rossi'],
    ['Bonifico In Uscita', 'Ada'],
    ['Bonifico In Uscita', ''],
    ['Pagamento Carta', 'Ada Neri'],
    ['Accredito Stipendio/Pensione', 'Ada Neri'],
  ])('leaves %s with the name "%s" in', (type, name) => {
    expect(ing({ type, name })).toBeNull()
  })

  it('excludes the chosen texts in name, note and description', () => {
    expect(ing({ description: 'Bonifico AFFITTO CASA febbraio' })).toBe('excluded-text')
    expect(satispay({ note: 'per affitto casa' })).toBe('excluded-text')
    expect(satispay({ name: 'Affitto Casa Srl' })).toBe('excluded-text')
    expect(satispay({ note: 'affitto' })).toBeNull()
    expect(ing({ type: 'Giroconto', description: 'affitto casa' })).toBe('excluded-text')
    expect(ing({ type: 'Accredito Stipendio/Pensione', description: 'affitto casa' })).toBe('excluded-text')
    expect(satispay({ note: 'Caffe\u0300' }, { names: [], texts: ['CAFFÈ'] })).toBe('excluded-text')
  })

  it('ignores empty names and texts, which would match everything', () => {
    expect(ing({ type: 'Bonifico In Uscita', name: '' }, { names: [' '], texts: ['', ' '] })).toBeNull()
  })

  it('leaves unknown types and statuses in, whatever the texts say', () => {
    expect(ing({ type: 'Causale Mai Vista', description: 'affitto casa' })).toBeNull()
    expect(satispay({ status: 'Stato Nuovo', type: 'Dalla Banca' })).toBeNull()
    expect(satispay({ status: '', type: 'Dalla Banca' })).toBeNull()
  })
})
