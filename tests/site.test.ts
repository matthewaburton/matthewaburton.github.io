// The fixture site: the entries in tests/fixtures/entries/, built as the real site is built
// (SITE_FIXTURES=1; see src/content.config.ts), then read back. Between them the fixtures
// hold every kind of entry, cross-references in each place they appear, a withdrawn entry,
// the index and the short addresses. make fixtures:preview serves the same site.

import assert from "node:assert/strict"
import { execFileSync, spawnSync } from "node:child_process"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { before, test } from "node:test"

const ROOT = join(import.meta.dirname, "..")
const SITE = join(ROOT, "build", "fixtures", "dist")
const RECORD = join(ROOT, "tests", "fixtures", "published.json")

before(() => {
  execFileSync("npx", ["astro", "build"], {
    cwd: ROOT,
    env: { ...process.env, SITE_FIXTURES: "1" },
    stdio: "pipe",
  })
})

const page = (address: string) => readFileSync(join(SITE, address, "index.html"), "utf8")

// A page is long, so a failure names the pattern rather than printing the page.
const has = (html: string, pattern: RegExp) =>
  assert.ok(pattern.test(html), `the page has no match for ${pattern}`)
const lacks = (html: string, pattern: RegExp) =>
  assert.ok(!pattern.test(html), `the page matches ${pattern}`)
const exists = (address: string) => existsSync(join(SITE, address, "index.html"))

function check(script: string, ...args: string[]) {
  const result = spawnSync("node", [join(ROOT, "scripts", script), ...args], { encoding: "utf8" })
  return { status: result.status, output: result.stdout + result.stderr }
}

test("every note and project has a page at its readable address; a lab entry has none", () => {
  for (const address of [
    "/projects/a-project/",
    "/notes/a-note/",
    "/notes/a-withdrawn-note/",
    "/notes/a-note-under-test/",
  ]) {
    assert.ok(exists(address), `${address} has no page`)
  }
  has(page("/notes/a-note/"), /<h1 class="title"[^>]*>A note that states a rule<\/h1>/)
  assert.ok(!exists("/notes/a-lab-entry/") && !exists("/projects/a-lab-entry/"))
})

test("a note shows its confidence and its reason; a project its repository, and no confidence", () => {
  has(
    page("/notes/a-note/"),
    /Confidence:<\/span>\s*<span class="label settled"[^>]*>settled<\/span>\. The fixtures are built/,
  )
  const project = page("/projects/a-project/")
  has(project, /href="https:\/\/github\.com\/matthewaburton\/matthewaburton\.github\.io"/)
  lacks(project, /Confidence:/)
})

test("the text is set in rows: each ## heading labels one, and a note's statements are larger", () => {
  const note = page("/notes/a-note/")
  const row = (label: string, statement: boolean) =>
    new RegExp(
      `<div class="row baseline text${statement ? " statement" : ""}"[^>]*>\\s*<h2 class="col-margin label" id="${label}"`,
    )
  has(note, row("problem", true))
  has(note, row("therefore", true))
  has(note, row("connects-to", false))
  has(page("/projects/a-project/"), row("problem", false))
})

test("cross-references read as the title and number, linked to the readable address", () => {
  const note = page("/notes/a-note/")
  // In the text: an empty link to a short address, filled in.
  has(
    note,
    /to <a class="xref" href="\/notes\/a-note-under-test\/">A note still under test \(5\)<\/a>/,
  )
  // A lab entry has no page, so its cross-reference lands on its row in the index.
  has(note, /<a class="xref" href="\/notes\/#3">A lab entry \(3\)<\/a>/)
  // In the aside, under "connects to".
  has(note, /<a class="xref" href="\/projects\/a-project\/">A project \(1\)<\/a>/)
  lacks(note, /<a href="\/\d+\/"><\/a>/)
})

test("code is colored with the code tokens, and nothing else", () => {
  const note = page("/notes/a-note/")
  for (const token of ["text", "comment", "type", "string", "number"]) {
    has(note, new RegExp(`<span style="color:var\\(--color-code-${token}\\)">`))
  }
  has(note, /<pre class="astro-code[^"]*" style="background-color:var\(--color-code-bg\)/)
  lacks(note, /<pre[^>]*style="[^"]*#[0-9a-f]{3,8}/i)
  lacks(note, /<span style="color:#/i)
})

test("a withdrawn entry keeps its address, and its page says only why", () => {
  const withdrawn = page("/notes/a-withdrawn-note/")
  has(withdrawn, /note · withdrawn/)
  has(withdrawn, /its page says why in one sentence\./)
  lacks(withdrawn, /Its text stays in the repository/)
  lacks(withdrawn, /Confidence:/)
})

test("every short address forwards to the readable one, or to a lab entry's row", () => {
  const expected: Record<string, string> = {
    1: "/projects/a-project/",
    2: "/notes/a-note/",
    3: "/notes/#3",
    4: "/notes/a-withdrawn-note/",
    5: "/notes/a-note-under-test/",
  }
  for (const [number, to] of Object.entries(expected)) {
    const forward = page(`/${number}/`)
    assert.ok(forward.includes(`<meta http-equiv="refresh" content="0; url=${to}">`), number)
    assert.ok(forward.includes(`<a href="${to}"`), number)
    has(forward, /<meta name="robots" content="noindex">/)
  }
})

test("the index lists every entry in writing order, complete without JavaScript", () => {
  const index = page("/notes/")
  const rows = [...index.matchAll(/<article class="row section entry"[^>]*\sid="(\d+)"/g)]
  assert.deepEqual(
    rows.map(m => m[1]),
    ["1", "2", "3", "4", "5"],
  )
  // Nothing in the list waits for the script; only the controls do.
  lacks(index, /<article[^>]*\shidden/)
  has(index, /<div[^>]*data-index-controls[^>]*\shidden/)
  // A lab entry is described, not linked; the others link to their pages.
  has(index, /<h2 class="entry-title" data-title[^>]*>\s*A lab entry\s*<\/h2>/)
  has(index, /<h2 class="entry-title"[^>]*>\s*<a href="\/notes\/a-note\/"/)
  // What each entry connects to, for the highlighting; a withdrawn entry connects to nothing.
  has(index, /id="2" data-entry="2" data-kind="note" data-connects="1 3 5"/)
  has(index, /id="4" data-entry="4" data-kind="note" data-connects(?!=)/)
  has(index, /<em[^>]*>A Pattern Language<\/em>/)
})

test("the link and address checks pass on the fixture site, forwards included", () => {
  const links = check("check-links.ts", SITE)
  assert.equal(links.status, 0, links.output)
  // The record holds two short addresses, which resolve to forwards.
  const addresses = check("check-addresses.ts", SITE, RECORD)
  assert.equal(addresses.status, 0, addresses.output)
  assert.match(addresses.output, /all 4 published addresses resolve/)
})

test("a forward to nothing, or with no destination, fails the link check", () => {
  const dir = mkdtempSync(join(tmpdir(), "site-test-"))
  for (const [number, content] of [
    ["7", "0; url=/notes/gone/"],
    ["8", "0"],
  ]) {
    mkdirSync(join(dir, number!))
    writeFileSync(
      join(dir, number!, "index.html"),
      `<!doctype html><meta http-equiv="refresh" content="${content}"><title>A forward</title>\n`,
    )
  }
  const result = check("check-links.ts", dir)
  assert.equal(result.status, 1)
  assert.match(result.output, /7\/index\.html <meta refresh>: \/notes\/gone\/ doesn't exist/)
  assert.match(result.output, /8\/index\.html: a meta refresh without a destination/)
})
