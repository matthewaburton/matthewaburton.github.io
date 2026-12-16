// make release and the release workflow's check (scripts/release.ts), run in scratch sites
// (tests/release-site.ts) after make release:prepare: what each refuses, where its advice
// leads, and that the workflow's shallow checkout of a tag reaches the same answer as the
// checkout that made it.

import assert from "node:assert/strict"
import { execFileSync, spawnSync } from "node:child_process"
import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"
import { ENTRIES, entry, RECORD, SCRIPTS, site } from "./release-site.ts"

type Site = ReturnType<typeof site>

const PAGES_WITH_THREE = "/\n/notes/three/\n/notes/two/\n/projects/one/\n"
const NOTES = "# 1.1.0\n\n- Entry 3 (3) is new.\n"
/** A phrase the banned-phrase check refuses: the list's first. */
const BANNED = readFileSync(join(SCRIPTS, "banned-phrases.txt"), "utf8")
  .split("\n")
  .find(line => line.trim() !== "" && !line.startsWith("#"))!

/** A scratch site where note three is written and prepared as 1.1.0. */
function prepared() {
  const s = site()
  s.commit("Write three", {
    [`${ENTRIES}/three.md`]: entry("note", 3),
    "pages.txt": PAGES_WITH_THREE,
  })
  const run = s.prepare("1.1.0")
  assert.equal(run.status, 0, run.err)
  return s
}

const tags = (s: Site) => s.git("tag", "--list").split("\n").filter(Boolean)
const make = (s: Site, target: string, cwd = s.repo) => {
  const run = spawnSync("make", [target], { cwd, env: s.env, encoding: "utf8" })
  assert.equal(run.status, 0, run.stderr)
}

/** The git or make command a refusal's advice gives, run as written. */
function follow(s: Site, err: string, pattern: RegExp) {
  const match = pattern.exec(err)
  assert.ok(match, `no advice matching ${pattern} in:\n${err}`)
  const [command, ...args] = match[1]!.split(" ")
  if (command === "git") s.git(...args)
  else {
    const run = s.prepare(args.find(a => a.startsWith("VERSION="))!.slice("VERSION=".length))
    assert.equal(run.status, 0, run.err)
  }
}

test("make release tags the prepared release with its notes, and pushes nothing", () => {
  const s = prepared()
  const run = s.release("1.1.0", NOTES)
  assert.equal(run.status, 0, run.err)
  assert.match(run.out, /tagged v1\.1\.0 at \w+\. Nothing was pushed/)
  assert.deepEqual(tags(s), ["v1.0.0", "v1.1.0"])
  assert.equal(s.git("cat-file", "-t", "v1.1.0"), "tag")
  const object = s.git("cat-file", "tag", "v1.1.0")
  assert.equal(`${object.slice(object.indexOf("\n\n") + 2)}\n`, NOTES)
  s.done()
})

test("make release refuses notes that are missing, empty, or hold a denied term or phrase", () => {
  const s = prepared()
  assert.match(
    s.run("release.ts", ["1.1.0", join(s.dir, "absent.md")]).err,
    /the notes file \S+absent\.md doesn't exist/,
  )
  assert.match(s.release("1.1.0", "\n  \n").err, /the notes in \S+ are empty/)
  assert.match(
    s.release("1.1.0", "# 1.1.0\n\nA zebra.\n").err,
    /the notes hold a term from the deny list/,
  )
  assert.match(
    s.release("1.1.0", `# 1.1.0\n\nA ${BANNED} site.\n`).err,
    /the notes hold a banned phrase/,
  )
  assert.deepEqual(tags(s), ["v1.0.0"])
  s.done()
})

test("make release refuses off main, with uncommitted work, and when the tag exists", () => {
  const s = prepared()
  s.write("stray.txt", "x")
  assert.match(
    s.release("1.1.0", NOTES).err,
    /uncommitted changes or untracked files:\n\s+\?\? stray\.txt/,
  )
  s.git("clean", "-q", "-f")
  s.git("switch", "-q", "-c", "elsewhere")
  assert.match(s.release("1.1.0", NOTES).err, /releases are tagged on main, not elsewhere/)
  s.git("switch", "-q", "main")
  assert.equal(s.release("1.1.0", NOTES).status, 0)
  assert.match(s.release("1.1.0", NOTES).err, /v1\.1\.0 already exists/)
  s.done()
})

test("make release tags only the release commit, and its advice leads back to it", () => {
  const s = prepared()
  s.commit("Fix something after the release commit", { "fix.txt": "fixed\n" })
  let refused = s.release("1.1.0", NOTES)
  assert.equal(refused.status, 1)
  assert.match(
    refused.err,
    /HEAD isn't the release commit of 1\.1\.0 \("Fix something after the release commit"\); make it, or make it HEAD again, with make release:prepare VERSION=1\.1\.0/,
  )
  // release:prepare, in turn, says how: the fix goes before the release commit.
  refused = s.prepare("1.1.0")
  follow(s, refused.err, /with (git rebase --onto \w+~1 \w+)/)
  follow(s, "make release:prepare VERSION=1.1.0", /(make release:prepare VERSION=1\.1\.0)/)
  const run = s.release("1.1.0", NOTES)
  assert.equal(run.status, 0, run.err)
  assert.deepEqual(s.subjects().slice(0, 2), [
    "Release 1.1.0",
    "Fix something after the release commit",
  ])
  s.done()
})

test("make release refuses a VERSION or record the release wasn't prepared with", () => {
  let s = prepared()
  const other = s.release("1.2.0", NOTES)
  assert.match(
    other.err,
    /VERSION is 1\.1\.0, not 1\.2\.0; prepare the release with make release:prepare VERSION=1\.2\.0/,
  )
  assert.match(other.err, /HEAD isn't the release commit of 1\.2\.0 \("Release 1\.1\.0"\)/)
  s.done()

  // A release commit made by hand, which the record doesn't hold.
  s = site()
  s.commit("Release 1.1.0", { VERSION: "1.1.0\n" })
  make(s, "build")
  const run = s.release("1.1.0", NOTES)
  assert.equal(run.status, 1)
  assert.match(
    run.err,
    /the record doesn't hold release 1\.1\.0; prepare it with make release:prepare VERSION=1\.1\.0/,
  )
  s.done()
})

test("make release refuses what the build has and the record lacks, until it is prepared", () => {
  const s = prepared()
  s.write(`${ENTRIES}/four.md`, entry("note", 4))
  s.write("pages.txt", `${PAGES_WITH_THREE}/notes/four/\n`)
  s.git("add", "-A")
  s.git("commit", "-q", "--amend", "--no-edit")
  const refused = s.release("1.1.0", NOTES)
  assert.equal(refused.status, 1)
  assert.match(
    refused.err,
    /entry 4 \(four\) isn't recorded; prepare the release with make release:prepare VERSION=1\.1\.0\n[\s\S]*address \/notes\/four\/ isn't recorded/,
  )
  follow(s, refused.err, /prepare the release with (make release:prepare VERSION=1\.1\.0)/)
  const run = s.release("1.1.0", NOTES)
  assert.equal(run.status, 0, run.err)
  s.done()
})

test("before 1.0.0 the record goes unchecked only while it holds no release", () => {
  let s = site()
  s.commit("Release 0.9.0", { VERSION: "0.9.0\n" })
  make(s, "build")
  assert.match(
    s.release("0.9.0", "# 0.9.0\n\nEarly.\n").err,
    /the record doesn't hold release 0\.9\.0/,
  )
  s.done()

  s = site()
  s.commit("Release 0.9.0", {
    VERSION: "0.9.0\n",
    [RECORD]: `${JSON.stringify({ releases: [], entries: [], addresses: [] }, null, 2)}\n`,
  })
  make(s, "build")
  const run = s.release("0.9.0", "# 0.9.0\n\nEarly.\n")
  assert.equal(run.status, 0, run.err)
  s.done()
})

/**
 * A shallow clone of a tag, as the release workflow checks it out: depth 1, the tag fetched
 * on its own, and built. Then the workflow's check, release.ts --verify.
 */
function verifyShallow(s: Site, tag: string) {
  const clone = join(s.dir, `shallow-${tag}`)
  execFileSync("git", ["clone", "-q", "--depth", "1", "--branch", tag, `file://${s.repo}`, clone], {
    env: s.env,
    stdio: "pipe",
  })
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: clone, env: s.env, encoding: "utf8", stdio: "pipe" }).trim()
  git("fetch", "-q", "--force", "origin", `refs/tags/${tag}:refs/tags/${tag}`)
  assert.equal(git("rev-parse", "--is-shallow-repository"), "true")
  assert.equal(git("rev-list", "--count", "HEAD"), "1")
  make(s, "build", clone)
  return s.run("release.ts", ["--verify", tag, join(s.dir, `${tag}-shallow.md`)], {}, clone)
}

/** --verify in the checkout that made the tag, at the tag, built. */
function verifyHere(s: Site, tag: string) {
  make(s, "build")
  return s.run("release.ts", ["--verify", tag, join(s.dir, `${tag}-here.md`)])
}

test("--verify passes what make release tagged, in a shallow clone too, and writes its notes", () => {
  const s = prepared()
  assert.equal(s.release("1.1.0", NOTES).status, 0)
  for (const run of [verifyHere(s, "v1.1.0"), verifyShallow(s, "v1.1.0")]) {
    assert.equal(run.status, 0, run.err)
    assert.match(run.out, /v1\.1\.0 matches VERSION, is annotated, and its notes pass/)
  }
  assert.equal(readFileSync(join(s.dir, "v1.1.0-shallow.md"), "utf8"), NOTES)
  s.done()
})

test("--verify refuses each tag make release would refuse, and a shallow clone agrees", () => {
  const notesFile = (s: Site, text: string) => {
    const path = join(s.dir, "tag-notes.md")
    writeFileSync(path, text)
    return path
  }
  /** Tag by hand, as if make release were skipped, and check the tag both ways. */
  const cases: [string, (s: Site) => void, RegExp][] = [
    [
      "a lightweight tag",
      s => s.git("tag", "v1.1.0"),
      /v1\.1\.0 isn't an annotated tag; its message is the release notes/,
    ],
    [
      "a tag that doesn't match VERSION",
      s => {
        s.commit("Release 1.2.0", { "fix.txt": "fixed\n" })
        s.git("tag", "-a", "v1.2.0", "-F", notesFile(s, NOTES))
      },
      /the tag v1\.2\.0 doesn't match VERSION 1\.1\.0/,
    ],
    [
      "a tag on a commit after the release commit",
      s => {
        s.commit("Fix something", { "fix.txt": "fixed\n" })
        s.git("tag", "-a", "v1.1.0", "-F", notesFile(s, NOTES))
      },
      /HEAD isn't the release commit of 1\.1\.0 \("Fix something"\)/,
    ],
    [
      "notes with a term from the deny list",
      s => s.git("tag", "-a", "v1.1.0", "-F", notesFile(s, "# 1.1.0\n\nA zebra.\n")),
      /the notes hold a term from the deny list/,
    ],
    [
      "notes with a banned phrase",
      s => s.git("tag", "-a", "v1.1.0", "-F", notesFile(s, `# 1.1.0\n\nA ${BANNED} site.\n`)),
      /the notes hold a banned phrase/,
    ],
    [
      "empty notes",
      s => s.git("tag", "-a", "v1.1.0", "--cleanup=verbatim", "-F", notesFile(s, "\n")),
      /the notes in \S+ are empty/,
    ],
    [
      "a release the record doesn't hold",
      s => {
        s.git("reset", "-q", "--hard", "HEAD~1")
        s.commit("Release 1.1.0", { VERSION: "1.1.0\n" })
        s.git("tag", "-a", "v1.1.0", "-F", notesFile(s, NOTES))
      },
      /the record doesn't hold release 1\.1\.0/,
    ],
    [
      "an entry the record lacks",
      s => {
        s.write(`${ENTRIES}/four.md`, entry("note", 4))
        s.git("add", "-A")
        s.git("commit", "-q", "--amend", "--no-edit")
        s.git("tag", "-a", "v1.1.0", "-F", notesFile(s, NOTES))
      },
      /entry 4 \(four\) isn't recorded/,
    ],
  ]
  for (const [what, tagIt, problem] of cases) {
    const s = prepared()
    tagIt(s)
    const tag = tags(s).find(t => t !== "v1.0.0")!
    for (const [where, run] of [
      ["here", verifyHere(s, tag)],
      ["in a shallow clone", verifyShallow(s, tag)],
    ] as const) {
      assert.equal(run.status, 1, `${what}, ${where}`)
      assert.match(run.err, problem, `${what}, ${where}`)
      assert.match(run.err, /release: refused; nothing was released/, `${what}, ${where}`)
    }
    s.done()
  }
})

// The record against the build, the version and the notes

/** A scratch site where entry 2 changes from holding to settled, prepared as 1.1.0. */
function settled() {
  const s = site()
  s.commit("Settle two", {
    [`${ENTRIES}/two.md`]: entry("note", 2).replace("confidence: holding", "confidence: settled"),
  })
  const run = s.prepare("1.1.0")
  assert.equal(run.status, 0, run.err)
  return s
}

const NAMED = [
  "# Notes",
  "",
  "- Entry 2 (2) moved from holding to",
  "  _settled_ after a second trial.",
  "",
].join("\n")

const UNNAMED = ["# Notes", "", "- Entry 2 (2) changed.", "- It is now settled.", ""].join("\n")

/** Amend files into the release commit, as a hand edit after release:prepare would be. */
function amend(s: Site, files: Record<string, string>) {
  for (const [path, text] of Object.entries(files)) s.write(path, text)
  s.git("add", "-A")
  s.git("commit", "-q", "--amend", "--no-edit")
}

const SETTLED = entry("note", 2).replace("confidence: holding", "confidence: settled")
const withRelease = (s: Site, version: string, at: string) =>
  `${JSON.stringify({ ...s.record(), releases: [...s.record().releases, { version, at }] }, null, 2)}\n`

/** Each disagreement after release:prepare: how to make it, and what make release says. */
const DISAGREEMENTS: [string, () => Site, string, RegExp][] = [
  [
    "a confidence change the notes don't name",
    settled,
    UNNAMED,
    /the notes don't name the confidence change of entry 2 \(two\) to settled: one item must hold "\(2\)" and the word/,
  ],
  [
    "a note that still carries revised",
    () => {
      const s = settled()
      amend(s, {
        [`${ENTRIES}/two.md`]: SETTLED.replace(
          "---\n\nText.",
          "revised: Adds a trial.\n---\n\nText.",
        ),
      })
      return s
    },
    NAMED,
    /entry 2 \(two\) still carries revised; make release:prepare VERSION=1\.1\.0 moves it into the record/,
  ],
  [
    "a confidence word the record's latest doesn't match",
    () => {
      const s = settled()
      amend(s, { [`${ENTRIES}/two.md`]: entry("note", 2).replace("holding", "open") })
      return s
    },
    NAMED,
    /entry 2 \(two\)'s confidence word is open, and the record's latest is settled/,
  ],
  [
    "a withdrawal the record doesn't hold",
    () => {
      const s = settled()
      amend(s, { [`${ENTRIES}/one.md`]: entry("project", 1, ["withdrawn: Why."]) })
      return s
    },
    NAMED,
    /entry 1 \(one\) is withdrawn, and the record says it isn't/,
  ],
  [
    "a release that isn't the record's latest",
    () => {
      const s = settled()
      amend(s, { [RECORD]: withRelease(s, "1.2.0", "2099-01-01T00:00:00Z") })
      return s
    },
    NAMED,
    /1\.1\.0 isn't the record's latest release, 1\.2\.0/,
  ],
  [
    "a patch release at which an entry records something",
    () => {
      const s = site()
      const run = s.prepare("1.0.1")
      assert.equal(run.status, 0, run.err)
      const record = s.record()
      record.entries[1] = { ...record.entries[1]!, withdrawn: "1.0.1" }
      amend(s, {
        [RECORD]: `${JSON.stringify(record, null, 2)}\n`,
        [`${ENTRIES}/two.md`]: entry("note", 2, ["withdrawn: Why."]),
      })
      return s
    },
    "# 1.0.1\n\nA fix.\n",
    /1\.0\.1 is a patch release, which adds nothing, and records its withdrawal for entry 2 \(two\); make it a minor release/,
  ],
]

test("make release tags a prepared release whose notes name its confidence change", () => {
  const s = settled()
  const run = s.release("1.1.0", NAMED)
  assert.equal(run.status, 0, run.err)
  assert.deepEqual(tags(s), ["v1.0.0", "v1.1.0"])
  s.done()
})

test("make release refuses each disagreement of the record, the build and the notes", () => {
  for (const [what, disagree, notes, problem] of DISAGREEMENTS) {
    const s = disagree()
    const version = s.read("VERSION").trim()
    const run = s.release(version, notes)
    assert.equal(run.status, 1, what)
    assert.match(run.err, problem, what)
    assert.deepEqual(tags(s), ["v1.0.0"], what)
    s.done()
  }
})

test("--verify refuses each disagreement make release refuses, and a shallow clone agrees", () => {
  for (const [what, disagree, notes, problem] of DISAGREEMENTS) {
    const s = disagree()
    const version = s.read("VERSION").trim()
    // Tagged by hand, as if make release had been skipped.
    const file = join(s.dir, "tag-notes.md")
    writeFileSync(file, notes)
    s.git("tag", "-a", `v${version}`, "-F", file, "--cleanup=verbatim")
    for (const [where, run] of [
      ["here", verifyHere(s, `v${version}`)],
      ["in a shallow clone", verifyShallow(s, `v${version}`)],
    ] as const) {
      assert.equal(run.status, 1, `${what}, ${where}`)
      assert.match(run.err, problem, `${what}, ${where}`)
      assert.match(run.err, /release: refused; nothing was released/, `${what}, ${where}`)
    }
    s.done()
  }
})
