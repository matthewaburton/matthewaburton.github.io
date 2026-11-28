// The private deny list: loading it and finding its terms in text. A hit is reported by
// the term's line number in the list, never by the term, so no output can leak one.

import { execFileSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { dirname, join } from "node:path"

export interface Term {
  /** The term's line number in the deny list. */
  line: number
  pattern: RegExp
}

export interface Hit {
  /** Where the text came from: a path, a commit, "message". */
  source: string
  /** The line in that text, from 1. */
  line: number
  /** The term's line number in the deny list. */
  termLine: number
}

/** The deny list's path: $DENYLIST, or .private/deny-terms.txt in the main checkout. */
export function denyListPath(): string {
  if (process.env.DENYLIST) return process.env.DENYLIST
  const common = execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], {
    encoding: "utf8",
  }).trim()
  return join(dirname(common), ".private", "deny-terms.txt")
}

/** Load the deny list. A missing or empty list throws: the check never passes silently. */
export function loadTerms(path = denyListPath()): Term[] {
  if (!existsSync(path)) {
    throw new Error(`deny list not found at ${path}; create it (one term per line) or set DENYLIST`)
  }
  const terms = readFileSync(path, "utf8")
    .split("\n")
    .flatMap((raw, i) => {
      const term = raw.trim()
      if (term === "" || term.startsWith("#")) return []
      const body = term
        .split(/\s+/)
        .map(word => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
        .join("\\s+")
      return [
        {
          line: i + 1,
          pattern: new RegExp(`(?<![\\p{L}\\p{N}_])${body}(?![\\p{L}\\p{N}_])`, "giu"),
        },
      ]
    })
  if (terms.length === 0) throw new Error(`deny list at ${path} has no terms`)
  return terms
}

/** The text with every term replaced by asterisks, for showing a path or name safely. */
export function maskTerms(terms: Term[], text: string): string {
  return terms.reduce(
    (masked, term) => masked.replace(term.pattern, m => "*".repeat(m.length)),
    text,
  )
}

/**
 * Every hit of any term in the text, as whole words, ignoring case. The source is masked,
 * since a path or name that holds a term would otherwise print it.
 */
export function findTerms(terms: Term[], source: string, text: string): Hit[] {
  const hits: Hit[] = []
  for (const term of terms) {
    for (const match of text.matchAll(term.pattern)) {
      hits.push({
        source: maskTerms(terms, source),
        line: text.slice(0, match.index).split("\n").length,
        termLine: term.line,
      })
    }
  }
  return hits
}

export function formatHit(hit: Hit): string {
  return `${hit.source}:${hit.line}: a term from the deny list (its line ${hit.termLine})`
}
