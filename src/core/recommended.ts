import { joinRecognitions, toRule, type NameEntry, type NameRule, type Recognition } from './names.ts'
import { changeSettings, loadRules } from './session-names.ts'
import type { Session } from './session.ts'
import type { NameCleaning } from './suggested-name.ts'
import { isSameText } from './text.ts'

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

/** Rules that are useful to everyone. They are only a start: the user adds them with a button, and then they are like all the others. */
const RECOMMENDED_RULES: readonly NameRule[] = [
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

/**
 * Adds the recommended rules, already saved, and what to take off the names. What the user has already decided about a text or a name stays as it is.
 * @param session - Current session.
 */
export function addRecommended(session: Session): Session {
  const known = session.names.flatMap(({ recognizedBy }) => recognizedBy)
  const added = RECOMMENDED_RULES.flatMap((rule) => {
    const missing = joinRecognitions(known, rule.recognizedBy).slice(joinRecognitions(known).length)
    if (missing.length === 0) return []
    const entry = session.names.find(({ name }) => isSameText(name, rule.name))
    return [entry ? withTexts(entry, missing) : { ...rule, recognizedBy: missing }]
  })
  const { settings } = session
  const nameCleaning = { keepAfter: addTexts(settings.nameCleaning.keepAfter, RECOMMENDED_CLEANING.keepAfter), remove: addTexts(settings.nameCleaning.remove, RECOMMENDED_CLEANING.remove) }
  const cleaned = changeSettings(session, { ...settings, nameCleaning })
  return added.length > 0 ? loadRules(cleaned, added) : cleaned
}

/**
 * Adds to a list the texts that it does not have.
 * @param texts - Texts of the user.
 * @param others - Texts to add.
 */
function addTexts(texts: readonly string[], others: readonly string[]): string[] {
  return [...texts, ...others.filter((other) => !texts.some((text) => isSameText(text, other)))]
}

/**
 * Adds some texts to a name in use, that keeps its default.
 * @param entry - Name in use.
 * @param texts - Texts that no name has.
 */
function withTexts(entry: NameEntry, texts: readonly Recognition[]): NameRule {
  return { ...toRule(entry), recognizedBy: joinRecognitions(entry.recognizedBy, texts) }
}
