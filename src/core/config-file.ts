import { FileError } from './file-error.ts'
import { readObject } from './json.ts'
import { readNames, readOldNames, writeNames } from './names-file.ts'
import type { NameRule } from './names.ts'
import { createOwnerReader } from './owner.ts'
import { listLetters, readOldExclusions, readOldSettings, readSettings, writeSettings, type Settings } from './settings.ts'

/** What the user keeps for the next times. */
export type Config = { settings: Settings; rules: readonly NameRule[] }

/** What was found in a file. */
export type LoadedConfig = {
  /** `null` when the file is an old one with only the rules. */
  settings: Settings | null
  rules: NameRule[]
  /** Texts to exclude of an old file. */
  exclusions: NameRule[]
  /** Names or texts that were there more than once with different answers. The user is asked about those answers. */
  conflicts: string[]
  /** Settings and rules were in two files. */
  isOld: boolean
}

const VERSION = 3
const OLD_RULES_VERSION = 2

/**
 * Writes settings and rules in one file. The values of "For" are written with their letters.
 * @param config - Settings and saved rules.
 */
export function writeConfig(config: Config): string {
  const { settings, rules } = config
  return JSON.stringify({ version: VERSION, ...writeSettings(settings), rules: writeNames(rules, listLetters(settings)) }, null, 2)
}

/**
 * Checks a file with settings and rules, or one of the two files of before.
 * @param value - Content of the JSON file.
 * @param current - Settings in use: they say who is who, and what the letters of an old rules file mean.
 */
export function readConfig(value: unknown, current: Settings): LoadedConfig {
  const content = readObject(value, 'The file')
  if (content['version'] === VERSION) {
    const settings = readSettings(content, current)
    return { settings, ...readNames(content['rules'], 'rules', createOwnerReader(listLetters(settings))), exclusions: [], isOld: false }
  }
  if ('people' in content) return { settings: readOldSettings(content, current), rules: [], exclusions: readOldExclusions(content), conflicts: [], isOld: true }
  if (Object.keys(content).every((key) => key.startsWith('_'))) throw new FileError('The file is empty')
  const readOwner = createOwnerReader(listLetters(current))
  const isFirstFormat = !('version' in content) && !('names' in content)
  if (!isFirstFormat && content['version'] !== OLD_RULES_VERSION) throw new FileError(`version should be ${VERSION}: this file was made by another version of the app`)
  return { settings: null, ...(isFirstFormat ? readOldNames(content, readOwner) : readNames(content['names'], 'names', readOwner)), exclusions: [], isOld: true }
}
