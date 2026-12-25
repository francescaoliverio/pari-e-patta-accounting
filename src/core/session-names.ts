import { EMPTY_EDIT } from './edits.ts'
import { areSameRules, createNameFinder, findEntry, isSameRecognition, joinRecognitions, toRule, withoutTexts, type Default, type NameEntry, type NameRule, type Recognition } from './names.ts'
import { listRows } from './movement.ts'
import type { Row } from './row.ts'
import { listSessionRows } from './session-rows.ts'
import type { Edit, Session } from './session.ts'
import { isSameSettings, type Settings } from './settings.ts'
import { createNameCleaner } from './suggested-name.ts'
import { isSameText, normalizeText } from './text.ts'

const NO_DEFAULT: Default = { category: null, owner: null, exclude: false }

/**
 * Finds the name that the user means: the one already in use, with its capitals, or the new one as it was written.
 * @param session - Current session.
 * @param rows - Movements of the session.
 * @param typed - Name written by the user.
 */
function findUsedName(session: Session, rows: readonly Row[], typed: string): string | null {
  return findEntry(session.names, typed)?.name ?? rows.find(({ answers }) => answers.name !== '' && isSameText(answers.name, typed))?.answers.name ?? null
}

/**
 * Gives the name that a group or a movement gets when the user writes a text: the one already in use, or the text without extra spaces.
 * @param session - Current session.
 * @param typed - Name written by the user.
 */
export function resolveName(session: Session, typed: string): { name: string; isUsed: boolean } {
  const used = findUsedName(session, listSessionRows(session), typed)
  return { name: used ?? tidyName(typed), isUsed: used !== null }
}

/**
 * Counts the movements that a text would take, if it were added to a name. The ones with a name of their own, or with a text that wins over this one, stay where they are.
 * @param session - Current session.
 * @param text - Text to recognize.
 */
export function countTaken(session: Session, text: Recognition): number {
  const recognition = { ...text, text: normalizeText(text.text) }
  if (recognition.text === '') return 0
  const candidate: NameEntry = { name: '', ...NO_DEFAULT, recognizedBy: [recognition], saved: [] }
  const find = createNameFinder([...session.names.map((entry) => withoutTexts(entry, [recognition])), candidate], createNameCleaner(session.settings.nameCleaning))
  return listRows(session.files).filter(({ id, movement }) => !session.edits[id]?.name && find(movement) === candidate).length
}

/**
 * Renames a whole group and what it is recognized by. If the new name is already in use the two groups join, and the default of the existing one wins.
 * @param session - Current session.
 * @param from - Name of the group.
 * @param to - Name written by the user.
 */
export function renameGroup(session: Session, from: string, to: string): Session {
  const typed = tidyName(to)
  if (typed === '' || typed === from) return session
  const rows = listSessionRows(session)
  // The same name with other capitals is still this group
  const used = isSameText(from, typed) ? null : findUsedName(session, rows, typed)
  const name = used ?? typed
  const group = rows.filter(({ answers }) => isSameText(answers.name, from))
  const { edits, learned } = renameRows(session, group, name)
  const old = getEntry(session.names, from)
  const joined = used === null ? { ...old, name } : joinEntries(getEntry(session.names, used), old)
  const entry = { ...joined, recognizedBy: joinRecognitions(joined.recognizedBy, learned) }
  return keepAnswers(session, { ...session, edits, names: replaceEntries(session.names, [from, name], entry) }, true)
}

/**
 * Joins two names. The saved rules of both stay in the file until the joined name is saved.
 * @param target - Name that stays, with its default.
 * @param old - Name that goes away.
 */
function joinEntries(target: NameEntry, old: NameEntry): NameEntry {
  return { ...target, recognizedBy: joinRecognitions(target.recognizedBy, old.recognizedBy), saved: [...target.saved, ...old.saved] }
}

/**
 * Gives the new name to the rows that have one of their own, and lists the texts that until now had no name.
 * @param session - Current session.
 * @param group - Movements to rename.
 * @param name - New name.
 */
function renameRows(session: Session, group: readonly Row[], name: string): { edits: Session['edits']; learned: Recognition[] } {
  const suggestName = createNameCleaner(session.settings.nameCleaning)
  const find = createNameFinder(session.names, suggestName)
  const edits = { ...session.edits }
  const learned: Recognition[] = []
  for (const { id, movement } of group) {
    const edit = edits[id] ?? EMPTY_EDIT
    const suggested = suggestName(movement.name)
    // Without a text in the file there is nothing to recognize next time
    if (edit.name || normalizeText(movement.name) === '') edits[id] = { ...edit, name }
    else if (!find(movement) && !isSameText(suggested, name)) learned.push({ match: 'exact', text: normalizeText(suggested) })
  }
  return { edits, learned }
}

/**
 * Names some movements. With a text, the name is also recognized by it, and takes all the other movements that have it.
 * @param session - Current session.
 * @param ids - Movements chosen by the user. Locked ones are left as they are.
 * @param typed - Name written by the user.
 * @param text - Text to recognize from now on.
 */
export function nameRows(session: Session, ids: readonly string[], typed: string, text: Recognition | null): Session {
  const { name } = resolveName(session, typed)
  if (name === '') return session
  const taught = text ? addText(session, name, text) : session
  const chosen = new Set(ids)
  const edits = { ...taught.edits }
  let hasChanged = taught !== session
  for (const row of listSessionRows(taught)) {
    // The text can miss some of the chosen movements, for example the ones found by their note
    if (!chosen.has(row.id) || row.isLocked || row.answers.name === name) continue
    edits[row.id] = { ...(edits[row.id] ?? EMPTY_EDIT), name }
    hasChanged = true
  }
  return hasChanged ? keepAnswers(session, { ...taught, edits }, true) : session
}

/**
 * Makes a name recognized by one more text. A text is of one name only, so it is taken from the others.
 * @param session - Current session.
 * @param name - Name that gets the text.
 * @param text - Text to recognize.
 */
export function addText(session: Session, name: string, text: Recognition): Session {
  const recognition = { ...text, text: normalizeText(text.text) }
  const entry = getEntry(session.names, name)
  if (tidyName(name) === '' || recognition.text === '' || entry.recognizedBy.some((other) => isSameRecognition(other, recognition))) return session
  const others = session.names.map((other) => withoutTexts(other, [recognition]))
  const names = replaceEntries(others, [name], { ...entry, recognizedBy: [...entry.recognizedBy, recognition] })
  return keepAnswers(session, { ...session, names })
}

/**
 * Stops recognizing a name by a text.
 * @param session - Current session.
 * @param name - Name that loses the text.
 * @param text - Text with its kind.
 */
export function removeText(session: Session, name: string, text: Recognition): Session {
  const entry = getEntry(session.names, name)
  if (!entry.recognizedBy.some((other) => isSameRecognition(other, text))) return session
  return keepAnswers(session, { ...session, names: replaceEntries(session.names, [name], withoutTexts(entry, [text])) })
}

/**
 * Changes the default of a name. It fills the movements without an answer of their own. When it is emptied, the movements that used it keep what they had.
 * @param session - Current session.
 * @param name - Name to change.
 * @param changes - New values.
 */
export function setDefault(session: Session, name: string, changes: Partial<Default>): Session {
  const entry = getEntry(session.names, name)
  const category = changes.category === undefined ? entry.category : changes.category?.trim() || null
  const next = { ...entry, ...changes, category }
  if (tidyName(name) === '') return session
  if (next.category === entry.category && next.owner === entry.owner && next.exclude === entry.exclude) return session
  return keepAnswers(session, { ...session, names: replaceEntries(session.names, [name], next) })
}

/**
 * Saves some names for the next times, as they are now.
 * @param session - Current session.
 * @param names - Names to save.
 */
export function saveNames(session: Session, names: readonly string[]): Session {
  const saved = names.filter((name) => tidyName(name) !== '').map((name) => toRule(getEntry(session.names, name)))
  if (saved.length === 0) return session
  const cleaned = session.names.map((entry) => ({ ...entry, saved: withoutRules(entry.saved, saved) }))
  return { ...session, names: saved.reduce<NameEntry[]>((entries, rule) => replaceEntries(entries, [rule.name], { ...rule, saved: [rule] }), cleaned) }
}

/**
 * Forgets what is saved about a name. The name stays in use in this session.
 * @param session - Current session.
 * @param name - Name to forget.
 */
export function forgetName(session: Session, name: string): Session {
  const entry = getEntry(session.names, name)
  return entry.saved.length === 0 ? session : { ...session, names: replaceEntries(session.names, [name], { ...entry, saved: [] }) }
}

/**
 * Takes away a name with its texts, its default and what is saved about it. The movements keep the answers they had, and the ones it excluded count again.
 * @param session - Current session.
 * @param name - Name to take away.
 */
export function removeName(session: Session, name: string): Session {
  const names = session.names.filter((entry) => !isSameText(entry.name, name))
  return names.length === session.names.length ? session : keepAnswers(session, { ...session, names })
}

/**
 * Adds the names of a rules file. For the names already in use the default of the file wins, and the texts of both are kept.
 * @param session - Current session.
 * @param rules - Content of the file.
 */
export function loadRules(session: Session, rules: readonly NameRule[]): Session {
  const texts = rules.flatMap(({ recognizedBy }) => recognizedBy)
  const others = session.names.map((entry) => ({ ...withoutTexts(entry, texts), saved: withoutRules(entry.saved, rules) }))
  const names = rules.reduce<NameEntry[]>((entries, rule) => {
    const { recognizedBy } = getEntry(entries, rule.name)
    return replaceEntries(entries, [rule.name], { ...rule, recognizedBy: joinRecognitions(rule.recognizedBy, recognizedBy), saved: [rule] })
  }, others)
  const isSame = areSameRules(session.names, names) && session.names.every(({ saved }, index) => areSameRules(saved, names[index]?.saved ?? []))
  return isSame ? session : keepAnswers(session, { ...session, names })
}

/**
 * Uses other settings. The names proposed from the files can change, and the movements keep their answers.
 * @param session - Current session.
 * @param settings - New settings.
 */
export function changeSettings(session: Session, settings: Settings): Session {
  return isSameSettings(settings, session.settings) ? session : keepAnswers(session, { ...session, settings })
}

/**
 * Adds rules that exclude, for texts that were already excluded in another way. The movements that count all the same, because the user said so, keep their name.
 * @param session - Current session.
 * @param rules - Rules that exclude.
 */
export function addExclusions(session: Session, rules: readonly NameRule[]): Session {
  if (rules.length === 0) return session
  const next = loadRules(session, rules)
  const names = new Map(listSessionRows(session).map(({ id, answers }) => [id, answers.name]))
  const kept = listSessionRows(next).flatMap(({ id, reason, answers }) => {
    const name = names.get(id)
    return reason === null && name && name !== answers.name ? [[id, { ...(next.edits[id] ?? EMPTY_EDIT), name }] as const] : []
  })
  return { ...next, edits: { ...next.edits, ...Object.fromEntries(kept) } }
}

/**
 * Makes room for new saved rules. In the file a name is there only once, and a text is of one name only, so the older rules lose what the new ones have.
 * @param saved - Rules already saved about a name. After a renaming they can have another name.
 * @param rules - New rules.
 */
function withoutRules(saved: readonly NameRule[], rules: readonly NameRule[]): NameRule[] {
  const texts = rules.flatMap(({ recognizedBy }) => recognizedBy)
  return saved.filter(({ name }) => !rules.some((rule) => isSameText(rule.name, name))).map((rule) => withoutTexts(rule, texts))
}

/**
 * Removes the spaces around a name, and the repeated ones.
 * @param name - Name written by the user.
 */
function tidyName(name: string): string {
  return name.replaceAll(/\s+/g, ' ').trim()
}

/**
 * Gives what is known about a name, or an empty entry.
 * @param names - Names in use.
 * @param name - Name to find.
 */
function getEntry(names: readonly NameEntry[], name: string): NameEntry {
  return findEntry(names, name) ?? { name: tidyName(name), ...NO_DEFAULT, recognizedBy: [], saved: [] }
}

/**
 * Puts an entry in the place of the ones it replaces.
 * @param names - Names in use.
 * @param replaced - Names of the entries that go away.
 * @param entry - Entry that takes their place.
 */
function replaceEntries(names: readonly NameEntry[], replaced: readonly string[], entry: NameEntry): NameEntry[] {
  return [...names.filter(({ name }) => !replaced.some((other) => isSameText(other, name))), entry]
}

/**
 * Makes sure that a change of names or defaults never empties an answer, and that a movement that goes to another name keeps the answers it had.
 * @param before - Session before the change.
 * @param after - Session after the change.
 * @param isNaming - The user gave the movements another name: the ones that the old name excluded stay excluded.
 */
function keepAnswers(before: Session, after: Session, isNaming = false): Session {
  const now = new Map(listSessionRows(after).map((row) => [row.id, row]))
  const kept = listSessionRows(before).flatMap((row) => {
    const next = now.get(row.id)
    const lost = next && !row.isLocked ? { ...findLostAnswers(row, next), ...(isNaming && losesExclusion(row, next) && { exclusion: 'exclude' as const }) } : {}
    return Object.keys(lost).length > 0 ? [[row.id, { ...(after.edits[row.id] ?? EMPTY_EDIT), ...lost }]] : []
  })
  return kept.length > 0 ? { ...after, edits: { ...after.edits, ...Object.fromEntries(kept) } } : after
}

/**
 * Finds the answers that a movement would lose.
 * @param before - Movement before the change.
 * @param after - The same movement after the change.
 */
function findLostAnswers(before: Row, after: Row): Partial<Pick<Edit, 'category' | 'owner'>> {
  const { category, owner } = before.answers
  const hasMoved = !isSameText(before.answers.name, after.answers.name)
  const losesCategory = category !== '' && category !== after.answers.category && (hasMoved || after.answers.category === '')
  const losesOwner = owner !== null && owner !== after.answers.owner && (hasMoved || after.answers.owner === null)
  return { ...(losesCategory && { category }), ...(losesOwner && { owner }) }
}

/**
 * Tells whether a movement would count only because it goes to another name, that does not exclude its movements.
 * @param before - Movement before the change.
 * @param after - The same movement after the change.
 */
function losesExclusion(before: Row, after: Row): boolean {
  return before.reason === 'by-default' && after.reason === null && !isSameText(before.answers.name, after.answers.name)
}
