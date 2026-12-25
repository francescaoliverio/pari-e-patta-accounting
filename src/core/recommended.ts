import { joinRecognitions, toRule, type NameEntry, type NameRule, type Recognition } from './names.ts'
import { changeSettings, loadRules } from './session-names.ts'
import type { Session } from './session.ts'
import { RECOMMENDED_CLEANING, RECOMMENDED_RULES } from './sources/recommended.ts'
import { isSameText } from './text.ts'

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
