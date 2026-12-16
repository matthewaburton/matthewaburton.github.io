// The pre-push hook (scripts/hooks/pre-push): refuse a push that would send a term from
// the private deny list, a commit made to be folded away, or a draft to anywhere but the
// backup. Git passes the remote's name and URL, and one line per ref on stdin:
// <local ref> <local sha> <remote ref> <remote sha>.
//
// It scans everything the push adds to the remote: every annotated tag's message, every
// commit's message and author lines, every version of every file in the new commits, every
// path in them, and the ref names. What the remote already has is skipped: git gives the
// remote's value of each pushed ref, and the remote itself is asked for the rest. So a push
// to a new remote scans the whole history, and so does a new ref pushed to a remote that
// can't be asked. Any commit whose subject starts with fixup!, squash! or amend! is
// refused. A file version whose front matter sets a `draft` key, at any path, is a draft:
// it goes only to the address drafts.backup names (scripts/lib/drafts.ts), and every check
// still runs on that push. One problem refuses the whole push, and a hit is reported by the
// term's line in the list, never by the term.

import { execFileSync, spawnSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { findTerms, formatHit, loadTerms, type Hit } from "./lib/deny-list.ts"
import { isDraft, notTheBackup } from "./lib/drafts.ts"

const MAX_BUFFER = 1024 * 1024 * 1024
const ZERO = /^0+$/

const git = (args: string[], input?: string) =>
  execFileSync("git", args, { encoding: "utf8", input, maxBuffer: MAX_BUFFER })

interface GitObject {
  sha: string
  type: string
  body: Buffer
}

/**
 * What the remote has now: the objects its refs name, asked with git ls-remote rather than
 * trusted from remote-tracking branches, which can be stale or belong to another remote.
 * Null when it can't be asked.
 */
function remoteHas(url: string): string[] | null {
  const result = spawnSync("git", ["ls-remote", url], {
    encoding: "utf8",
    maxBuffer: MAX_BUFFER,
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
  })
  if (result.status !== 0) return null
  return result.stdout
    .split("\n")
    .filter(Boolean)
    .map(line => line.split("\t")[0]!)
}

/** Those of the objects that exist here: git cat-file --batch-check marks the rest missing. */
function present(shas: string[]): string[] {
  if (shas.length === 0) return []
  return git(["cat-file", "--batch-check=%(objectname)"], `${shas.join("\n")}\n`)
    .split("\n")
    .filter(line => /^[0-9a-f]+$/.test(line))
}

/** Read objects with one git cat-file --batch, which gives "<sha> <type> <size>\n<body>\n". */
function readObjects(shas: string[]): GitObject[] {
  if (shas.length === 0) return []
  const out = execFileSync("git", ["cat-file", "--batch"], {
    input: `${shas.join("\n")}\n`,
    maxBuffer: MAX_BUFFER,
  })
  const objects: GitObject[] = []
  let pos = 0
  while (pos < out.length) {
    const newline = out.indexOf(10, pos)
    const [sha = "", type = "", size = "0"] = out.subarray(pos, newline).toString().split(" ")
    const start = newline + 1
    objects.push({ sha, type, body: out.subarray(start, start + Number(size)) })
    pos = start + Number(size) + 1
  }
  return objects
}

const [, url = ""] = process.argv.slice(2)
const updates = readFileSync(0, "utf8")
  .split("\n")
  .filter(Boolean)
  .map(line => {
    const [localRef = "", localSha = "", remoteRef = "", remoteSha = ""] = line.split(" ")
    return { localRef, localSha, remoteRef, remoteSha }
  })
  // A deletion sends nothing.
  .filter(update => !ZERO.test(update.localSha))

try {
  const terms = loadTerms()
  const hits: Hit[] = []
  const problems: string[] = []

  for (const { localRef, remoteRef } of updates) {
    hits.push(...findTerms(terms, `${localRef} (ref name)`, localRef))
    hits.push(...findTerms(terms, `${remoteRef} (remote ref name)`, remoteRef))
  }

  // Every object the push adds: reachable from what it sends, and not from what the remote
  // already has.
  const asked = url === "" ? null : remoteHas(url)
  if (asked === null)
    console.log("pre-push: couldn't ask the remote what it has, so scanning more history")
  const has = present(
    [...(asked ?? []), ...updates.map(update => update.remoteSha)].filter(sha => !ZERO.test(sha)),
  )
  const revisions = [...updates.map(update => update.localSha), ...has.map(sha => `^${sha}`)]
  const listed =
    updates.length === 0
      ? ""
      : git(["rev-list", "--objects", "--stdin"], `${revisions.join("\n")}\n`)
  const paths = new Map<string, string>()
  for (const line of listed.split("\n").filter(Boolean)) {
    const space = line.indexOf(" ")
    paths.set(space === -1 ? line : line.slice(0, space), space === -1 ? "" : line.slice(space + 1))
  }

  const names = new Set<string>()
  const counts = { commit: 0, tag: 0, blob: 0 }
  const drafts: string[] = []
  for (const { sha, type, body } of readObjects([...paths.keys()])) {
    const short = sha.slice(0, 7)
    if (type === "blob") {
      counts.blob++
      const text = body.toString("utf8")
      hits.push(...findTerms(terms, `${paths.get(sha)} (blob ${short})`, text))
      if (isDraft(text)) drafts.push(`${paths.get(sha)} (blob ${short})`)
    } else if (type === "commit" || type === "tag") {
      counts[type]++
      const text = body.toString("utf8")
      const split = text.indexOf("\n\n")
      const header = split === -1 ? text : text.slice(0, split)
      const message = split === -1 ? "" : text.slice(split + 2)
      hits.push(...findTerms(terms, `${type} ${short} (header)`, header))
      hits.push(...findTerms(terms, `${type} ${short} (message)`, message))
      if (type === "commit") {
        const fold = /^(fixup|squash|amend)!/.exec(message)
        if (fold) {
          problems.push(
            `commit ${short} starts with "${fold[0]}"; fold it into the commit it fixes first`,
          )
        }
        for (const name of git(["ls-tree", "-r", "-z", "--name-only", sha]).split("\0")) {
          if (name !== "") names.add(name)
        }
      }
    }
  }
  for (const name of names) hits.push(...findTerms(terms, `${name} (path)`, name))
  const backup = drafts.length === 0 ? null : notTheBackup(url)
  if (backup !== null) {
    problems.push(
      ...drafts.map(draft => `${draft} is a draft: its front matter sets draft`),
      backup,
    )
  }

  if (hits.length > 0 || problems.length > 0) {
    console.error([...hits.map(formatHit), ...problems].map(line => `  ${line}`).join("\n"))
    if (hits.some(hit => hit.source.includes("(blob "))) {
      console.error("  To find the commit that holds a blob: git log --all --find-object=<blob>")
    }
    console.error("pre-push: refused; nothing was sent")
    process.exit(1)
  }
  console.log(
    `pre-push: clean (${terms.length} terms): ${counts.commit} commit(s), ${counts.tag} tag(s),` +
      ` ${counts.blob} file version(s) and ${names.size} path(s)` +
      (drafts.length > 0 ? `, ${drafts.length} of them drafts, to the backup` : ""),
  )
} catch (error) {
  console.error(`pre-push: ${(error as Error).message}; nothing was sent`)
  process.exit(1)
}
