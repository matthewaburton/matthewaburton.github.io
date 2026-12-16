// Drafts, as the scripts see them: whether a file is one, and whether an address is the
// backup's. The pre-push hook (scripts/check-push.ts) sends a draft only to the backup that
// drafts.backup names in the local git configuration; AGENTS.md ("Drafts") gives the rules.

import { spawnSync } from "node:child_process"

/** The git setting that names the backup's address. */
export const BACKUP_SETTING = "drafts.backup"

/**
 * The front matter a text opens with, without its fences: after a byte-order mark, with
 * either line ending. Null when the text opens with none. Front matter that is never
 * closed runs to the end, so a check of it fails closed.
 */
export function frontMatter(text: string): string | null {
  const lines = text
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
  if (!/^---[ \t]*$/.test(lines[0] ?? "")) return null
  const end = lines.findIndex((line, i) => i > 0 && /^(?:---|\.\.\.)[ \t]*$/.test(line))
  return lines.slice(1, end === -1 ? undefined : end).join("\n")
}

/**
 * A `draft` key, in any case or quoting, with any value: at the start of a line, in a list
 * item, or in a flow mapping. The schema takes only `draft: true`, so any such key marks a
 * draft, and the check fails closed.
 */
const DRAFT_KEY = /(?:^|[{,])[ \t]*(?:-[ \t]+)?["']?draft["']?[ \t]*:/im

/** Whether a file is a draft: its front matter sets a `draft` key. */
export function isDraft(text: string): boolean {
  const matter = frontMatter(text)
  return matter !== null && DRAFT_KEY.test(matter)
}

/** An address as compared: without trailing slashes or `.git`, in any order. */
export function plainAddress(address: string): string {
  let plain = address.trim()
  for (;;) {
    const next = plain.replace(/\/+$/, "").replace(/\.git$/, "")
    if (next === plain) return plain
    plain = next
  }
}

function gitLines(args: string[], cwd?: string): string[] {
  const result = spawnSync("git", args, { cwd, encoding: "utf8" })
  return result.status === 0 ? result.stdout.split("\n").filter(Boolean) : []
}

/**
 * Why a draft may not be pushed to `url`, or null when `url` is the backup's address. The
 * backup must be set, not empty, and not origin's address.
 */
export function notTheBackup(url: string, cwd?: string): string | null {
  const backup = plainAddress(gitLines(["config", "--get", BACKUP_SETTING], cwd)[0] ?? "")
  if (backup === "") {
    return `no backup is set: ${BACKUP_SETTING} in the local git configuration names the only address drafts may go to`
  }
  const origin = [
    ...gitLines(["remote", "get-url", "--all", "origin"], cwd),
    ...gitLines(["remote", "get-url", "--push", "--all", "origin"], cwd),
  ]
  if (origin.some(address => plainAddress(address) === backup)) {
    return `${BACKUP_SETTING} is origin's address; it must name the private backup`
  }
  if (plainAddress(url) !== backup) {
    return `drafts go only to the backup that ${BACKUP_SETTING} names, and this push goes to ${url || "an unknown address"}`
  }
  return null
}
