// The deny-list matcher, with made-up terms: no real term ever appears in a tracked file.

import assert from "node:assert/strict"
import { mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { findTerms, formatHit, loadTerms, maskTerms } from "../scripts/lib/deny-list.ts"

function list(text: string): string {
  const path = join(mkdtempSync(join(tmpdir(), "deny-test-")), "terms.txt")
  writeFileSync(path, text)
  return path
}

const terms = loadTerms(list("# a comment\nzebra\nred fox\n"))

test("terms match as whole words, ignoring case", () => {
  assert.equal(findTerms(terms, "f", "A Zebra crossed.").length, 1)
  assert.equal(findTerms(terms, "f", "zebras and zebrafish").length, 0)
  assert.equal(findTerms(terms, "f", "a-zebra-b").length, 1)
})

test("a space in a term matches any whitespace, across lines", () => {
  const hits = findTerms(terms, "f", "line one\nthe red\n  fox")
  assert.equal(hits.length, 1)
  assert.equal(hits[0]!.line, 2)
})

test("a quote in a term matches any form of it, straight or curly", () => {
  const quoted = loadTerms(list('o\'zebra\nsay "red fox"\nfox’s den\n'))
  for (const text of ["o'zebra", "O’zebra", "o‘zebra", 'say "red fox"', "say “red fox”"]) {
    assert.equal(findTerms(quoted, "f", text).length, 1, text)
  }
  // A term written with a curly mark finds a straight one too.
  assert.equal(findTerms(quoted, "f", "the fox's den").length, 1)
  assert.equal(findTerms(quoted, "f", "ozebra, o-zebra, say red fox").length, 0)
})

test("a hit names the term's line in the list, never the term", () => {
  const [hit] = findTerms(terms, "notes.md", "one zebra")
  assert.equal(hit!.termLine, 2)
  assert.equal(formatHit(hit!), "notes.md:1: a term from the deny list (its line 2)")
})

test("a path holding a term is shown masked", () => {
  assert.equal(maskTerms(terms, "dir-zebra/red fox.md"), "dir-*****/*******.md")
  const [hit] = findTerms(terms, "dir-zebra/x.md", "zebra")
  assert.equal(hit!.source, "dir-*****/x.md")
})

test("a missing or empty list fails instead of passing", () => {
  assert.throws(() => loadTerms("/nonexistent/terms.txt"), /not found/)
  assert.throws(() => loadTerms(list("# only a comment\n\n")), /no terms/)
})
