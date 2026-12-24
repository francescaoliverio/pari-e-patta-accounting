import { execFileSync } from 'node:child_process'
import { findIbanLines, isMisplacedDataFile } from './private-data.mjs'

/**
 * Runs a git command and returns its output.
 * @param {string[]} args - Arguments of the command.
 */
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })

const staged = git('diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z').split('\0').filter(Boolean)

const problems = staged.flatMap((path) => [
  ...(isMisplacedDataFile(path) ? [`${path}: data files are allowed only in tests/fixtures/, with invented data`] : []),
  ...findIbanLines(git('show', `:${path}`)).map((line) => `${path}:${line}: contains a real IBAN`),
])

if (problems.length > 0) {
  console.error(`Commit stopped, private data found:\n${problems.map((problem) => `  ${problem}`).join('\n')}`)
  process.exitCode = 1
}
