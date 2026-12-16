// make release:prepare (scripts/release-prepare.ts), run as make runs it, in scratch sites
// (tests/release-site.ts). Where a refusal gives advice, the test follows it to the end.

import assert from "node:assert/strict"
import { execFileSync, spawn } from "node:child_process"
import { chmodSync, existsSync } from "node:fs"
import { join } from "node:path"
import { setTimeout as sleep } from "node:timers/promises"
import { test } from "node:test"
import { ENTRIES, entry, RECORD, SCRIPTS, site, START } from "./release-site.ts"

const TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/
const PAGES_WITH_THREE = "/\n/notes/three/\n/notes/two/\n/projects/one/\n"

/** A scratch site with note three written and committed, for a release to publish. */
function withThree() {
  const s = site()
  s.commit("Write three", {
    [`${ENTRIES}/three.md`]: entry("note", 3),
    "pages.txt": PAGES_WITH_THREE,
  })
  return s
}

/** The site is as the last commit left it: nothing changed, VERSION and the record too. */
function untouched(s: ReturnType<typeof site>, version = "1.0.0") {
  assert.ok(s.clean(), s.git("status", "--porcelain"))
  assert.equal(s.read("VERSION"), `${version}\n`)
}

/** The git command a refusal's advice gives, run as written. */
function follow(s: ReturnType<typeof site>, err: string, pattern: RegExp) {
  const match = pattern.exec(err)
  assert.ok(match, `no advice matching ${pattern} in:\n${err}`)
  s.git(...match[1]!.split(" ").slice(1))
}

test("a release stamps its new entry, address and confidence change, then commits", () => {
  const s = site()
  s.commit("Write three, and settle two", {
    [`${ENTRIES}/two.md`]: entry("note", 2).replace("confidence: holding", "confidence: settled"),
    [`${ENTRIES}/three.md`]: entry("note", 3),
    "pages.txt": PAGES_WITH_THREE,
  })
  const run = s.prepare("1.1.0")
  assert.equal(run.status, 0, run.err)
  assert.match(run.out, /entry 3 \(three\), published/)
  assert.match(run.out, /entry 2 \(two\), its confidence word: settled/)
  assert.match(run.out, /address \/notes\/three\//)
  assert.equal(s.read("VERSION"), "1.1.0\n")
  assert.deepEqual(s.subjects().slice(0, 2), ["Release 1.1.0", "Write three, and settle two"])
  assert.ok(s.clean())
  const record = s.record()
  assert.equal(record.releases.at(-1)!.version, "1.1.0")
  assert.match(record.releases.at(-1)!.at, TIME)
  assert.ok(Date.parse(record.releases.at(-1)!.at) > Date.parse(START.releases[0]!.at))
  assert.deepEqual(record.entries[1]!.confidence, [
    { version: "1.0.0", word: "holding" },
    { version: "1.1.0", word: "settled" },
  ])
  assert.deepEqual(record.entries[2], {
    number: 3,
    id: "three",
    published: "1.1.0",
    confidence: [{ version: "1.1.0", word: "holding" }],
  })
  assert.ok(record.addresses.includes("/notes/three/"))
  s.done()
})

test("a withdrawal is stamped at the release, and nothing else is", () => {
  const s = site()
  s.commit("Withdraw two", { [`${ENTRIES}/two.md`]: entry("note", 2, ["withdrawn: Why."]) })
  const run = s.prepare("1.1.0")
  assert.equal(run.status, 0, run.err)
  assert.match(run.out, /stamped release 1\.1\.0 at \S+\n {2}entry 2 \(two\), withdrawn\n/)
  assert.deepEqual(s.record().entries, [
    START.entries[0],
    { ...START.entries[1], withdrawn: "1.1.0" },
  ])
  s.done()
})

test("it refuses off main, a bad version, a tagged one, and uncommitted work", () => {
  const s = site()
  assert.match(s.prepare("1.1").err, /usage: make release:prepare VERSION=x\.y\.z/)
  assert.match(s.prepare("1.0.0").err, /1\.0\.0 is tagged already \(v1\.0\.0\)/)
  s.write("stray.txt", "x")
  assert.match(s.prepare("1.1.0").err, /uncommitted changes or untracked files[\s\S]*stray\.txt/)
  s.git("add", "stray.txt")
  s.git("commit", "-q", "-m", "Add a stray file")
  s.git("switch", "-q", "-c", "elsewhere")
  assert.match(s.prepare("1.1.0").err, /a release is prepared on main, not elsewhere/)
  s.git("switch", "-q", "main")
  assert.equal(s.subjects()[0], "Add a stray file")
  untouched(s)
  s.done()
})

test("the version is the next patch, minor or major release after the last tag", () => {
  const s = site()
  // Tags past 1.9 sort as numbers: 1.10.0 is the last.
  s.git("tag", "-a", "v1.9.0", "-m", "1.9.0")
  s.git("tag", "-a", "v1.10.0", "-m", "1.10.0")
  const choices =
    /make it 1\.10\.1 \(a patch\), 1\.11\.0 \(a minor release\) or 2\.0\.0 \(a major release\)/
  for (const version of ["1.9.1", "1.12.0", "1.10.2", "3.0.0", "2.0.1"]) {
    const run = s.prepare(version)
    assert.equal(run.status, 1, version)
    assert.match(
      run.err,
      new RegExp(`${version.replaceAll(".", "\\.")} isn't the next release after 1\\.10\\.0`),
    )
    assert.match(run.err, choices)
  }
  assert.match(s.prepare("1.10.0").err, /1\.10\.0 is tagged already/)
  untouched(s)
  const run = s.prepare("1.11.0")
  assert.equal(run.status, 0, run.err)
  s.done()
})

test("a patch release that would record anything is refused, and every file is put back", () => {
  const cases: [string, Record<string, string>, RegExp][] = [
    [
      "a new entry",
      { [`${ENTRIES}/three.md`]: entry("note", 3), "pages.txt": PAGES_WITH_THREE },
      /entry 3 \(three\), published/,
    ],
    [
      "a new page that isn't an entry",
      { "pages.txt": "/\n/notes/two/\n/projects/one/\n/now/\n" },
      /address \/now\//,
    ],
    [
      "a changed confidence word",
      { [`${ENTRIES}/two.md`]: entry("note", 2).replace("holding", "open") },
      /entry 2 \(two\), its confidence word: open/,
    ],
    [
      "a withdrawal",
      { [`${ENTRIES}/two.md`]: entry("note", 2, ["withdrawn: Why."]) },
      /entry 2 \(two\), withdrawn/,
    ],
  ]
  for (const [what, files, recorded] of cases) {
    const s = site()
    s.commit(what, files)
    const run = s.prepare("1.0.1")
    assert.equal(run.status, 1, what)
    assert.match(
      run.err,
      /1\.0\.1 is a patch release, which adds nothing, and this one would record:/,
    )
    assert.match(run.err, recorded, what)
    assert.match(run.err, /make it a minor release \(1\.1\.0\) instead/)
    assert.match(run.err, /every file it changed is as it was/)
    untouched(s)
    assert.deepEqual(s.record(), START)
    s.done()
  }
})

test("a patch release that records only itself is committed", () => {
  const s = site()
  s.commit("Fix a typo", {
    [`${ENTRIES}/two.md`]: entry("note", 2).replace("Text.", "Text, fixed."),
  })
  const run = s.prepare("1.0.1")
  assert.equal(run.status, 0, run.err)
  assert.match(run.out, /nothing else/)
  assert.deepEqual(
    s.record().releases.map(r => r.version),
    ["1.0.0", "1.0.1"],
  )
  s.done()
})

test("a release can't record what the build has and the record refuses", () => {
  const s = site()
  s.commit("Write three, withdrawn, and make two a project", {
    [`${ENTRIES}/three.md`]: entry("note", 3, ["withdrawn: Why."]),
    [`${ENTRIES}/two.md`]: entry("project", 2),
  })
  const run = s.prepare("1.1.0")
  assert.equal(run.status, 1)
  assert.match(run.err, /entry 2 \(two\) is a project, and the record holds its confidence words/)
  assert.match(
    run.err,
    /entry 3 \(three\) is withdrawn, and was never published; publish it in one release and withdraw it in a later one/,
  )
  untouched(s)
  s.done()
})

test("a rerun replaces its unpushed release commit, at a new time, losing nothing", () => {
  const s = withThree()
  assert.equal(s.prepare("1.1.0").status, 0)
  const first = s.record()
  // Set the release's time back, so the rerun's must differ.
  const earlier = "2026-01-20T00:00:00Z"
  s.write(
    RECORD,
    `${JSON.stringify({ ...first, releases: [START.releases[0], { version: "1.1.0", at: earlier }] }, null, 2)}\n`,
  )
  s.git("commit", "-q", "--amend", "--no-edit", "--all")
  const run = s.prepare("1.1.0")
  assert.equal(run.status, 0, run.err)
  assert.match(run.out, /replaced the release commit/)
  assert.deepEqual(s.subjects().slice(0, 3), ["Release 1.1.0", "Write three", "Release 1.0.0"])
  const second = s.record()
  assert.deepEqual(
    second.releases.map(r => r.version),
    ["1.0.0", "1.1.0"],
  )
  assert.notEqual(second.releases[1]!.at, earlier)
  assert.match(second.releases[1]!.at, TIME)
  assert.deepEqual(second.entries, first.entries)
  assert.deepEqual(second.addresses, first.addresses)
  assert.ok(s.clean())
  s.done()
})

test("a fix after the release commit goes before it, as the refusal says", () => {
  const s = withThree()
  assert.equal(s.prepare("1.1.0").status, 0)
  s.commit("Fix something after the release commit", { "fix.txt": "fixed\n" })
  const refused = s.prepare("1.1.0")
  assert.equal(refused.status, 1)
  assert.match(
    refused.err,
    /commits follow the release commit of 1\.1\.0 \(\w+\), and a fix goes before it/,
  )
  untouched(s, "1.1.0")
  follow(
    s,
    refused.err,
    /with (git rebase --onto \w+~1 \w+), and run make release:prepare VERSION=1\.1\.0 again/,
  )
  const run = s.prepare("1.1.0")
  assert.equal(run.status, 0, run.err)
  assert.deepEqual(s.subjects().slice(0, 3), [
    "Release 1.1.0",
    "Fix something after the release commit",
    "Write three",
  ])
  assert.equal(s.record().entries.filter(e => e.number === 3).length, 1)
  s.done()
})

test("a pushed release commit stays: tag it as it is", () => {
  const s = withThree()
  assert.equal(s.prepare("1.1.0").status, 0)
  s.origin()
  const refused = s.prepare("1.1.0")
  assert.equal(refused.status, 1)
  assert.match(
    refused.err,
    /Release 1\.1\.0 \(\w+\) is on origin, so it stays as it is: tag it with make release VERSION=1\.1\.0 NOTES=notes\.md, or fix it forward: commit the fix, and prepare the next release, such as make release:prepare VERSION=1\.1\.1/,
  )
  assert.doesNotMatch(refused.err, /drop|reset|rebase/)
  untouched(s, "1.1.0")
  const tagged = s.release("1.1.0", "# 1.1.0\n\nNote three.\n")
  assert.equal(tagged.status, 0, tagged.err)
  assert.match(s.git("tag", "--list", "v1.1.0"), /v1\.1\.0/)
  s.done()
})

test("a pushed release commit stays: fix it forward with the next release", () => {
  const s = withThree()
  assert.equal(s.prepare("1.1.0").status, 0)
  s.origin()
  s.commit("Fix something after the release commit", { "fix.txt": "fixed\n" })
  const refused = s.prepare("1.1.0")
  assert.equal(refused.status, 1)
  assert.match(refused.err, /is on origin, so it stays as it is: fix it forward/)
  assert.doesNotMatch(refused.err, /drop|reset|rebase|tag it/)
  const run = s.prepare("1.1.1")
  assert.equal(run.status, 0, run.err)
  assert.deepEqual(
    s.record().releases.map(r => r.version),
    ["1.0.0", "1.1.0", "1.1.1"],
  )
  const tagged = s.release("1.1.1", "# 1.1.1\n\nA fix.\n")
  assert.equal(tagged.status, 0, tagged.err)
  s.done()
})

test("pushed means on origin, asked of origin: not a backup, and a push by address counts", () => {
  const s = withThree()
  assert.equal(s.prepare("1.1.0").status, 0)
  // A backup holds the release commit, with a remote-tracking branch for it: not pushed.
  const backup = join(s.dir, "backup.git")
  execFileSync("git", ["init", "-q", "--bare", backup], { env: s.env })
  s.git("remote", "add", "backup", backup)
  s.git("push", "-q", "backup", "main")
  const run = s.prepare("1.1.0")
  assert.equal(run.status, 0, run.err)
  assert.match(run.out, /replaced the release commit/)
  // Pushed to origin's address, with no remote-tracking branch: pushed.
  const remote = join(s.dir, "origin.git")
  execFileSync("git", ["init", "-q", "--bare", remote], { env: s.env })
  s.git("remote", "add", "origin", remote)
  s.git("push", "-q", remote, "main")
  // Newer git also updates origin/main when a push names origin's address; older git
  // doesn't. Remove it, so the case holds on either: pushed, with nothing tracking it.
  s.git("update-ref", "-d", "refs/remotes/origin/main")
  assert.equal(s.git("branch", "--remotes", "--list", "origin/*"), "")
  assert.match(s.prepare("1.1.0").err, /is on origin, so it stays as it is/)
  s.done()
})

test("origin with commits this clone lacks is fetched first, as the refusal says", () => {
  const s = withThree()
  assert.equal(s.prepare("1.1.0").status, 0)
  const remote = s.origin()
  // Another clone pushes a commit this one hasn't fetched.
  const other = join(s.dir, "other")
  execFileSync("git", ["clone", "-q", remote, other], { env: s.env })
  execFileSync("git", ["commit", "-q", "--allow-empty", "-m", "Elsewhere"], {
    cwd: other,
    env: s.env,
  })
  execFileSync("git", ["push", "-q", "origin", "HEAD:refs/heads/elsewhere"], {
    cwd: other,
    env: s.env,
  })
  const refused = s.prepare("1.1.0")
  assert.match(
    refused.err,
    /origin has commits this clone lacks; fetch them with git fetch --tags origin/,
  )
  untouched(s, "1.1.0")
  follow(s, refused.err, /fetch them with (git fetch --tags origin)/)
  assert.match(s.prepare("1.1.0").err, /Release 1\.1\.0 \(\w+\) is on origin/)
  s.done()
})

test("another release prepared and not tagged is tagged, or dropped, as the refusal says", () => {
  // Tagged: then the next release goes ahead.
  let s = withThree()
  assert.equal(s.prepare("1.1.0").status, 0)
  let refused = s.prepare("1.2.0")
  assert.equal(refused.status, 1)
  assert.match(
    refused.err,
    /1\.1\.0 is prepared and not tagged: tag it with make release VERSION=1\.1\.0 NOTES=notes\.md; or drop its release commit with git reset --hard HEAD~1, and prepare the release again as the next after 1\.0\.0: 1\.0\.1, 1\.1\.0 or 2\.0\.0/,
  )
  untouched(s, "1.1.0")
  assert.equal(s.release("1.1.0", "# 1.1.0\n\nNote three.\n").status, 0)
  let run = s.prepare("1.2.0")
  assert.equal(run.status, 0, run.err)
  s.done()

  // Dropped: the release is prepared again, as one of the versions it names.
  s = withThree()
  assert.equal(s.prepare("1.1.0").status, 0)
  refused = s.prepare("1.2.0")
  follow(s, refused.err, /drop its release commit with (git reset --hard HEAD~1)/)
  untouched(s)
  run = s.prepare("2.0.0")
  assert.equal(run.status, 0, run.err)
  assert.deepEqual(
    s.record().releases.map(r => r.version),
    ["1.0.0", "2.0.0"],
  )
  s.done()

  // With commits after it: dropped, keeping them.
  s = withThree()
  assert.equal(s.prepare("1.1.0").status, 0)
  s.commit("Fix something", { "fix.txt": "fixed\n" })
  refused = s.prepare("1.2.0")
  assert.match(
    refused.err,
    /1\.1\.0 is prepared and not tagged, and commits follow its release commit/,
  )
  follow(s, refused.err, /keeping them, with (git rebase --onto \w+~1 \w+), and prepare/)
  assert.deepEqual(s.subjects().slice(0, 2), ["Fix something", "Write three"])
  untouched(s)
  run = s.prepare("1.1.0")
  assert.equal(run.status, 0, run.err)
  s.done()
})

test("a tag missing from the clone is fetched, as the refusal says", () => {
  const s = withThree()
  assert.equal(s.prepare("1.1.0").status, 0)
  assert.equal(s.release("1.1.0", "# 1.1.0\n\nNote three.\n").status, 0)
  s.origin()
  s.git("tag", "-d", "v1.1.0")
  const refused = s.prepare("1.2.0")
  assert.equal(refused.status, 1)
  assert.match(refused.err, /origin has the tag v1\.1\.0, which this clone lacks/)
  follow(s, refused.err, /fetch it with (git fetch --tags origin)/)
  const run = s.prepare("1.2.0")
  assert.equal(run.status, 0, run.err)
  s.done()
})

test("the stamped record holds all the last tag's record did, or it is put back", () => {
  const s = site()
  const edited = { ...START, releases: [{ version: "1.0.0", at: "2026-01-16T12:00:00Z" }] }
  s.commit("Edit the record", { [RECORD]: `${JSON.stringify(edited, null, 2)}\n` })
  const refused = s.prepare("1.1.0")
  assert.equal(refused.status, 1)
  assert.match(
    refused.err,
    /the stamped record lacks what v1\.0\.0's record holds, and nothing recorded is ever removed:\s+release 1\.0\.0 at 2026-01-15T12:00:00Z/,
  )
  untouched(s)
  s.git("checkout", "v1.0.0", "--", RECORD)
  s.git("commit", "-q", "-m", "Put the record back")
  const run = s.prepare("1.1.0")
  assert.equal(run.status, 0, run.err)
  s.done()
})

test("a failed check puts every file back, and a rerun after a fix commits the release", () => {
  const s = withThree()
  const failed = s.prepare("1.1.0", { STUB_CHECK: "fail" })
  assert.equal(failed.status, 1)
  assert.match(
    failed.err,
    /make check failed\. Fix the problem, commit the fix, and run make release:prepare VERSION=1\.1\.0 again/,
  )
  assert.match(failed.err, /every file it changed is as it was/)
  untouched(s)
  assert.deepEqual(s.record(), START)
  s.commit("Fix the check", { "fix.txt": "fixed\n" })
  const run = s.prepare("1.1.0")
  assert.equal(run.status, 0, run.err)
  assert.deepEqual(s.subjects().slice(0, 3), ["Release 1.1.0", "Fix the check", "Write three"])
  s.done()
})

test("a failed check on a rerun leaves the release commit as it was, to amend", () => {
  const s = withThree()
  assert.equal(s.prepare("1.1.0").status, 0)
  const release = s.head()
  s.write("broken.txt", "broken\n")
  s.git("add", "broken.txt")
  s.git("commit", "-q", "--amend", "--no-edit")
  const amended = s.head()
  const failed = s.prepare("1.1.0", { STUB_CHECK: "fail" })
  assert.equal(failed.status, 1)
  assert.match(
    failed.err,
    /the problem is in what was amended into it since: fix that, amend it with git commit --amend --no-edit --all, and run make release:prepare VERSION=1\.1\.0 again/,
  )
  assert.equal(s.head(), amended)
  untouched(s, "1.1.0")
  s.write("broken.txt", "fixed\n")
  s.git("commit", "-q", "--amend", "--no-edit", "--all")
  const run = s.prepare("1.1.0")
  assert.equal(run.status, 0, run.err)
  assert.notEqual(s.head(), release)
  assert.equal(s.subjects()[0], "Release 1.1.0")
  s.done()
})

test("a failed build puts every file back", () => {
  const s = withThree()
  const failed = s.prepare("1.1.0", { STUB_BUILD: "fail" })
  assert.equal(failed.status, 1)
  assert.match(failed.err, /make build failed/)
  assert.match(failed.err, /every file it changed is as it was/)
  untouched(s)
  s.done()
})

test("a file it can't write stops it with a message, and the rest is put back", () => {
  if (process.getuid?.() === 0) return
  const s = withThree()
  chmodSync(join(s.repo, RECORD), 0o444)
  const failed = s.prepare("1.1.0")
  assert.equal(failed.status, 1)
  assert.match(failed.err, /EACCES/)
  assert.doesNotMatch(failed.err, /\n\s+at /, "no stack trace")
  chmodSync(join(s.repo, RECORD), 0o644)
  untouched(s)
  assert.deepEqual(s.record(), START)
  s.done()
})

test("an interruption puts every file back", async () => {
  const s = withThree()
  const mark = join(s.dir, "checking")
  const child = spawn("node", [join(SCRIPTS, "release-prepare.ts"), "1.1.0"], {
    cwd: s.repo,
    env: { ...s.env, STUB_CHECK: "hang", STUB_MARK: mark },
    detached: true,
    stdio: ["ignore", "pipe", "pipe"],
  })
  let err = ""
  child.stderr.on("data", (chunk: Buffer) => (err += chunk.toString()))
  const closed = new Promise<number | null>(resolve => child.on("close", resolve))
  for (let waited = 0; !existsSync(mark); waited += 50) {
    assert.ok(waited < 20000, "the check never started")
    await sleep(50)
  }
  assert.equal(s.read("VERSION"), "1.1.0\n", "stopped while the release's changes are written")
  // Ctrl-C: the signal goes to the whole group, the command and make alike.
  process.kill(-child.pid!, "SIGINT")
  assert.equal(await closed, 1)
  assert.match(err, /stopped by SIGINT/)
  assert.match(err, /every file it changed is as it was/)
  untouched(s)
  assert.deepEqual(s.record(), START)
  s.done()
})

// Revisions

test("a revision moves into the record and leaves its note, every other byte kept", () => {
  const s = site()
  const revisedNote = entry("note", 2, ["revised: Adds a second trial."]).replace(
    "Text.",
    "Text, with a second trial.",
  )
  s.commit("Revise two", { [`${ENTRIES}/two.md`]: revisedNote })
  const run = s.prepare("1.1.0")
  assert.equal(run.status, 0, run.err)
  assert.match(run.out, /entry 2 \(two\), revised: Adds a second trial\./)
  assert.deepEqual(s.record().entries[1]!.revisions, [
    { version: "1.1.0", text: "Adds a second trial." },
  ])
  assert.equal(
    s.read(`${ENTRIES}/two.md`),
    entry("note", 2).replace("Text.", "Text, with a second trial."),
  )
  assert.match(run.out, /no published note changed since v1\.0\.0 without a revision\n$/)
  assert.ok(s.clean())
  s.done()
})

test("a revision folded over lines, a blank one among them, leaves its note whole", () => {
  const s = site()
  s.commit("Revise two", {
    [`${ENTRIES}/two.md`]: entry("note", 2, [
      "revised: >-",
      "  Adds the results",
      "",
      "  of a second trial.",
    ]),
  })
  const run = s.prepare("1.1.0")
  assert.equal(run.status, 0, run.err)
  assert.deepEqual(s.record().entries[1]!.revisions, [
    { version: "1.1.0", text: "Adds the results\nof a second trial." },
  ])
  // Nothing of it is left to run on into the reason above it.
  assert.equal(s.read(`${ENTRIES}/two.md`), entry("note", 2))
  s.done()
})

test("a revised it can't remove cleanly is refused before anything is written", () => {
  const cases: [string, string][] = [
    ["a quoted key", entry("note", 2, ['"revised": Adds a trial.'])],
    ["CRLF line endings", entry("note", 2, ["revised: Adds a trial."]).replaceAll("\n", "\r\n")],
    ["a value on unindented lines", entry("note", 2, ["revised:", "- Adds a trial."])],
  ]
  for (const [what, text] of cases) {
    const s = site()
    s.commit(`Revise two, with ${what}`, { [`${ENTRIES}/two.md`]: text })
    const run = s.prepare("1.1.0")
    assert.equal(run.status, 1, what)
    assert.match(
      run.err,
      /src\/content\/entries\/two\.md: its revised can't be removed leaving the rest as it was; write it as a line of its own/,
      what,
    )
    assert.doesNotMatch(run.err, /every file it changed/, `${what}: nothing was written`)
    untouched(s)
    assert.equal(s.read(`${ENTRIES}/two.md`), text)
    s.done()
  }
})

test("a patch release with a revision is refused, and the revision stays", () => {
  const s = site()
  s.commit("Revise two", { [`${ENTRIES}/two.md`]: entry("note", 2, ["revised: Adds a trial."]) })
  const run = s.prepare("1.0.1")
  assert.equal(run.status, 1)
  assert.match(run.err, /entry 2 \(two\), revised: Adds a trial\./)
  assert.match(s.read(`${ENTRIES}/two.md`), /^revised: Adds a trial\.$/m)
  untouched(s)
  s.done()
})

test("a failed check puts the revision back in its note", () => {
  const s = site()
  const note = entry("note", 2, ["revised: Adds a trial."])
  s.commit("Revise two", { [`${ENTRIES}/two.md`]: note })
  assert.equal(s.prepare("1.1.0", { STUB_CHECK: "fail" }).status, 1)
  assert.equal(s.read(`${ENTRIES}/two.md`), note)
  assert.deepEqual(s.record(), START)
  untouched(s)
  s.done()
})

test("a rerun keeps the revision the release commit moved out of its note", () => {
  const s = site()
  s.commit("Revise two", { [`${ENTRIES}/two.md`]: entry("note", 2, ["revised: Adds a trial."]) })
  assert.equal(s.prepare("1.1.0").status, 0)
  const run = s.prepare("1.1.0")
  assert.equal(run.status, 0, run.err)
  assert.deepEqual(s.record().entries[1]!.revisions, [{ version: "1.1.0", text: "Adds a trial." }])
  assert.match(run.out, /no published note changed since v1\.0\.0 without a revision/)
  s.done()
})

test("a note changed without a revision is listed; amended in, as the list says, it is taken", () => {
  const s = site()
  const changed = entry("note", 2).replace("Text.", "Text, changed.")
  s.commit("Change two", { [`${ENTRIES}/two.md`]: changed })
  const first = s.prepare("1.1.0")
  assert.equal(first.status, 0, first.err)
  assert.match(
    first.out,
    /these published notes changed since v1\.0\.0 without a revision:\n {2}2 \(two\)\nA correction \(a typo, punctuation, a link\) records nothing\./,
  )
  assert.ok(first.out.trimEnd().endsWith("VERSION=1.1.0 again."), first.out)
  assert.equal(s.subjects()[0], "Release 1.1.0")

  // The advice, followed: the sentence added, amended in, and the release prepared again.
  s.write(
    `${ENTRIES}/two.md`,
    changed.replace("---\n\nText", "revised: Adds a trial.\n---\n\nText"),
  )
  const amend = /amend it into the release commit with (git commit --amend --no-edit --all)/.exec(
    first.out,
  )
  assert.ok(amend)
  s.git(...amend[1]!.split(" ").slice(1))
  const run = s.prepare("1.1.0")
  assert.equal(run.status, 0, run.err)
  assert.deepEqual(s.record().entries[1]!.revisions, [{ version: "1.1.0", text: "Adds a trial." }])
  assert.equal(s.read(`${ENTRIES}/two.md`), changed)
  assert.match(run.out, /no published note changed since v1\.0\.0 without a revision/)
  assert.deepEqual(s.subjects().slice(0, 2), ["Release 1.1.0", "Change two"])

  // A new sentence amended in replaces the one the release commit moved.
  s.write(
    `${ENTRIES}/two.md`,
    changed.replace("---\n\nText", "revised: Adds two trials.\n---\n\nText"),
  )
  s.git("commit", "-q", "--amend", "--no-edit", "--all")
  assert.equal(s.prepare("1.1.0").status, 0)
  assert.deepEqual(s.record().entries[1]!.revisions, [
    { version: "1.1.0", text: "Adds two trials." },
  ])
  s.done()
})

test("a revision carried to a note withdrawn since is dropped", () => {
  const s = site()
  s.commit("Revise two", { [`${ENTRIES}/two.md`]: entry("note", 2, ["revised: Adds a trial."]) })
  assert.equal(s.prepare("1.1.0").status, 0)
  s.write(`${ENTRIES}/two.md`, entry("note", 2, ["withdrawn: Why."]))
  s.git("commit", "-q", "--amend", "--no-edit", "--all")
  const run = s.prepare("1.1.0")
  assert.equal(run.status, 0, run.err)
  assert.deepEqual(s.record().entries[1], { ...START.entries[1], withdrawn: "1.1.0" })
  s.done()
})

test("the list leaves out projects, withdrawn notes, and what the record holds", () => {
  const s = site()
  s.commit("Change one, withdraw two, and change its text", {
    [`${ENTRIES}/one.md`]: entry("project", 1).replace("Text.", "Text, changed."),
    [`${ENTRIES}/two.md`]: entry("note", 2, ["withdrawn: Why."]).replace("Text.", "Gone."),
  })
  const run = s.prepare("1.1.0")
  assert.equal(run.status, 0, run.err)
  assert.match(run.out, /no published note changed since v1\.0\.0 without a revision/)
  s.done()

  const t = site()
  t.commit("Settle two", {
    [`${ENTRIES}/two.md`]: entry("note", 2).replace("confidence: holding", "confidence: settled"),
  })
  const settled = t.prepare("1.1.0")
  assert.equal(settled.status, 0, settled.err)
  assert.match(settled.out, /no published note changed since v1\.0\.0 without a revision/)
  t.done()
})
