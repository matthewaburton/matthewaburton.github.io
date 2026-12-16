// The pre-push check (scripts/check-push.ts), run as git runs the hook, against scratch
// repositories pushing to scratch remotes: origin, the public one, and backup, the private
// one drafts go to. The terms are made up.

import assert from "node:assert/strict"
import { execFileSync, spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { test } from "node:test"

const SCRIPT = join(import.meta.dirname, "..", "scripts", "check-push.ts")
const ZERO = "0".repeat(40)

// Nothing from the machine's git settings, such as signing or hooks, reaches the scratch
// repositories.
const env = {
  ...process.env,
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_AUTHOR_NAME: "Test",
  GIT_AUTHOR_EMAIL: "test@example.com",
  GIT_COMMITTER_NAME: "Test",
  GIT_COMMITTER_EMAIL: "test@example.com",
}

function scratch() {
  const dir = mkdtempSync(join(tmpdir(), "push-test-"))
  const list = join(dir, "terms.txt")
  writeFileSync(list, "# made-up terms\nzebra\nred fox\n")
  const repo = join(dir, "repo")
  const remote = join(dir, "remote.git")
  const backup = join(dir, "backup.git")
  execFileSync("git", ["init", "-q", "--bare", remote], { env })
  execFileSync("git", ["init", "-q", "--bare", backup], { env })
  execFileSync("git", ["init", "-q", "-b", "main", repo], { env })
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: repo, env, encoding: "utf8" }).trim()
  git("remote", "add", "origin", remote)
  git("remote", "add", "backup", backup)

  return {
    git,
    list,
    remote,
    backup,
    /** Commit these files; null removes one. */
    commit(message: string, files: Record<string, string | null> = {}) {
      for (const [path, text] of Object.entries(files)) {
        if (text === null) {
          git("rm", "-q", path)
        } else {
          mkdirSync(dirname(join(repo, path)), { recursive: true })
          writeFileSync(join(repo, path), text)
          git("add", path)
        }
      }
      git("commit", "-q", "--allow-empty", "-m", message)
    },
    /** Push without the check, as if these refs had been published already. */
    publish(...refs: string[]) {
      git("push", "-q", "origin", ...refs)
    },
    /**
     * Run the check as git's pre-push hook would, for pushing these refs to a remote: origin
     * unless another is named. Git gives the hook the remote's name, or the address when a
     * push names one instead, and the address.
     */
    prePush(refs: string[], denyList = list, url = remote, name = "origin") {
      const lines = refs.map(ref => {
        const remoteSha = git("ls-remote", name, ref).split("\t")[0] || ZERO
        return `${ref} ${git("rev-parse", ref)} ${ref} ${remoteSha}\n`
      })
      const result = spawnSync("node", [SCRIPT, name, url], {
        cwd: repo,
        env: { ...env, DENYLIST: denyList },
        input: lines.join(""),
        encoding: "utf8",
      })
      return { ok: result.status === 0, out: result.stdout, err: result.stderr }
    },
  }
}

test("a clean push to a new remote passes, scanning the whole history", () => {
  const s = scratch()
  s.commit("Add a", { "a.txt": "one" })
  s.commit("Add b", { "b.txt": "two" })
  const result = s.prePush(["refs/heads/main"])
  assert.ok(result.ok, result.err)
  assert.match(result.out, /2 commit\(s\), 0 tag\(s\), 2 file version\(s\) and 2 path\(s\)/)
})

test("a term in any version of a file refuses the push, even one removed later", () => {
  const s = scratch()
  s.commit("Add a", { "a.txt": "a zebra" })
  s.commit("Tidy a", { "a.txt": "nothing" })
  const result = s.prePush(["refs/heads/main"])
  assert.equal(result.ok, false)
  assert.match(
    result.err,
    /a\.txt \(blob [0-9a-f]{7}\):1: a term from the deny list \(its line 2\)/,
  )
  assert.match(result.err, /--find-object/)
})

test("a term in a commit message refuses the push", () => {
  const s = scratch()
  s.commit("Add a\n\nAbout the red\nfox.", { "a.txt": "one" })
  const result = s.prePush(["refs/heads/main"])
  assert.equal(result.ok, false)
  assert.match(
    result.err,
    /commit [0-9a-f]{7} \(message\):3: a term from the deny list \(its line 3\)/,
  )
})

test("a term in a path refuses the push, even when the content is unchanged", () => {
  const s = scratch()
  s.commit("Add a", { "a.txt": "one" })
  s.publish("main")
  s.git("mv", "a.txt", "zebra-notes.txt")
  s.commit("Rename a")
  const result = s.prePush(["refs/heads/main"])
  assert.equal(result.ok, false)
  assert.match(result.err, /\*\*\*\*\*-notes\.txt \(path\)/)
  assert.doesNotMatch(result.err, /zebra/)
})

test("a term in a branch name refuses the push", () => {
  const s = scratch()
  s.commit("Add a", { "a.txt": "one" })
  s.git("branch", "zebra-work")
  const result = s.prePush(["refs/heads/zebra-work"])
  assert.equal(result.ok, false)
  assert.match(result.err, /refs\/heads\/\*\*\*\*\*-work \(ref name\)/)
})

test("a tag's message is scanned, even when its commit is on the remote already", () => {
  const s = scratch()
  s.commit("Add a", { "a.txt": "one" })
  s.publish("main")
  s.git("tag", "-a", "v1.0.0", "--cleanup=verbatim", "-m", "# Notes\n\nA zebra.")
  const result = s.prePush(["refs/tags/v1.0.0"])
  assert.equal(result.ok, false)
  assert.match(result.err, /tag [0-9a-f]{7} \(message\):3: a term from the deny list/)
})

test("fixup!, squash! and amend! commits are refused", () => {
  const s = scratch()
  s.commit("Add a", { "a.txt": "one" })
  s.commit("fixup! Add a", { "a.txt": "two" })
  s.commit("squash! Add a")
  s.commit("amend! Add a")
  const result = s.prePush(["refs/heads/main"])
  assert.equal(result.ok, false)
  for (const word of ["fixup!", "squash!", "amend!"]) {
    assert.match(result.err, new RegExp(`starts with "${word}"`))
  }
})

test("only what the remote lacks is scanned", () => {
  const s = scratch()
  s.commit("Add a", { "a.txt": "a zebra" })
  s.publish("main")
  s.commit("Add b", { "b.txt": "two" })
  const result = s.prePush(["refs/heads/main"])
  assert.ok(result.ok, result.err)
  assert.match(result.out, /1 commit\(s\), 0 tag\(s\), 1 file version\(s\)/)
})

test("stale remote-tracking branches hide nothing: the remote itself is asked", () => {
  const s = scratch()
  s.commit("Add a", { "a.txt": "a zebra" })
  // As if origin had been pointed somewhere new: the old branch says main is there.
  s.git("update-ref", "refs/remotes/origin/main", "HEAD")
  s.commit("Add b", { "b.txt": "two" })
  const result = s.prePush(["refs/heads/main"])
  assert.equal(result.ok, false)
  assert.match(result.err, /a\.txt \(blob [0-9a-f]{7}\):1: a term from the deny list/)
})

test("a new branch pushed to a remote that can't be asked has its whole history scanned", () => {
  const s = scratch()
  s.commit("Add a", { "a.txt": "a zebra" })
  s.publish("main")
  s.git("switch", "-q", "-c", "work")
  s.commit("Add b", { "b.txt": "two" })
  assert.ok(s.prePush(["refs/heads/work"]).ok)
  const result = s.prePush(["refs/heads/work"], s.list, "/nonexistent/remote.git")
  assert.equal(result.ok, false)
  assert.match(result.out, /couldn't ask the remote/)
  assert.match(result.err, /a\.txt \(blob [0-9a-f]{7}\):1: a term from the deny list/)
})

test("a missing deny list refuses the push", () => {
  const s = scratch()
  s.commit("Add a", { "a.txt": "one" })
  const result = s.prePush(["refs/heads/main"], "/nonexistent/terms.txt")
  assert.equal(result.ok, false)
  assert.match(result.err, /deny list not found.*nothing was sent/)
})

// Drafts: a file whose front matter sets a draft key goes only to the backup.

const DRAFT = "---\nkind: note\ntitle: A draft\ndraft: true\n---\n\nText.\n"

/** A scratch repository with main published, and a draft committed on drafts. */
function withDraft() {
  const s = scratch()
  s.commit("Add a", { "a.txt": "one" })
  s.publish("main")
  s.git("switch", "-q", "-c", "drafts")
  s.commit("Start a draft", { "src/content/entries/a-draft.md": DRAFT })
  s.git("config", "drafts.backup", s.backup)
  return s
}

const refusedAsDraft = (result: { ok: boolean; err: string }, path = "a-draft\\.md") => {
  assert.equal(result.ok, false)
  assert.match(result.err, new RegExp(`${path} \\(blob [0-9a-f]{7}\\) is a draft`))
  assert.match(result.err, /nothing was sent/)
}

test("a draft is refused on its way to the public remote, from any branch", () => {
  const s = withDraft()
  refusedAsDraft(s.prePush(["refs/heads/drafts"]))

  s.git("branch", "work", "drafts")
  refusedAsDraft(s.prePush(["refs/heads/work"]))

  s.git("tag", "-a", "v9.9.9", "-m", "A tag", "drafts")
  refusedAsDraft(s.prePush(["refs/tags/v9.9.9"]))

  s.git("switch", "-q", "main")
  s.git("merge", "-q", "--no-ff", "-m", "Merge drafts", "drafts")
  refusedAsDraft(s.prePush(["refs/heads/main"]))
})

test("a draft is refused when the push names the public remote by its address", () => {
  const s = withDraft()
  const result = s.prePush(["refs/heads/drafts"], s.list, s.remote, s.remote)
  refusedAsDraft(result)
  assert.match(result.err, /drafts go only to the backup that drafts\.backup names/)
})

test("the marker counts in any case, quoting or form, at any path", () => {
  const s = scratch()
  s.commit("Add a", { "a.txt": "one" })
  s.publish("main")
  s.git("config", "drafts.backup", s.backup)
  const forms: Record<string, string> = {
    "case.md": "---\nDraft: true\n---\n",
    "quoted.md": '---\n"draft": true\n---\n',
    "value.md": "---\ndraft: false\n---\n",
    "comment.md": "---\ntitle: A draft\ndraft: true # still being written\n---\n",
    "crlf.md": "---\r\ntitle: A draft\r\ndraft: true\r\n---\r\n",
    "bom.md": "\uFEFF---\ndraft: true\n---\n",
    "flow.md": "---\n{ title: A draft, draft: true }\n---\n",
    "unclosed.md": "---\ntitle: A draft\ndraft: true\n",
    "notes.txt": "---\ndraft: true\n---\n",
  }
  for (const [path, text] of Object.entries(forms)) {
    s.git("switch", "-q", "-c", `form-${path.replace(".", "-")}`, "main")
    s.commit(`Add ${path}`, { [path]: text })
    const refs = [`refs/heads/form-${path.replace(".", "-")}`]
    refusedAsDraft(s.prePush(refs), path.replace(".", "\\."))
  }
})

test("a file that only mentions the marker is not a draft", () => {
  const s = scratch()
  s.commit("Add notes", {
    "notes.md": "# Notes\n\nA draft carries `draft: true` in its front matter.\n",
    "after.md": "---\ntitle: Published\n---\n\ndraft: true\n",
    "rule.md": "Text first.\n\n---\ndraft: true\n---\n",
  })
  const result = s.prePush(["refs/heads/main"])
  assert.ok(result.ok, result.err)
})

test("drafts go to the backup only while drafts.backup names it", () => {
  const s = withDraft()
  const toBackup = () => s.prePush(["refs/heads/drafts"], s.list, s.backup, "backup")

  const named = toBackup()
  assert.ok(named.ok, named.err)
  assert.match(named.out, /1 of them drafts, to the backup/)

  s.git("config", "drafts.backup", `${s.backup}/`)
  assert.ok(toBackup().ok, "a trailing slash or .git is ignored")

  s.git("config", "drafts.backup", "")
  assert.match(toBackup().err, /no backup is set/)

  s.git("config", "--unset", "drafts.backup")
  assert.match(toBackup().err, /no backup is set/)

  s.git("config", "drafts.backup", `${s.remote.replace(/\.git$/, "")}`)
  const origin = toBackup()
  assert.equal(origin.ok, false)
  assert.match(origin.err, /drafts\.backup is origin's address/)
})

test("on the backup, the deny list and fixup commits are still refused", () => {
  const s = withDraft()
  s.commit("Add b", { "b.txt": "a zebra" })
  s.commit("fixup! Start a draft")
  const result = s.prePush(["refs/heads/drafts"], s.list, s.backup, "backup")
  assert.equal(result.ok, false)
  assert.match(result.err, /b\.txt \(blob [0-9a-f]{7}\):1: a term from the deny list/)
  assert.match(result.err, /starts with "fixup!"/)
  assert.doesNotMatch(result.err, /is a draft/)
})
