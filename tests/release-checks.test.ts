// make release:prepare with the real build and the real make check, where the other tests
// use a stub (tests/release-site.ts). In a copy of this checkout, made a repository with a
// tag for every release its record holds, a new note is written and the next minor release
// prepared: the record it stamps must pass every check, the tests that read the record
// among them. A run of the tests inside that check skips this one. The copy then shows the
// build refusing a record that breaks its rules, and one whose entries are all gone.

import assert from "node:assert/strict"
import { execFileSync, spawnSync } from "node:child_process"
import {
  copyFileSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { test } from "node:test"
import { parseVersion, type Published } from "../src/lib/record.ts"
import { draftsAllowed } from "../src/lib/drafts.ts"
import { entriesInTree, ENTRIES } from "../scripts/lib/entry-files.ts"

const ROOT = join(import.meta.dirname, "..")
const RECORD = "src/data/published.json"
const NESTED = "RELEASE_CHECKS_NESTED"

const skip =
  process.env[NESTED] === "1"
    ? "a run inside this test's own make check"
    : draftsAllowed(ROOT)
      ? "a release is prepared on main, and this checkout holds drafts"
      : false

/** This checkout's files as they stand, tracked or new, copied; its dependencies linked. */
function copyCheckout(to: string) {
  const files = execFileSync(
    "git",
    ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
    {
      cwd: ROOT,
      encoding: "utf8",
    },
  )
    .split("\0")
    .filter(Boolean)
  for (const file of new Set(files)) {
    const from = join(ROOT, file)
    let stat
    try {
      stat = lstatSync(from)
    } catch {
      continue // deleted in the tree, not yet in the index
    }
    mkdirSync(dirname(join(to, file)), { recursive: true })
    if (stat.isSymbolicLink()) symlinkSync(readlinkSync(from), join(to, file))
    else copyFileSync(from, join(to, file))
  }
  // Each dependency linked, so nothing the copy writes in node_modules reaches this one.
  mkdirSync(join(to, "node_modules"))
  for (const name of readdirSync(join(ROOT, "node_modules"))) {
    if (name.startsWith(".") && name !== ".bin") continue
    symlinkSync(join(ROOT, "node_modules", name), join(to, "node_modules", name))
  }
}

test("release:prepare's real make check passes on the record it stamps", { skip }, () => {
  const dir = mkdtempSync(join(tmpdir(), "release-checks-"))
  const repo = join(dir, "repo")
  try {
    copyCheckout(repo)
    // A made-up term, in no file of the site.
    writeFileSync(join(dir, "terms.txt"), "# made-up terms\nqzxvj\n")
    // Without the test runner's context, the nested make test runs every file but this one.
    const { NODE_TEST_CONTEXT: _context, ...outside } = process.env
    const env = {
      ...outside,
      [NESTED]: "1",
      DENYLIST: join(dir, "terms.txt"),
      GIT_CONFIG_GLOBAL: "/dev/null",
      GIT_CONFIG_NOSYSTEM: "1",
      GIT_AUTHOR_NAME: "Test",
      GIT_AUTHOR_EMAIL: "test@example.com",
      GIT_COMMITTER_NAME: "Test",
      GIT_COMMITTER_EMAIL: "test@example.com",
    }
    const git = (...args: string[]) =>
      execFileSync("git", args, { cwd: repo, env, encoding: "utf8", stdio: "pipe" }).trim()
    git("init", "-q", "-b", "main")
    git("add", "-A")
    git("commit", "-q", "-m", "Copy the checkout")
    const record = JSON.parse(readFileSync(join(repo, RECORD), "utf8")) as Published
    for (const { version } of record.releases) git("tag", "-a", `v${version}`, "-m", version)

    // A new note, and the next minor release to publish it.
    const number = Math.max(0, ...entriesInTree(repo).map(e => e.number)) + 1
    writeFileSync(
      join(repo, ENTRIES, "a-release-check.md"),
      [
        "---",
        "kind: note",
        `number: ${number}`,
        "title: A release check",
        "summary: A note written by the release check, in its copy of the site.",
        "confidence: open",
        "reason: It exists only in the copy the check makes.",
        "connects: []",
        "---",
        "",
        "Text in a row with an empty margin.",
        "",
      ].join("\n"),
    )
    git("add", "-A")
    git("commit", "-q", "-m", "Write a note")
    const [major, minor] = parseVersion(record.releases.at(-1)!.version)!
    const version = `${major}.${minor + 1}.0`

    const run = spawnSync("node", [join(repo, "scripts", "release-prepare.ts"), version], {
      cwd: repo,
      env,
      encoding: "utf8",
      maxBuffer: 1 << 26,
    })
    assert.equal(run.status, 0, `${run.stdout.slice(-4000)}\n${run.stderr.slice(-4000)}`)
    assert.doesNotMatch(run.stderr, /called recursively/, "the nested tests ran")
    assert.equal(git("log", "-1", "--format=%s"), `Release ${version}`)
    const stamped = JSON.parse(readFileSync(join(repo, RECORD), "utf8")) as Published
    assert.equal(stamped.releases.at(-1)!.version, version)
    assert.deepEqual(
      stamped.entries.find(e => e.number === number),
      {
        number,
        id: "a-release-check",
        published: version,
        confidence: [{ version, word: "open" }],
      },
    )

    // The build refuses a record that breaks its rules.
    const broken = { ...stamped, releases: [...stamped.releases].reverse() }
    writeFileSync(join(repo, RECORD), `${JSON.stringify(broken, null, 2)}\n`)
    const build = spawnSync("make", ["build"], { cwd: repo, env, encoding: "utf8" })
    assert.notEqual(build.status, 0)
    assert.match(
      `${build.stdout}${build.stderr}`,
      /The record \(src\/data\/published\.json\) breaks its rules:\n\s+release \S+ follows \S+; releases rise in version/,
    )

    // With every entry file gone, the record is still checked: its entries are missed.
    writeFileSync(join(repo, RECORD), `${JSON.stringify(stamped, null, 2)}\n`)
    rmSync(join(repo, ENTRIES), { recursive: true })
    const empty = spawnSync("make", ["build"], { cwd: repo, env, encoding: "utf8" })
    assert.notEqual(empty.status, 0)
    assert.match(`${empty.stdout}${empty.stderr}`, /entry 1 \(\S+\) was published and is gone/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
