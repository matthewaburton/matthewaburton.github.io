// Drafts: entries still being written. A draft carries `draft: true` in its front matter and
// lives only on the drafts branch (AGENTS.md, "Drafts"). The build allows a draft, and a gap
// in the numbers, only on that branch, and never in CI: CI checks out a pushed branch by its
// name, so a drafts branch that reached the public remote would otherwise build there.

import { spawnSync } from "node:child_process"

/** The one branch drafts live on. */
export const DRAFTS_BRANCH = "drafts"

/** The branch checked out in `dir`; "" when HEAD is detached or `dir` isn't a checkout. */
export function currentBranch(dir: string): string {
  const result = spawnSync("git", ["symbolic-ref", "--quiet", "--short", "HEAD"], {
    cwd: dir,
    encoding: "utf8",
  })
  return result.status === 0 ? result.stdout.trim() : ""
}

/** Whether a build in `dir` may hold drafts: on the drafts branch only, and never in CI. */
export function draftsAllowed(dir: string, env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.CI) return false
  return currentBranch(dir) === DRAFTS_BRANCH
}
