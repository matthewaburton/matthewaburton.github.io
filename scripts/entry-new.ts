// make entry:new KIND=note TITLE="...": start a draft, on the drafts branch only. It takes
// the next free number, above every entry on drafts and on main; makes the file name, which
// is the address, from the title; and lays out the front matter for its kind, with the
// draft marker. A field still to be written holds "(to write)", which entry:publish
// refuses.
//
//   node scripts/entry-new.ts <kind> <title>

import { writeFileSync } from "node:fs"
import { join } from "node:path"
import { currentBranch, DRAFTS_BRANCH } from "../src/lib/drafts.ts"
import {
  ENTRIES,
  entriesInTree,
  entriesOn,
  fail,
  nameFrom,
  PLACEHOLDER,
  PLACEHOLDER_URL,
  repoRoot,
  yamlValue,
} from "./lib/entry-files.ts"

const COMMAND = "entry:new"
const USAGE = 'usage: make entry:new KIND=note|project|lab TITLE="..."'
const KINDS = ["note", "project", "lab"]

/** The text each kind starts with: the rows its entries usually have. A lab entry has none. */
const BODY: Record<string, string> = {
  note: `\n## problem\n\n${PLACEHOLDER}\n\n## therefore\n\n${PLACEHOLDER}\n`,
  project: `\n## problem\n\n${PLACEHOLDER}\n\n## approach\n\n${PLACEHOLDER}\n`,
  lab: "",
}

const [kind = "", title = ""] = process.argv.slice(2).map(arg => arg.trim())
const root = repoRoot()
const branch = currentBranch(root)
if (branch !== DRAFTS_BRANCH) {
  fail(COMMAND, [
    `a draft is started on the ${DRAFTS_BRANCH} branch, and this checkout is on ${branch || "a detached HEAD"}`,
  ])
}
if (!KINDS.includes(kind)) fail(COMMAND, [`KIND is note, project or lab, not "${kind}"`, USAGE])
const name = nameFrom(title)
if (name === "") fail(COMMAND, ["give the entry a TITLE with a letter or digit in it", USAGE])

let existing
try {
  existing = [...entriesInTree(root), ...entriesOn(root, "main")]
} catch (error) {
  fail(COMMAND, [(error as Error).message])
}
if (existing.some(entry => entry.name === name)) {
  fail(COMMAND, [`an entry named ${name} exists already; give this one another title`])
}
const number = Math.max(0, ...existing.map(entry => entry.number)) + 1

const lines = [
  "---",
  `kind: ${kind}`,
  `number: ${number}`,
  `title: ${yamlValue(title)}`,
  `summary: ${PLACEHOLDER}`,
  ...(kind === "project" ? [`repository: ${PLACEHOLDER_URL}`] : ["confidence: open"]),
  ...(kind === "note" ? [`reason: ${PLACEHOLDER}`] : []),
  "connects: []",
  "draft: true",
  "---",
]
const path = `${ENTRIES}/${name}.md`
writeFileSync(join(root, path), `${lines.join("\n")}\n${BODY[kind]}`)
console.log(
  `entry:new: wrote ${path}, entry ${number}, as a draft; fill in each "${PLACEHOLDER}", and make dev shows it`,
)
