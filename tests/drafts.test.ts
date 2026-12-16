// Where drafts may build (src/lib/drafts.ts): on the drafts branch only, and never in CI.
// Each case runs in a scratch checkout, so the result doesn't depend on the branch the tests
// run on.

import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { currentBranch, draftsAllowed } from "../src/lib/drafts.ts"

const env = {
  ...process.env,
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_AUTHOR_NAME: "Test",
  GIT_AUTHOR_EMAIL: "test@example.com",
  GIT_COMMITTER_NAME: "Test",
  GIT_COMMITTER_EMAIL: "test@example.com",
}

function checkout() {
  const dir = mkdtempSync(join(tmpdir(), "drafts-test-"))
  const git = (...args: string[]) => execFileSync("git", args, { cwd: dir, env, stdio: "pipe" })
  git("init", "-q", "-b", "main")
  git("commit", "-q", "--allow-empty", "-m", "Start")
  return { dir, git }
}

const outsideCi = { ...process.env, CI: "" }

test("drafts build on the drafts branch, and on no other", () => {
  const { dir, git } = checkout()
  assert.equal(currentBranch(dir), "main")
  assert.equal(draftsAllowed(dir, outsideCi), false)
  git("switch", "-q", "-c", "drafts")
  assert.equal(draftsAllowed(dir, outsideCi), true)
  git("switch", "-q", "-c", "drafts-copy")
  assert.equal(draftsAllowed(dir, outsideCi), false)
})

test("drafts never build in CI, even on the drafts branch", () => {
  const { dir, git } = checkout()
  git("switch", "-q", "-c", "drafts")
  assert.equal(draftsAllowed(dir, { ...process.env, CI: "true" }), false)
})

test("a detached checkout, or a directory outside git, isn't on the drafts branch", () => {
  const { dir, git } = checkout()
  git("switch", "-q", "-c", "drafts")
  git("switch", "-q", "--detach")
  assert.equal(currentBranch(dir), "")
  assert.equal(draftsAllowed(dir, outsideCi), false)
  const outside = mkdtempSync(join(tmpdir(), "drafts-test-"))
  assert.equal(draftsAllowed(outside, outsideCi), false)
})
