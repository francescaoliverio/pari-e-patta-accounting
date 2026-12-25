import { EMPTY_EDIT } from './edits.ts'
import { areSameRules, createNameFinder, findEntry, isSameRecognition, joinRecognitions, toRule, withoutTexts, type Default, type NameEntry, type NameRule, type Recognition } from './names.ts'
import type { Answers, Row } from './row.ts'
import { listSessionRows } from './session-rows.ts'
import type { Session } from './session.ts'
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
  return keepAnswers(session, { ...session, edits, names: replaceEntries(session.names, [from, name], entry) })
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
  const find = createNameFinder(session.names)
  const edits = { ...session.edits }
  const learned: Recognition[] = []
  for (const { id, movement } of group) {
    const edit = edits[id] ?? EMPTY_EDIT
    // Without a text in the file there is nothing to recognize next time
    if (edit.name || normalizeText(movement.name) === '') edits[id] = { ...edit, name }
    else if (!find(movement.name) && !isSameText(movement.name, name)) learned.push({ match: 'exact', text: normalizeText(movement.name) })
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
  const name = findUsedName(session, listSessionRows(session), typed) ?? tidyName(typed)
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
  return hasChanged ? keepAnswers(session, { ...taught, edits }) : session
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
 */
function keepAnswers(before: Session, after: Session): Session {
  const now = new Map(listSessionRows(after).map((row) => [row.id, row.answers]))
  const kept = listSessionRows(before).flatMap(({ id, isLocked, answers }) => {
    const next = now.get(id)
    const lost = next && !isLocked ? findLostAnswers(answers, next) : {}
    return Object.keys(lost).length > 0 ? [[id, { ...(after.edits[id] ?? EMPTY_EDIT), ...lost }]] : []
  })
  return kept.length > 0 ? { ...after, edits: { ...after.edits, ...Object.fromEntries(kept) } } : after
}

/**
 * Finds the answers that a movement would lose.
 * @param before - Answers before the change.
 * @param after - Answers after the change.
 */
function findLostAnswers(before: Answers, after: Answers): Partial<Pick<Answers, 'category' | 'owner'>> {
  const hasMoved = !isSameText(before.name, after.name)
  const losesCategory = before.category !== '' && before.category !== after.category && (hasMoved || after.category === '')
  const losesOwner = before.owner !== null && before.owner !== after.owner && (hasMoved || after.owner === null)
  return { ...(losesCategory && { category: before.category }), ...(losesOwner && { owner: before.owner }) }
}
