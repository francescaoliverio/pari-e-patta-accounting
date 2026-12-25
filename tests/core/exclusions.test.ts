import { describe, expect, it } from 'vitest'
import { findExclusion } from '../../src/core/exclusions.ts'
import type { Movement } from '../../src/core/movement.ts'
import { firstRow, ingFile, satispayFile } from '../support/files.ts'

const PEOPLE = ['Alice Black', 'Billie White']

/** Finds the reason for an ING movement. */
const ing = (movement: Partial<Movement>, people = PEOPLE) => findExclusion(firstRow(ingFile([movement])), people)

/** Finds the reason for a Satispay movement. */
const satispay = (movement: Partial<Movement>, people = PEOPLE) => findExclusion(firstRow(satispayFile([movement])), people)

describe('findExclusion', () => {
  it('leaves ordinary payments in', () => {
    expect(ing({})).toBeNull()
    expect(satispay({})).toBeNull()
  })

  it.each(['In corso', 'Annullato'])('excludes the status %s before any other reason', (status) => {
    expect(satispay({ status })).toBe('not-approved')
    expect(satispay({ status, type: 'Dalla Banca' })).toBe('not-approved')
    expect(satispay({ status, type: 'New Type' })).toBe('not-approved')
  })

  it('leaves every other movement in, because only the rules know the user', () => {
    for (const type of ['a un Negozio', 'a una Persona', 'Rimborso', 'Dalla Banca', 'Deposito Risparmi', 'Cashback']) expect(satispay({ type })).toBeNull()
    expect(ing({ type: 'Addebito Diretto', name: 'Satispay Europe S.A.', description: "Ricarica dell'app Satispay" })).toBeNull()
  })

  it.each(['Alice Black', 'BLACK ALICE', 'white  billie'])('excludes transfers with %s', (name) => {
    expect(ing({ type: 'Bonifico In Uscita', name })).toBe('between-us')
    expect(ing({ type: 'Accredito Bonifico', name })).toBe('between-us')
    expect(ing({ type: 'Accredito Bonifico Estero', name })).toBe('between-us')
    expect(satispay({ type: 'a una Persona', name })).toBe('between-us')
    expect(satispay({ type: 'da una Persona', name })).toBe('between-us')
  })

  it.each([
    ['Bonifico In Uscita', 'Alice Black White'],
    ['Bonifico In Uscita', 'Alice'],
    ['Bonifico In Uscita', ''],
    ['Pagamento Carta', 'Alice Black'],
    ['Accredito Stipendio/Pensione', 'Alice Black'],
  ])('leaves %s with the name "%s" in', (type, name) => {
    expect(ing({ type, name })).toBeNull()
  })

  it('ignores empty names, which would match everything', () => {
    expect(ing({ type: 'Bonifico In Uscita', name: '' }, [' '])).toBeNull()
  })

  it('leaves unknown statuses in', () => {
    expect(satispay({ status: 'New Status', type: 'a una Persona', name: 'Alice Black' })).toBeNull()
    expect(satispay({ status: '', type: 'a una Persona', name: 'Alice Black' })).toBeNull()
  })
})
