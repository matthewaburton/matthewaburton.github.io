// make drafts:sync: merge main into the drafts branch, on drafts only, after a release.
//
// A published entry conflicts once: main holds it without its marker, and drafts with it.
// Its file takes main's version only when the draft is unchanged since it was published,
// that is, when the draft without its marker is the file as first added on main. Otherwise
// the merge stops and names the file, as it does for any other conflict. A merge never
// rewrites drafts, so its backup is never force-pushed. It waits while main ends at a
// release commit with no tag, which may still be replaced.
//
//   node scripts/drafts-sync.ts

import { currentBranch, DRAFTS_BRANCH } from "../src/lib/drafts.ts"
import {
  branchExists,
  ENTRIES,
  entriesInTree,
  fail,
  git,
  repoRoot,
  withoutMarker,
} from "./lib/entry-files.ts"

const COMMAND = "drafts:sync"

const root = repoRoot()
const branch = currentBranch(root)
if (branch !== DRAFTS_BRANCH) {
  fail(COMMAND, [
    `main is merged into the ${DRAFTS_BRANCH} branch, and this checkout is on ${branch || "a detached HEAD"}`,
  ])
}
if (!branchExists(root, "main")) fail(COMMAND, ["there is no main branch"])
// A release commit with no tag yet may still be replaced (make release:prepare), so it is
// merged once tagged, never before.
const prepared = /^Release (\d+\.\d+\.\d+)$/.exec(
  git(root, "log", "-1", "--format=%s", "main").out.trim(),
)
if (prepared && !git(root, "rev-parse", "--quiet", "--verify", `refs/tags/v${prepared[1]}`).ok) {
  fail(COMMAND, [
    `main ends at Release ${prepared[1]}, which isn't tagged yet and may still be replaced; tag it on main with make release VERSION=${prepared[1]} NOTES=notes.md, then run make ${COMMAND} again`,
  ])
}
if (git(root, "status", "--porcelain", "--untracked-files=no").out.trim() !== "") {
  fail(COMMAND, ["the tree has uncommitted changes; commit them first"])
}

/** Whether a conflicted entry is a draft unchanged since entry:publish copied it to main. */
function unchangedSincePublished(path: string): boolean {
  const ours = git(root, "show", `:2:${path}`)
  const added = git(root, "log", "main", "--diff-filter=A", "--format=%H", "--", path)
    .out.split("\n")
    .filter(Boolean)
    .at(-1)
  if (!ours.ok || !added) return false
  const published = git(root, "show", `${added}:${path}`)
  try {
    return published.ok && withoutMarker(path, ours.out) === published.out
  } catch {
    return false
  }
}

const merge = git(root, "merge", "--no-edit", "main")
const resolved: string[] = []
if (!merge.ok) {
  const conflicted = git(root, "diff", "--name-only", "--diff-filter=U").out.split("\n")
  const unmerged = conflicted.filter(Boolean)
  if (unmerged.length === 0) {
    fail(COMMAND, [(merge.err || merge.out).trim(), "the merge didn't start"])
  }
  const stuck: string[] = []
  for (const path of unmerged) {
    const entry = path.startsWith(`${ENTRIES}/`) && path.endsWith(".md")
    if (entry && git(root, "cat-file", "-e", `main:${path}`).ok && unchangedSincePublished(path)) {
      git(root, "checkout", "--theirs", "--", path)
      git(root, "add", "--", path)
      resolved.push(path)
    } else if (entry && git(root, "cat-file", "-e", `main:${path}`).ok) {
      stuck.push(
        `${path} changed on ${DRAFTS_BRANCH} after it was published; main's version is the published one, and a change to it belongs on main`,
      )
    } else {
      stuck.push(`${path} conflicts; resolve it by hand`)
    }
  }
  if (stuck.length > 0) {
    console.error(stuck.map(line => `  ${line}`).join("\n"))
    console.error(
      `drafts:sync: the merge is stopped, with ${resolved.length} published entry(s) resolved; resolve the rest and git commit, or git merge --abort`,
    )
    process.exit(1)
  }
  const commit = git(root, "commit", "--no-edit")
  if (!commit.ok) fail(COMMAND, [(commit.err || commit.out).trim()])
}
for (const path of resolved) console.log(`  ${path}: main's version, as published`)

// An entry added on main can take a number a draft had; the build refuses the pair.
const tree = entriesInTree(root)
let free = Math.max(0, ...tree.map(entry => entry.number)) + 1
for (const draft of tree.filter(entry => entry.draft)) {
  const holder = tree.find(entry => !entry.draft && entry.number === draft.number)
  if (holder) {
    console.log(
      `  ${draft.name} has number ${draft.number}, which ${holder.name} now has: make entry:renumber MOVES="${draft.number}=${free}"`,
    )
    free++
  }
}
console.log(`drafts:sync: merged main into ${DRAFTS_BRANCH}`)
