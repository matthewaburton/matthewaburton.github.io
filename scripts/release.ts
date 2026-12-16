// make release VERSION=x.y.z NOTES=notes.md: the only way to tag a release. It refuses
// unless every rule below holds, then creates the annotated tag vX.Y.Z on HEAD with the
// notes as its message, Markdown headings and all. It never pushes.
//
// It refuses when the tree has uncommitted changes or untracked files, the branch isn't
// main, HEAD isn't the release commit make release:prepare makes ("Release x.y.z"),
// VERSION doesn't match, the tag exists, or the notes are empty or fail the deny-list or
// banned-phrase checks. Then it runs make check, and refuses unless the record
// (src/data/published.json) holds the release, as make release:prepare stamps it, and
// everything the build has. Only before v1.0.0, while the record holds no release, is the
// record left unchecked.
//
//   node scripts/release.ts <x.y.z> <notes>         make release
//   node scripts/release.ts --verify <tag> <notes>  the release workflow, after make check:
//                                                    check the pushed tag the same way, and
//                                                    write its message to <notes>

import { execFileSync, spawnSync } from "node:child_process"
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { join, relative, resolve } from "node:path"
import { parseRecord, unrecorded, type Built } from "../src/lib/record.ts"
import { readBuilt } from "./lib/built.ts"
import { repoRoot } from "./lib/entry-files.ts"

/** The checkout released: the one this runs in. */
const ROOT = repoRoot()
/** The checks this calls, beside it. */
const SCRIPTS = import.meta.dirname
const USAGE = "usage: make release VERSION=x.y.z NOTES=notes.md"

function git(...args: string[]): { ok: boolean; out: string } {
  const result = spawnSync("git", args, { cwd: ROOT, encoding: "utf8" })
  return { ok: result.status === 0, out: result.stdout.trim() }
}

/** Run a command with its output shown; true if it passed. */
function run(command: string, ...args: string[]): boolean {
  return spawnSync(command, args, { cwd: ROOT, stdio: "inherit" }).status === 0
}

function refuse(problems: string[], outcome = "nothing was tagged"): never {
  console.error(problems.map(problem => `  ${problem}`).join("\n"))
  console.error(`release: refused; ${outcome}`)
  process.exit(1)
}

/** The tag must name exactly what make check checked, so nothing may be uncommitted. */
function uncommitted(notes: string): string[] {
  const status = git("status", "--porcelain", "--untracked-files=all").out
  if (status === "") return []
  const lines = status.split("\n").map(line => `      ${line}`)
  const hint = status.includes(relative(ROOT, notes))
    ? "; write the notes in notes.md, which git ignores, or outside the checkout"
    : ""
  return [`the tree has uncommitted changes or untracked files${hint}:\n${lines.join("\n")}`]
}

/** Problems with the notes: empty, or holding a deny-list term or a banned phrase. */
function checkNotes(notes: string): string[] {
  // Shown relative to the checkout when they're inside it; the checks run from there.
  const shown = relative(ROOT, notes).startsWith("..") ? notes : relative(ROOT, notes)
  if (readFileSync(notes, "utf8").trim() === "") return [`the notes in ${shown} are empty`]
  return [
    ...(run("node", join(SCRIPTS, "check-deny.ts"), "--file", shown)
      ? []
      : ["the notes hold a term from the deny list"]),
    ...(run("node", join(SCRIPTS, "check-banned.ts"), "--file", shown)
      ? []
      : ["the notes hold a banned phrase"]),
  ]
}

/** HEAD is the release commit make release:prepare makes, so the tag names what it checked. */
function releaseCommit(version: string): string[] {
  const subject = git("log", "-1", "--format=%s").out
  return subject === `Release ${version}`
    ? []
    : [
        `HEAD isn't the release commit of ${version} ("${subject}"); make it, or make it HEAD again, with make release:prepare VERSION=${version}`,
      ]
}

/**
 * The record holds the release, as make release:prepare stamps it, and every entry and
 * address the build has. Before v1.0.0 the record holds no release, and isn't checked.
 */
function recordIncomplete(version: string): string[] {
  const { record, problems } = parseRecord(
    JSON.parse(readFileSync(join(ROOT, "src", "data", "published.json"), "utf8")),
  )
  if (!record || problems.length > 0) return ["the record breaks its rules:", ...problems]
  if (Number(version.split(".")[0]) < 1 && record.releases.length === 0) return []
  let built: Built
  try {
    built = readBuilt(ROOT)
  } catch (error) {
    return [(error as Error).message]
  }
  const prepare = `make release:prepare VERSION=${version}`
  return [
    ...(record.releases.some(release => release.version === version)
      ? []
      : [`the record doesn't hold release ${version}; prepare it with ${prepare}`]),
    ...unrecorded(record, built).map(line => `${line}; prepare the release with ${prepare}`),
  ]
}

function tag(version: string, notesArg: string) {
  if (version === "" || notesArg === "") refuse([USAGE])
  if (!/^\d+\.\d+\.\d+$/.test(version)) refuse([`${version} isn't a version like 1.2.0 (no v)`])
  const notes = resolve(notesArg)
  if (!existsSync(notes)) refuse([`the notes file ${notesArg} doesn't exist`])

  const name = `v${version}`
  const current = readFileSync(join(ROOT, "VERSION"), "utf8").trim()
  const branch = git("symbolic-ref", "--quiet", "--short", "HEAD")
  const problems = [
    ...uncommitted(notes),
    ...(branch.out === "main"
      ? []
      : [`releases are tagged on main, not ${branch.out || "a detached HEAD"}`]),
    ...(current === version
      ? []
      : [
          `VERSION is ${current}, not ${version}; prepare the release with make release:prepare VERSION=${version}`,
        ]),
    ...releaseCommit(version),
    ...(git("rev-parse", "--quiet", "--verify", `refs/tags/${name}`).ok
      ? [`${name} already exists`]
      : []),
    ...checkNotes(notes),
  ]
  if (problems.length > 0) refuse(problems)

  console.log("release: running make check")
  if (!run("make", "check")) refuse(["make check failed"])
  const changed = uncommitted(notes)
  if (changed.length > 0) refuse(["make check changed the tree", ...changed])
  const record = recordIncomplete(version)
  if (record.length > 0) refuse(record)

  execFileSync("git", ["tag", "-a", name, "-F", notes, "--cleanup=verbatim"], {
    cwd: ROOT,
    stdio: "inherit",
  })
  console.log(
    `release: tagged ${name} at ${git("rev-parse", "--short", "HEAD").out}. Nothing was pushed;` +
      ` Matt pushes with: git push origin main ${name}`,
  )
}

function verify(name: string, out: string) {
  if (name === "" || out === "") refuse(["usage: release.ts --verify <tag> <notes>"])
  const outcome = "nothing was released"
  const current = readFileSync(join(ROOT, "VERSION"), "utf8").trim()
  const problems = [
    ...(name === `v${current}` ? [] : [`the tag ${name} doesn't match VERSION ${current}`]),
    ...releaseCommit(current),
  ]
  if (git("cat-file", "-t", `refs/tags/${name}`).out !== "tag") {
    refuse(
      [...problems, `${name} isn't an annotated tag; its message is the release notes`],
      outcome,
    )
  }
  // The message is everything after the tag object's header, byte for byte.
  const object = execFileSync("git", ["cat-file", "tag", `refs/tags/${name}`], { cwd: ROOT })
  writeFileSync(out, object.subarray(object.indexOf("\n\n") + 2))
  problems.push(...checkNotes(resolve(out)), ...recordIncomplete(current))
  if (problems.length > 0) refuse(problems, outcome)
  console.log(
    `release: ${name} matches VERSION, is annotated, and its notes pass; wrote them to ${out}`,
  )
}

const [first = "", ...rest] = process.argv.slice(2)
if (first === "--verify") verify(rest[0] ?? "", rest[1] ?? "")
else tag(first, rest[0] ?? "")
