// The deny-list check. No term from the private list may appear in what it scans, file
// contents and paths alike:
//
//   node scripts/check-deny.ts --tree            every tracked or new file (make deny:check)
//   node scripts/check-deny.ts --dist            the built site in dist/ (make deny:check)
//   node scripts/check-deny.ts --staged          what a commit would record (pre-commit hook)
//   node scripts/check-deny.ts --message <file>  a commit message (commit-msg hook)
//   node scripts/check-deny.ts --file <file>     any file, such as release notes (make release)
//
// Hits are reported by the term's line number in the list, never by the term.

import { execFileSync } from "node:child_process"
import { existsSync, readFileSync, statSync } from "node:fs"
import { relative } from "node:path"
import { findTerms, formatHit, loadTerms, type Hit, type Term } from "./lib/deny-list.ts"
import { walk } from "./lib/html.ts"

const git = (...args: string[]) =>
  execFileSync("git", args, { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 })

function scanTree(terms: Term[]): Hit[] {
  const files = git("ls-files", "-z", "--cached", "--others", "--exclude-standard")
    .split("\0")
    .filter(file => file !== "" && existsSync(file) && statSync(file).isFile())
  return files.flatMap(file => [
    ...findTerms(terms, `${file} (path)`, file),
    ...findTerms(terms, file, readFileSync(file, "utf8")),
  ])
}

function scanDist(terms: Term[]): Hit[] {
  if (!existsSync("dist")) throw new Error("dist/ not found; run make build first")
  return walk("dist").flatMap(path => {
    const file = relative(".", path)
    return [
      ...findTerms(terms, `${file} (path)`, file),
      ...findTerms(terms, file, readFileSync(path, "utf8")),
    ]
  })
}

function scanStaged(terms: Term[]): Hit[] {
  const files = git("diff", "--cached", "--name-only", "-z", "--diff-filter=ACMR")
    .split("\0")
    .filter(Boolean)
  return files.flatMap(file => [
    ...findTerms(terms, `${file} (path)`, file),
    ...findTerms(terms, `${file} (staged)`, git("show", `:${file}`)),
  ])
}

function scanMessage(terms: Term[], path: string): Hit[] {
  // Git strips comment lines, and everything below the scissors line, from the message.
  const lines: string[] = []
  for (const line of readFileSync(path, "utf8").split("\n")) {
    if (/^# -+ >8 -+$/.test(line)) break
    lines.push(line.startsWith("#") ? "" : line)
  }
  return findTerms(terms, "commit message", lines.join("\n"))
}

const [mode, arg] = process.argv.slice(2)
try {
  const terms = loadTerms()
  const scans: Record<string, () => Hit[]> = {
    "--tree": () => scanTree(terms),
    "--dist": () => scanDist(terms),
    "--staged": () => scanStaged(terms),
    "--message": () => {
      if (!arg) throw new Error("--message needs the message file")
      return scanMessage(terms, arg)
    },
    "--file": () => {
      if (!arg) throw new Error("--file needs the file")
      return findTerms(terms, arg, readFileSync(arg, "utf8"))
    },
  }
  const scan = mode ? scans[mode] : undefined
  if (!scan) throw new Error(`usage: check-deny.ts ${Object.keys(scans).join(" | ")} [file]`)
  const hits = scan()
  if (hits.length > 0) {
    console.error(hits.map(hit => `  ${formatHit(hit)}`).join("\n"))
    console.error(`deny:check ${mode}: ${hits.length} hit(s). Remove them; never print the term.`)
    process.exit(1)
  }
  console.log(`deny:check ${mode}: clean (${terms.length} terms)`)
} catch (error) {
  console.error(`deny:check: ${(error as Error).message}`)
  process.exit(1)
}
