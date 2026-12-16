// make entry:renumber MOVES="15=16 16=15": renumber drafts, on the drafts branch only. Every
// move applies at once, so swaps work. It changes only files marked as drafts: their
// numbers, and each connects and [](/N/) in them that names a moved draft.
//
// A published entry is never renumbered, and a draft never moves onto a published number:
// one on main, or held by an entry on drafts without the marker. A draft may move off one,
// as when an entry added on main took a number a draft had.
//
//   node scripts/entry-renumber.ts "<from>=<to> ..."

import { writeFileSync } from "node:fs"
import { join } from "node:path"
import { currentBranch, DRAFTS_BRANCH } from "../src/lib/drafts.ts"
import {
  ENTRIES,
  entriesInTree,
  entriesOn,
  fail,
  renumbered,
  repoRoot,
  type EntryFile,
} from "./lib/entry-files.ts"

const COMMAND = "entry:renumber"
const USAGE = 'usage: make entry:renumber MOVES="15=16 16=15"'

const root = repoRoot()
const branch = currentBranch(root)
if (branch !== DRAFTS_BRANCH) {
  fail(COMMAND, [
    `drafts are renumbered on the ${DRAFTS_BRANCH} branch, and this checkout is on ${branch || "a detached HEAD"}`,
  ])
}

const moves = new Map<number, number>()
const problems: string[] = []
for (const move of (process.argv[2] ?? "").split(/\s+/).filter(Boolean)) {
  const parts = /^(\d+)=(\d+)$/.exec(move)
  if (!parts || Number(parts[1]) < 1 || Number(parts[2]) < 1) {
    problems.push(`${move} isn't a move like 15=16`)
    continue
  }
  const [from, to] = [Number(parts[1]), Number(parts[2])]
  if (from === to) problems.push(`${move} moves nothing`)
  else if (moves.has(from)) problems.push(`${from} is moved twice`)
  else if ([...moves.values()].includes(to)) problems.push(`two drafts are moved to ${to}`)
  else moves.set(from, to)
}
if (problems.length === 0 && moves.size === 0) problems.push("give the moves", USAGE)
if (problems.length > 0) fail(COMMAND, problems)

let tree: EntryFile[]
let main: EntryFile[]
try {
  tree = entriesInTree(root)
  main = entriesOn(root, "main")
} catch (error) {
  fail(COMMAND, [(error as Error).message])
}
const drafts = tree.filter(entry => entry.draft)
const published = new Map<number, string>()
for (const entry of [...main, ...tree.filter(entry => !entry.draft)]) {
  published.set(entry.number, entry.name)
}

for (const [from, to] of moves) {
  const movers = drafts.filter(draft => draft.number === from)
  if (movers.length === 0) {
    const holder = published.get(from)
    problems.push(
      holder
        ? `no draft has number ${from}; ${holder} has it, and a published number never changes`
        : `no draft has number ${from}`,
    )
  } else if (movers.length > 1) {
    problems.push(
      `${movers.map(draft => draft.name).join(" and ")} are drafts with number ${from}; renumber one by hand`,
    )
  }
  const holder = published.get(to)
  if (holder)
    problems.push(`${to} is ${holder}'s, a published number; a draft never moves onto one`)
  const there = drafts.find(draft => draft.number === to)
  if (there && !moves.has(to)) {
    problems.push(`${there.name} has number ${to}; move it too, as ${to}=<another number>`)
  }
}
if (problems.length > 0) fail(COMMAND, problems)

let changed = 0
for (const draft of drafts) {
  const text = renumbered(draft.text, moves)
  if (text === draft.text) continue
  writeFileSync(join(root, ENTRIES, `${draft.name}.md`), text)
  changed++
  const to = moves.get(draft.number)
  if (to) console.log(`  ${draft.name}: ${draft.number} -> ${to}`)
}
for (const [from, to] of moves) {
  const holder = published.get(from)
  if (holder) {
    console.log(
      `  ${from} is also ${holder}'s: references to ${from} in drafts now go to ${to}; check any that meant ${holder}`,
    )
  }
}
console.log(`entry:renumber: moved ${moves.size} draft(s), and changed ${changed} file(s)`)
