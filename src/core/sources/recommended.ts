import type { NameRule, Recognition } from '../names.ts'
import type { NameCleaning } from '../suggested-name.ts'

/**
 * Makes a rule that keeps its movements out of the sheet.
 * @param name - Name of the rule.
 * @param recognizedBy - Texts of the movements, already normalized.
 */
function exclude(name: string, ...recognizedBy: Recognition[]): NameRule {
  return { name, category: null, owner: null, exclude: true, recognizedBy }
}

/**
 * Makes a text that is a whole type of Satispay.
 * @param text - Type, already normalized.
 */
function type(text: string): Recognition {
  return { match: 'exact', in: 'type', text }
}

/** Rules that are useful to everyone with these sources. They are only a start: the user adds them with a button, and then they are like all the others. */
export const RECOMMENDED_RULES: readonly NameRule[] = [
  exclude('Satispay top-up', type('dalla banca'), { match: 'contains', in: 'anywhere', text: "ricarica dell'app satispay" }),
  exclude('Satispay to bank', type('verso la banca')),
  exclude('Satispay savings', type('deposito risparmi'), type('prelievo risparmi')),
  exclude('Satispay investments', type('deposito investimento'), type('prelievo investimento')),
  exclude('Satispay cashback', type('cashback'), type('punti'), { match: 'contains', text: 'cashback' }),
  exclude('Satispay', { match: 'contains', text: 'satispay' }),
  // Who was paid through PayPal is not always there, so all its movements stay together
  { name: 'PayPal', category: null, owner: null, exclude: false, recognizedBy: [{ match: 'contains', text: 'paypal' }] },
]

/** The most common card reader and kinds of company. */
export const RECOMMENDED_CLEANING: NameCleaning = {
  keepAfter: ['SumUp *'],
  remove: ['Srls', 'Srl', 'Snc', 'Sas', 'GmbH', 'Ltd', 'Llc', 'Inc', '& C.'],
}

/** What the recommended rules do, to say it before and after they are added. */
export const RECOMMENDED_SUMMARY = 'top-ups, savings and cashback of Satispay are excluded, and names are without SumUp or the kind of company'
