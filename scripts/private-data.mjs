/** The only folder where data files are allowed: they must hold invented data. */
const FIXTURES = 'tests/fixtures/'

/** Bank exports, and JSON files such as rules, categories and saved sessions. */
const DATA_FILE = /\.(csv|xlsx?|jsonc?)$/i

/** Tool settings, the only JSON files allowed outside the fixtures folder. A new one must be added here by name. */
const SETTINGS_FILES = new Set([
  '.claude/settings.json',
  '.oxlintrc.json',
  '.prettierrc.json',
  '.vscode/extensions.json',
  'cspell.json',
  'knip.json',
  'package-lock.json',
  'package.json',
  'tsconfig.app.json',
  'tsconfig.json',
  'tsconfig.node.json',
  'wrangler.jsonc',
])

/** IBAN length by country, for the countries that show up in Italian bank exports. */
const IBAN_LENGTHS = new Map(Object.entries({ AT: 20, BE: 16, CH: 21, DE: 22, ES: 24, FR: 27, GB: 22, IE: 22, IT: 27, LT: 20, LU: 20, MT: 31, NL: 18, PT: 25, SM: 27 }))

/**
 * Tells whether a file may hold real data: a bank export or a JSON file that is neither a fixture nor a known settings file.
 * @param {string} path - File path, relative to the repo root.
 */
export function isMisplacedDataFile(path) {
  return DATA_FILE.test(path) && !path.startsWith(FIXTURES) && !SETTINGS_FILES.has(path)
}

/**
 * Checks the two control digits of an IBAN (ISO 7064 mod 97-10), so invented IBANs with wrong digits are accepted.
 * @param {string} iban - Uppercase IBAN without spaces.
 */
function hasValidCheckDigits(iban) {
  const digits = (iban.slice(4) + iban.slice(0, 4)).replaceAll(/[A-Z]/g, (letter) => String(letter.charCodeAt(0) - 55))
  return BigInt(digits) % 97n === 1n
}

/**
 * Finds the lines that contain a real IBAN, with or without spaces. Returns line numbers only, so the IBAN is never printed.
 * @param {string} text - Content of the file.
 */
export function findIbanLines(text) {
  return text.split('\n').flatMap((line, index) => {
    const candidates = line.matchAll(/(?<![A-Z0-9])([A-Z]{2})\d{2}[A-Z0-9 ]+/g)
    const found = candidates.some(([match, country = '']) => {
      const iban = match.replaceAll(' ', '').slice(0, IBAN_LENGTHS.get(country) ?? 0)
      return iban.length === IBAN_LENGTHS.get(country) && hasValidCheckDigits(iban)
    })
    return found ? [index + 1] : []
  })
}
