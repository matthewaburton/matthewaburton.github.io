// The drafts commands (make entry:new, entry:publish, entry:renumber and drafts:sync), run
// as make runs them, in scratch repositories with a main and a drafts branch. No tracked
// file carries the draft marker: every draft here is written to a temporary directory.

import assert from "node:assert/strict"
import { execFileSync, spawnSync } from "node:child_process"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"

const SCRIPTS = join(import.meta.dirname, "..", "scripts")
const ENTRIES = "src/content/entries"

const env = {
  ...process.env,
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_AUTHOR_NAME: "Test",
  GIT_AUTHOR_EMAIL: "test@example.com",
  GIT_COMMITTER_NAME: "Test",
  GIT_COMMITTER_EMAIL: "test@example.com",
}

interface Fields {
  number: number
  title?: string
  kind?: string
  connects?: number[]
  draft?: boolean
  body?: string
}

/** An entry file as the site writes one. */
function entry(fields: Fields) {
  const { number, kind = "note", connects = [], draft = false, body = "" } = fields
  return [
    "---",
    `kind: ${kind}`,
    `number: ${number}`,
    `title: ${fields.title ?? `Entry ${number}`}`,
    "summary: A summary.",
    "confidence: open",
    "reason: A reason.",
    `connects: [${connects.join(", ")}]`,
    ...(draft ? ["draft: true"] : []),
    "---",
    "",
    body,
  ].join("\n")
}

/** A scratch site with entries 1 and 2 on main, and a drafts branch made from it. */
function site() {
  const dir = mkdtempSync(join(tmpdir(), "drafts-commands-"))
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: dir, env, encoding: "utf8", stdio: "pipe" }).trim()
  git("init", "-q", "-b", "main")
  mkdirSync(join(dir, ENTRIES), { recursive: true })
  const s = {
    dir,
    git,
    path: (name: string) => join(dir, ENTRIES, `${name}.md`),
    write(name: string, text: string) {
      writeFileSync(s.path(name), text)
    },
    read: (name: string) => readFileSync(s.path(name), "utf8"),
    exists: (name: string) => existsSync(s.path(name)),
    /** Write these entries and commit them. */
    commit(message: string, files: Record<string, string>) {
      for (const [name, text] of Object.entries(files)) s.write(name, text)
      git("add", "-A")
      git("commit", "-q", "-m", message)
    },
    run(script: string, ...args: string[]) {
      const result = spawnSync("node", [join(SCRIPTS, script), ...args], {
        cwd: dir,
        env,
        encoding: "utf8",
      })
      return { ok: result.status === 0, out: result.stdout, err: result.stderr }
    },
  }
  s.commit("Start", { one: entry({ number: 1 }), two: entry({ number: 2, connects: [1] }) })
  git("branch", "drafts")
  return s
}

const refused = (result: { ok: boolean; err: string }, pattern: RegExp) => {
  assert.equal(result.ok, false, "expected a refusal")
  assert.match(result.err, pattern)
  assert.match(result.err, /refused; nothing was changed/)
}

// entry:new

test("entry:new starts a draft on the drafts branch only", () => {
  const s = site()
  refused(s.run("entry-new.ts", "note", "A note"), /this checkout is on main/)
  assert.equal(s.exists("a-note"), false)
})

test("entry:new takes the next free number, above drafts and main", () => {
  const s = site()
  s.git("switch", "-q", "main")
  s.commit("Add three", { three: entry({ number: 3 }) })
  s.git("switch", "-q", "drafts")
  s.commit("Draft four", { four: entry({ number: 4, draft: true }) })

  const result = s.run("entry-new.ts", "note", "Measure a color where it's drawn")
  assert.ok(result.ok, result.err)
  assert.match(result.out, /measure-a-color-where-its-drawn\.md, entry 5, as a draft/)
  const text = s.read("measure-a-color-where-its-drawn")
  assert.match(text, /^---\nkind: note\nnumber: 5\ntitle: Measure a color where it's drawn\n/)
  assert.match(text, /\nconfidence: open\nreason: \(to write\)\nconnects: \[\]\ndraft: true\n---\n/)
  assert.match(text, /## problem\n\n\(to write\)\n\n## therefore/)
})

test("entry:new lays out each kind, and quotes a title YAML would misread", () => {
  const s = site()
  s.git("switch", "-q", "drafts")
  assert.ok(s.run("entry-new.ts", "project", "A project: with a colon").ok)
  const project = s.read("a-project-with-a-colon")
  assert.match(project, /title: "A project: with a colon"\n/)
  assert.match(project, /repository: https:\/\/github\.com\/\(to-write\)\n/)
  assert.doesNotMatch(project, /confidence/)
  assert.match(project, /## approach/)

  assert.ok(s.run("entry-new.ts", "lab", "A lab entry").ok)
  const lab = s.read("a-lab-entry")
  assert.match(lab, /confidence: open\nconnects: \[\]\ndraft: true\n---\n$/)
})

test("entry:new refuses an unknown kind, no title, and a name in use", () => {
  const s = site()
  s.git("switch", "-q", "drafts")
  refused(s.run("entry-new.ts", "essay", "An essay"), /KIND is note, project or lab/)
  refused(s.run("entry-new.ts", "note", "  "), /give the entry a TITLE/)
  refused(s.run("entry-new.ts", "note", "One"), /an entry named one exists already/)
})

// entry:publish

/** A site with drafts 3 and 4 on the drafts branch, 4 referring to 3. */
function withDrafts() {
  const s = site()
  s.git("switch", "-q", "drafts")
  s.commit("Draft three and four", {
    three: entry({ number: 3, draft: true, connects: [1] }),
    four: entry({ number: 4, draft: true, connects: [3], body: "See [](/3/).\n" }),
  })
  s.git("switch", "-q", "main")
  return s
}

test("entry:publish copies a draft onto main without its marker, uncommitted", () => {
  const s = withDrafts()
  const result = s.run("entry-publish.ts", "three")
  assert.ok(result.ok, result.err)
  assert.equal(s.read("three"), entry({ number: 3, connects: [1] }))
  assert.equal(s.git("status", "--porcelain"), `?? ${ENTRIES}/three.md`)
})

test("entry:publish runs on main only", () => {
  const s = withDrafts()
  s.git("switch", "-q", "drafts")
  refused(s.run("entry-publish.ts", "three"), /this checkout is on drafts/)
})

test("entry:publish refuses a gap, naming the draft still waiting", () => {
  const s = withDrafts()
  refused(
    s.run("entry-publish.ts", "four"),
    /entry 3, three, is still a draft: publish it too, or renumber/,
  )
  assert.equal(s.exists("four"), false)
  assert.ok(s.run("entry-publish.ts", "three four").ok)
  assert.ok(s.exists("three") && s.exists("four"))
})

test("entry:publish says to renumber when no draft holds the missing number", () => {
  const s = site()
  s.git("switch", "-q", "drafts")
  s.commit("Draft five", { five: entry({ number: 5, draft: true }) })
  s.git("switch", "-q", "main")
  refused(
    s.run("entry-publish.ts", "five"),
    /no entry or draft has number 3: renumber the drafts with make entry:renumber/,
  )
})

test("entry:publish refuses a reference to a draft it isn't publishing", () => {
  const s = site()
  s.git("switch", "-q", "drafts")
  s.commit("Draft three and four", {
    three: entry({ number: 3, draft: true, body: "See [](/4/).\n", connects: [4] }),
    four: entry({ number: 4, draft: true }),
  })
  s.git("switch", "-q", "main")
  refused(
    s.run("entry-publish.ts", "three"),
    /three refers to entry 4, four, a draft not being published/,
  )
})

test("entry:publish refuses a placeholder, a published name and a number main has", () => {
  const s = site()
  s.git("switch", "-q", "drafts")
  s.commit("Drafts", {
    three: entry({ number: 3, draft: true, body: "(to write)\n" }),
    other: entry({ number: 2, draft: true }),
  })
  s.git("switch", "-q", "main")
  refused(s.run("entry-publish.ts", "three"), /three still holds "\(to write\)"/)
  refused(s.run("entry-publish.ts", "one"), /one is on main already/)
  refused(s.run("entry-publish.ts", "missing"), /missing isn't on the drafts branch/)
  refused(s.run("entry-publish.ts", "other"), /other has number 2, which two has on main/)
})

// entry:renumber

test("entry:renumber swaps drafts and every reference to them, and nothing else", () => {
  const s = withDrafts()
  s.git("switch", "-q", "drafts")
  const published = s.read("two")
  const result = s.run("entry-renumber.ts", "3=4 4=3")
  assert.ok(result.ok, result.err)
  assert.equal(s.read("three"), entry({ number: 4, title: "Entry 3", draft: true, connects: [1] }))
  assert.equal(
    s.read("four"),
    entry({ number: 3, title: "Entry 4", draft: true, connects: [4], body: "See [](/4/).\n" }),
  )
  assert.equal(s.read("two"), published)
})

test("entry:renumber never touches a published number", () => {
  const s = withDrafts()
  s.git("switch", "-q", "drafts")
  refused(s.run("entry-renumber.ts", "1=9"), /no draft has number 1; one has it/)
  refused(s.run("entry-renumber.ts", "3=2"), /2 is two's, a published number/)
  refused(s.run("entry-renumber.ts", "3=4"), /four has number 4; move it too/)
  s.git("switch", "-q", "main")
  refused(s.run("entry-renumber.ts", "3=5"), /this checkout is on main/)
})

test("entry:renumber moves a draft off a number an entry added on main took", () => {
  const s = withDrafts()
  s.commit("Add three on main", { "on-main": entry({ number: 3 }) })
  s.git("switch", "-q", "drafts")
  s.git("merge", "-q", "--no-edit", "main")
  const result = s.run("entry-renumber.ts", "4=5 3=4")
  assert.ok(result.ok, result.err)
  assert.equal(s.read("three"), entry({ number: 4, title: "Entry 3", draft: true, connects: [1] }))
  assert.equal(
    s.read("four"),
    entry({ number: 5, title: "Entry 4", draft: true, connects: [4], body: "See [](/4/).\n" }),
  )
  assert.equal(s.read("on-main"), entry({ number: 3 }))
  assert.match(result.out, /3 is also on-main's/)
})

// drafts:sync

test("drafts:sync merges main after a publish, taking the published entry", () => {
  const s = withDrafts()
  assert.ok(s.run("entry-publish.ts", "three").ok)
  s.git("add", "-A")
  s.git("commit", "-q", "-m", "Publish three")
  s.git("switch", "-q", "drafts")

  const result = s.run("drafts-sync.ts")
  assert.ok(result.ok, result.err)
  assert.match(result.out, /three\.md: main's version, as published/)
  assert.equal(s.read("three"), entry({ number: 3, connects: [1] }))
  assert.match(s.read("four"), /draft: true/)
  assert.equal(s.git("status", "--porcelain"), "")

  s.git("switch", "-q", "main")
  s.commit("Correct one", { one: entry({ number: 1, body: "Corrected.\n" }) })
  s.git("switch", "-q", "drafts")
  assert.ok(s.run("drafts-sync.ts").ok, "the next merge is clean")
})

test("drafts:sync stops on an entry changed on drafts after it was published", () => {
  const s = withDrafts()
  assert.ok(s.run("entry-publish.ts", "three").ok)
  s.git("add", "-A")
  s.git("commit", "-q", "-m", "Publish three")
  s.git("switch", "-q", "drafts")
  s.commit("Edit three", {
    three: entry({ number: 3, draft: true, connects: [1], body: "New.\n" }),
  })

  const result = s.run("drafts-sync.ts")
  assert.equal(result.ok, false)
  assert.match(result.err, /three\.md changed on drafts after it was published/)
  assert.match(result.err, /the merge is stopped/)
  assert.match(s.git("status", "--porcelain"), /^AA .*three\.md$/m)
})

test("drafts:sync waits while main ends at a release commit with no tag", () => {
  const s = withDrafts()
  s.git("switch", "-q", "main")
  s.git("commit", "-q", "--allow-empty", "-m", "Release 1.1.0")
  s.git("switch", "-q", "drafts")
  refused(
    s.run("drafts-sync.ts"),
    /main ends at Release 1\.1\.0, which isn't tagged yet and may still be replaced; tag it on main with make release VERSION=1\.1\.0 NOTES=notes\.md, then run make drafts:sync again/,
  )
  s.git("tag", "-a", "v1.1.0", "-m", "1.1.0", "main")
  const result = s.run("drafts-sync.ts")
  assert.ok(result.ok, result.err)
})

test("drafts:sync runs on drafts only, with nothing uncommitted", () => {
  const s = withDrafts()
  refused(s.run("drafts-sync.ts"), /this checkout is on main/)
  s.git("switch", "-q", "drafts")
  s.write("three", entry({ number: 3, draft: true, body: "Unsaved.\n" }))
  refused(s.run("drafts-sync.ts"), /uncommitted changes/)
})
