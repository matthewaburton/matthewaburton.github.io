// make release:prepare VERSION=x.y.z: prepare a release on main, for make release to tag.
// It sets VERSION, builds the site, stamps the release into the record (src/lib/record.ts)
// at the moment it runs, in UTC, moves each note's pending revision (`revised`) into the
// record, removing it from the note, runs make check, and commits "Release x.y.z". Last,
// it lists each published note whose text changed since the last tag without a revision,
// for a judgment: a correction records nothing, so it never refuses.
//
// It refuses off main, with anything uncommitted, a version that isn't the next patch,
// minor or major release after the last, and a patch version when the release would record
// anything but itself. The last release is the last tag, or a later release commit pushed
// to origin without one; every other release the record holds must be one of those. If
// anything fails, or it is stopped, it puts back every file it changed: a run commits the
// release, or leaves the tree as it found it.
//
// Run again at the unpushed "Release x.y.z" commit at HEAD, it replaces that commit: it
// starts from the record at the commit before it, carries over the revisions that commit
// moved out of their notes, and stamps everything afresh, with a new time. Whether a
// commit was pushed is asked of origin itself, as the pre-push hook asks.
//
//   node scripts/release-prepare.ts <x.y.z>

import { spawn, spawnSync } from "node:child_process"
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { setTimeout as sleep } from "node:timers/promises"
import { isDeepStrictEqual } from "node:util"
import {
  checkRecord,
  compareVersions,
  formatRecord,
  isPatch,
  lacking,
  parseRecord,
  parseVersion,
  stamp,
  type Published,
} from "../src/lib/record.ts"
import { readBuilt } from "./lib/built.ts"
import { ENTRIES, git, repoRoot, withoutKeys } from "./lib/entry-files.ts"
import { readFrontMatter } from "./lib/front-matter.ts"

const COMMAND = "release:prepare"
const RECORD = "src/data/published.json"
/** The front matter the record holds for a note, so a change to it isn't a change of text. */
const STAMPED = ["confidence", "revised"]

const version = process.argv[2] ?? ""
const root = repoRoot()

/** Each file this run changed, as it was before: put back if the run doesn't commit. */
const originals = new Map<string, string>()
let committed = false

/** Put back every file this run changed, and unstage them; the paths that couldn't be. */
function putBack(): string[] {
  const stuck: string[] = []
  for (const [path, text] of originals) {
    try {
      // A write that failed may have left the file as it was.
      if (readFileSync(join(root, path), "utf8") !== text) writeFileSync(join(root, path), text)
    } catch {
      stuck.push(path)
    }
  }
  if (originals.size > 0) git(root, "reset", "--quiet", "--", ...originals.keys())
  originals.clear()
  return stuck
}

/** Stop: put back what this run changed, and say why. */
function refuse(problems: string[]): never {
  const changed = originals.size > 0
  const stuck = putBack()
  console.error(problems.map(problem => `  ${problem}`).join("\n"))
  console.error(
    `${COMMAND}: refused; nothing was committed` +
      (changed && stuck.length === 0 ? ", and every file it changed is as it was" : ""),
  )
  if (stuck.length > 0) {
    console.error(
      `${COMMAND}: these couldn't be put back; restore them with git checkout HEAD -- ${stuck.join(" ")}`,
    )
  }
  process.exit(1)
}

/** Write a file of the checkout, keeping what it held to put back. */
function write(path: string, text: string) {
  if (!originals.has(path)) originals.set(path, readFileSync(join(root, path), "utf8"))
  writeFileSync(join(root, path), text)
}

// Stopped while it works, it puts everything back. Its own steps run between the awaits
// of make, so a signal is handled there, never halfway through writing or committing.
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) {
  process.on(signal, () => (committed ? process.exit(1) : refuse([`stopped by ${signal}`])))
}

/** The record as JSON text holds it, held to its rules; `where` names it in a refusal. */
function recordFrom(text: string, where: string): Published {
  const { record, problems } = parseRecord(JSON.parse(text))
  if (!record || problems.length > 0) refuse([`the record ${where} breaks its rules:`, ...problems])
  return record
}

/** The record as a commit holds it. */
function recordAt(commit: string): Published {
  const shown = git(root, "show", `${commit}:${RECORD}`)
  if (!shown.ok) refuse([`${commit} holds no record (${RECORD})`])
  return recordFrom(shown.out, `at ${commit}`)
}

const holds = (record: Published, v: string) => record.releases.some(r => r.version === v)
const short = (commit: string) => commit.slice(0, 7)

/** Run make with its output shown; true if it passed. */
const make = (target: string) =>
  new Promise<boolean>(resolve => {
    const child = spawn("make", [target], { cwd: root, stdio: "inherit" })
    child.on("error", () => resolve(false))
    child.on("close", code => resolve(code === 0))
  })

/** The latest commit on HEAD's line that says "Release <v>", if there is one. */
function releaseCommit(v: string): string | undefined {
  return git(root, "log", "--format=%H %s", "HEAD")
    .out.split("\n")
    .find(line => line.slice(41) === `Release ${v}`)
    ?.slice(0, 40)
}

let originRefs: Map<string, string> | null | undefined
/**
 * What origin's branches and tags name, asked of origin itself rather than trusted from
 * remote-tracking branches, which can be stale, or belong to a backup. Empty with no
 * origin; null when origin can't be asked.
 */
function origin(): Map<string, string> | null {
  if (originRefs !== undefined) return originRefs
  if (!git(root, "remote", "get-url", "origin").ok) return (originRefs = new Map())
  const listed = spawnSync("git", ["ls-remote", "origin"], {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
  })
  if (listed.status !== 0) return (originRefs = null)
  originRefs = new Map()
  for (const line of listed.stdout.split("\n")) {
    const [sha, ref] = line.split("\t")
    if (sha && ref && /^refs\/(heads|tags)\//.test(ref)) originRefs.set(ref, sha)
  }
  return originRefs
}

/** Whether origin holds a commit: one of its branches or tags is it or comes after it. */
function onOrigin(commit: string): boolean {
  const refs = origin()
  if (refs === null) {
    refuse([
      `origin can't be asked whether ${short(commit)} was pushed; run make ${COMMAND} VERSION=${version} again once it can`,
    ])
  }
  const shas = [...new Set(refs.values())]
  if (shas.some(sha => !git(root, "cat-file", "-e", `${sha}^{commit}`).ok)) {
    refuse([
      `origin has commits this clone lacks; fetch them with git fetch --tags origin, and run make ${COMMAND} VERSION=${version} again`,
    ])
  }
  return shas.some(sha => git(root, "merge-base", "--is-ancestor", commit, sha).ok)
}

/**
 * Each entry file's text without its pending revision, by path, for those that carry one.
 * Refuses unless the front matter then reads as it did, less `revised`, and the text after
 * it is unchanged: a value withoutKeys can't safely remove is refused, never misread.
 */
function revisionsRemoved(): Map<string, string> {
  const removed = new Map<string, string>()
  const problems: string[] = []
  if (!existsSync(join(root, ENTRIES))) return removed
  for (const file of readdirSync(join(root, ENTRIES))
    .filter(f => f.endsWith(".md"))
    .sort()) {
    const path = `${ENTRIES}/${file}`
    const text = readFileSync(join(root, path), "utf8")
    let before: ReturnType<typeof readFrontMatter>
    try {
      before = readFrontMatter(text)
    } catch {
      continue // the build refuses front matter it can't read
    }
    if (!("revised" in before.data)) continue
    const without = withoutKeys(text, ["revised"])
    const { revised: _, ...rest } = before.data
    let after: ReturnType<typeof readFrontMatter> | undefined
    try {
      after = readFrontMatter(without)
    } catch {
      after = undefined
    }
    if (after && isDeepStrictEqual(after.data, rest) && after.body === before.body) {
      removed.set(path, without)
    } else {
      problems.push(
        `${path}: its revised can't be removed leaving the rest as it was; write it as a line of its own, revised: <the sentence>, or folded over indented lines after revised: >-, with LF line endings`,
      )
    }
  }
  if (problems.length > 0) refuse(problems)
  return removed
}

/** The next patch, minor and major releases after a version. */
function nextAfter(v: string): [string, string, string] {
  const [major, minor, patch] = parseVersion(v)!
  return [`${major}.${minor}.${patch + 1}`, `${major}.${minor + 1}.0`, `${major + 1}.0.0`]
}

async function main() {
  if (!parseVersion(version))
    refuse([`usage: make release:prepare VERSION=x.y.z (got "${version}")`])

  const branch = git(root, "symbolic-ref", "--quiet", "--short", "HEAD").out.trim()
  if (branch !== "main")
    refuse([`a release is prepared on main, not ${branch || "a detached HEAD"}`])

  const changed = git(root, "status", "--porcelain", "--untracked-files=all")
    .out.split("\n")
    .filter(Boolean)
    .map(line => line.slice(3))
  if (changed.length > 0) {
    refuse([
      "the tree has uncommitted changes or untracked files; a release commits only its own:",
      ...changed.map(path => `    ${path}`),
    ])
  }

  // The tagged releases, and the last of them.
  const tagged = new Set(
    git(root, "tag", "--list", "v*")
      .out.split("\n")
      .map(tag => tag.trim().slice(1))
      .filter(tag => parseVersion(tag) !== null),
  )
  const lastTag = [...tagged].sort(compareVersions).at(-1)
  if (tagged.has(version)) refuse([`${version} is tagged already (v${version})`])

  const current = recordFrom(readFileSync(join(root, RECORD), "utf8"), `in ${RECORD}`)
  /** How to put back a record that holds a release no run of this command made. */
  const unmade = (v: string) =>
    lastTag === undefined
      ? `only make ${COMMAND} records a release: take ${v} out of the record, commit it, and run make ${COMMAND} VERSION=${version} again`
      : `only make ${COMMAND} records a release: put the record back as v${lastTag} holds it, with git checkout v${lastTag} -- ${RECORD}, commit it, and run make ${COMMAND} VERSION=${version} again`
  const head = git(root, "rev-parse", "HEAD").out.trim()

  // Every other release the record holds is tagged, or was pushed without a tag and is
  // fixed forward. One prepared but neither is finished first, or dropped.
  for (const v of current.releases.map(r => r.version)) {
    if (v === version || tagged.has(v)) continue
    if (origin()?.has(`refs/tags/v${v}`)) {
      refuse([
        `origin has the tag v${v}, which this clone lacks; fetch it with git fetch --tags origin, and run make ${COMMAND} VERSION=${version} again`,
      ])
    }
    const commit = releaseCommit(v)
    if (!commit) {
      refuse([
        `the record holds ${v}, which no tag has and no "Release ${v}" commit made`,
        unmade(v),
      ])
    }
    if (onOrigin(commit)) continue
    // Dropped, the release is prepared again as the next after the one before it.
    const prior = [...tagged, ...current.releases.map(r => r.version)]
      .filter(other => other !== v && other !== version)
      .sort(compareVersions)
      .at(-1)
    const again =
      prior === undefined
        ? `and run make ${COMMAND} again`
        : `and prepare the release again as the next after ${prior}: ${nextAfter(prior)
            .join(", ")
            .replace(/, (?=[^,]*$)/, " or ")}`
    refuse([
      commit === head
        ? `${v} is prepared and not tagged: tag it with make release VERSION=${v} NOTES=notes.md; or drop its release commit with git reset --hard HEAD~1, ${again}`
        : `${v} is prepared and not tagged, and commits follow its release commit ${short(commit)}; drop it, keeping them, with git rebase --onto ${short(commit)}~1 ${short(commit)}, ${again}`,
    ])
  }

  // The release this one follows: the last tag, or a later release pushed without one.
  const last = [...tagged, ...current.releases.map(r => r.version).filter(v => v !== version)]
    .sort(compareVersions)
    .at(-1)
  if (last !== undefined) {
    const next = nextAfter(last)
    if (!next.includes(version)) {
      refuse([
        `${version} isn't the next release after ${last}: make it ${next[0]} (a patch), ${next[1]} (a minor release) or ${next[2]} (a major release)`,
      ])
    }
  }

  // A first run starts from the record as committed. A rerun replaces the unpushed
  // release commit at HEAD, starting from the record at the commit before it.
  let base = current
  let replace = false
  const carried = new Map<number, string>()
  if (holds(current, version)) {
    const commit = releaseCommit(version)
    if (!commit) {
      refuse([
        `the record holds ${version}, and no "Release ${version}" commit made it`,
        unmade(version),
      ])
    }
    if (onOrigin(commit)) {
      const [patch] = nextAfter(version)
      refuse([
        `Release ${version} (${short(commit)}) is on origin, so it stays as it is: ` +
          (commit === head
            ? `tag it with make release VERSION=${version} NOTES=notes.md, or `
            : "") +
          `fix it forward: commit the fix, and prepare the next release, such as make ${COMMAND} VERSION=${patch}`,
      ])
    }
    if (commit !== head) {
      refuse([
        `commits follow the release commit of ${version} (${short(commit)}), and a fix goes before it: drop it, keeping them, with git rebase --onto ${short(commit)}~1 ${short(commit)}, and run make ${COMMAND} VERSION=${version} again`,
      ])
    }
    base = recordAt("HEAD~1")
    replace = true
    if (holds(base, version))
      refuse([`the record before ${version}'s release commit already holds it`])
    // The release commit moved these out of their notes, so only its record holds them.
    for (const entry of current.entries) {
      const revision = entry.revisions?.find(r => r.version === version)
      if (revision) carried.set(entry.number, revision.text)
    }
  }

  const removals = revisionsRemoved()
  write("VERSION", `${version}\n`)
  console.log(`${COMMAND}: VERSION is ${version}; building the site`)
  if (!(await make("build"))) refuse(["make build failed"])

  const built = readBuilt(root)
  // Releases rise in time, to the second: one prepared within a second of the last waits.
  const latest = Math.max(...base.releases.map(r => Date.parse(r.at)))
  // A timer may fire a little early, so it waits until the clock has passed. A last
  // release further ahead means a wrong clock, which the record's rules then refuse.
  if (latest < Date.now() + 1000) {
    while (Date.now() < latest + 1000) await sleep(latest + 1001 - Date.now())
  }
  const at = new Date().toISOString().replace(/\.\d{3}Z$/, "Z")
  const { record, recorded, problems } = stamp(base, built, { version, at, carried })
  if (problems.length > 0) refuse(["the release can't record what the build has:", ...problems])
  if (isPatch(version) && recorded.length > 0) {
    refuse([
      `${version} is a patch release, which adds nothing, and this one would record:`,
      ...recorded.map(line => `    ${line}`),
      `make it a minor release (${nextAfter(last ?? version)[1]}) instead`,
    ])
  }
  const broken = checkRecord(record)
  if (broken.length > 0) refuse(["the stamped record would break its rules:", ...broken])
  // Nothing recorded is ever removed: the stamped record holds all the last tag's did.
  const tagRecord = lastTag === undefined ? undefined : git(root, "show", `v${lastTag}:${RECORD}`)
  if (tagRecord?.ok) {
    const lost = lacking(JSON.parse(tagRecord.out), record)
    if (lost.length > 0) {
      refuse([
        `the stamped record lacks what v${lastTag}'s record holds, and nothing recorded is ever removed:`,
        ...lost.map(line => `    ${line}`),
        `put it back as v${lastTag}'s record holds it (git show v${lastTag}:${RECORD}), commit it, and run make ${COMMAND} VERSION=${version} again`,
      ])
    }
  }

  write(RECORD, formatRecord(record))
  // Each pending revision is in the record now, so it leaves its note.
  for (const entry of built.entries.filter(e => e.revised !== undefined)) {
    const path = `${ENTRIES}/${entry.id}.md`
    const without = removals.get(path)
    if (without === undefined) refuse([`${path} carries a revision its front matter doesn't hold`])
    write(path, without)
  }
  console.log(
    [
      `${COMMAND}: stamped release ${version} at ${at}`,
      ...(recorded.length > 0 ? recorded : ["nothing else"]).map(line => `  ${line}`),
    ].join("\n"),
  )

  console.log(`${COMMAND}: running make check`)
  if (!(await make("check"))) {
    refuse([
      replace
        ? `make check failed, so the release commit stays as it was. The check passed when it was made, so the problem is in what was amended into it since: fix that, amend it with git commit --amend --no-edit --all, and run make ${COMMAND} VERSION=${version} again`
        : `make check failed. Fix the problem, commit the fix, and run make ${COMMAND} VERSION=${version} again`,
    ])
  }

  git(root, "add", "--", ...originals.keys())
  const commit = git(
    root,
    "commit",
    "--quiet",
    ...(replace ? ["--amend"] : []),
    "-m",
    `Release ${version}`,
  )
  if (!commit.ok) refuse([commit.err.trim() || "git commit failed", "the commit failed"])
  // Committed: nothing is put back from here on.
  committed = true
  originals.clear()
  const sha = git(root, "rev-parse", "--short", "HEAD").out.trim()
  console.log(
    `${COMMAND}: ${replace ? "replaced the release commit with" : "committed"} ${sha}` +
      ` (Release ${version}). Write the release notes in notes.md, then:` +
      ` make release VERSION=${version} NOTES=notes.md`,
  )

  // Last, for a judgment: each published note whose text changed since the last tag without
  // a revision at this release. A project isn't revised, nor a withdrawn note.
  if (lastTag === undefined) return
  const unmarked = built.entries
    .filter(e => e.kind === "note" && !e.withdrawn)
    .filter(e => base.entries.some(r => r.number === e.number))
    .filter(e => {
      const revisions = record.entries.find(r => r.number === e.number)?.revisions
      return !revisions?.some(r => r.version === version)
    })
    .filter(e => {
      const path = `${ENTRIES}/${e.id}.md`
      const then = git(root, "show", `v${lastTag}:${path}`)
      if (!then.ok) return false
      const now = readFileSync(join(root, path), "utf8")
      return withoutKeys(then.out, STAMPED) !== withoutKeys(now, STAMPED)
    })
  if (unmarked.length === 0) {
    console.log(`${COMMAND}: no published note changed since v${lastTag} without a revision`)
    return
  }
  console.log(
    [
      `${COMMAND}: these published notes changed since v${lastTag} without a revision:`,
      ...unmarked.map(e => `  ${e.number} (${e.id})`),
      `A correction (a typo, punctuation, a link) records nothing. If a change is a revision,` +
        ` add a revised sentence to the note, amend it into the release commit with` +
        ` git commit --amend --no-edit --all, and run make ${COMMAND} VERSION=${version} again.`,
    ].join("\n"),
  )
}

main().catch((error: unknown) => refuse([error instanceof Error ? error.message : String(error)]))
