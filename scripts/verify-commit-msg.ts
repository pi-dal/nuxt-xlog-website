import { readFileSync } from 'node:fs'

/** Conventional Commit gate for the commit-msg hook. */
const messageFile = process.argv[2]
const message = readFileSync(messageFile, 'utf8').split('\n')[0]

if (/^(?:Merge|Revert)\b/.test(message))
  process.exit(0)

const CONVENTIONAL = /^(?:feat|fix|chore|docs|style|refactor|perf|test|build|ci|revert)(?:\([\w/.-]+\))?!?: \S.+/
if (!CONVENTIONAL.test(message) || message.length > 100) {
  console.error(`Non-conventional commit message: ${JSON.stringify(message)}
Expected: <type>[(scope)][!]: <imperative subject> (≤100 chars)
Types: feat fix chore docs style refactor perf test build ci revert`)
  process.exit(1)
}
