// make entry:publish ENTRIES="<name> ...": copy finished drafts onto main, on main only. Each
// named entry is read from the drafts branch and written without its draft marker, and the
// files are left to be committed; the next release publishes them. It takes several at
// once, so drafts that refer to one another publish together.
//
// It refuses a name that isn't a draft on drafts, or is on main already; a draft still
// holding "(to write)"; a number main already has; a gap in the published numbers, naming
// the draft still waiting or saying to renumber; and a reference, in connects or as
// [](/N/), to a draft it isn't publishing.
//
//   node scripts/entry-publish.ts "<name> ..."

import { writeFileSync } from "node:fs"
import { join } from "node:path"
import { currentBranch, DRAFTS_BRANCH } from "../src/lib/drafts.ts"
import {
  ENTRIES,
  entriesInTree,
  entriesOn,
  fail,
  hasPlaceholder,
  PLACEHOLDER,
  repoRoot,
  withoutMarker,
  type EntryFile,
} from "./lib/entry-files.ts"

const COMMAND = "entry:publish"
const USAGE = 'usage: make entry:publish ENTRIES="<name> ..."'

const names = [
  ...new Set(
    (process.argv[2] ?? "")
      .split(/\s+/)
      .filter(Boolean)
      .map(name => name.replace(/^.*\//, "").replace(/\.md$/, "")),
  ),
]
const root = repoRoot()
const branch = currentBranch(root)
if (branch !== "main") {
  fail(COMMAND, [
    `drafts are published onto main, and this checkout is on ${branch || "a detached HEAD"}`,
  ])
}
if (names.length === 0) fail(COMMAND, ["name the drafts to publish", USAGE])

let onMain: EntryFile[]
let onDrafts: EntryFile[]
try {
  onMain = entriesInTree(root)
  onDrafts = entriesOn(root, DRAFTS_BRANCH)
} catch (error) {
  fail(COMMAND, [(error as Error).message])
}
const waiting = onDrafts.filter(entry => entry.draft)
const problems: string[] = []

const chosen: EntryFile[] = []
for (const name of names) {
  const draft = onDrafts.find(entry => entry.name === name)
  if (onMain.some(entry => entry.name === name)) problems.push(`${name} is on main already`)
  else if (!draft) problems.push(`${name} isn't on the ${DRAFTS_BRANCH} branch`)
  else if (!draft.draft) {
    problems.push(
      `${name} isn't marked as a draft on ${DRAFTS_BRANCH}; edit a published entry on main`,
    )
  } else if (hasPlaceholder(draft.text)) {
    problems.push(`${name} still holds "${PLACEHOLDER}"; finish it first`)
  } else chosen.push(draft)
}
if (problems.length > 0) fail(COMMAND, problems)

const holders = new Map(onMain.map(entry => [entry.number, entry.name]))
for (const draft of chosen) {
  const holder = holders.get(draft.number)
  if (holder) {
    problems.push(
      `${draft.name} has number ${draft.number}, which ${holder} has on main; move the draft with make entry:renumber on ${DRAFTS_BRANCH}`,
    )
  }
  holders.set(draft.number, draft.name)
}

const highest = Math.max(0, ...holders.keys())
for (let number = 1; number <= highest; number++) {
  if (holders.has(number)) continue
  const draft = waiting.find(entry => entry.number === number)
  problems.push(
    draft
      ? `entry ${number}, ${draft.name}, is still a draft: publish it too, or renumber the drafts with make entry:renumber`
      : `no entry or draft has number ${number}: renumber the drafts with make entry:renumber, so the published numbers have no gap`,
  )
}

for (const draft of chosen) {
  for (const number of new Set([...draft.connects, ...draft.refs])) {
    if (holders.has(number)) continue
    const target = waiting.find(entry => entry.number === number)
    problems.push(
      target
        ? `${draft.name} refers to entry ${number}, ${target.name}, a draft not being published: publish it too, or take the reference out`
        : `${draft.name} refers to entry ${number}, which doesn't exist`,
    )
  }
}
if (problems.length > 0) fail(COMMAND, problems)

let copies: [string, string][]
try {
  copies = chosen.map(draft => [
    `${ENTRIES}/${draft.name}.md`,
    withoutMarker(draft.name, draft.text),
  ])
} catch (error) {
  fail(COMMAND, [(error as Error).message])
}
for (const [path, text] of copies) {
  writeFileSync(join(root, path), text)
  console.log(`  ${path}`)
}
console.log(
  `entry:publish: copied ${copies.length} draft(s) without the marker; commit them, and the next release publishes them`,
)
