// Fixtures for the entry and address rules (src/lib/entries.ts). They stand in for real
// entries until Phase 1 writes them.

import assert from "node:assert/strict"
import { test } from "node:test"
import {
  addressOf,
  checkEntries,
  checkText,
  entrySchema,
  fillCrossRefs,
  hrefOf,
  sections,
  type Entry,
  type Written,
} from "../src/lib/entries.ts"
import type { Published } from "../src/lib/record.ts"

const nothing: Published = { releases: [], entries: [], addresses: [] }
const RELEASE = [{ version: "1.0.0", at: "2026-01-15T12:00:00Z" }]

function entry(id: string, number: number, extra: Partial<Entry> = {}): Entry {
  return {
    id,
    number,
    kind: "project",
    title: id,
    summary: "A summary.",
    connects: [],
    cites: [],
    ...extra,
  } as Entry
}

const note = {
  kind: "note",
  number: 2,
  title: "A note",
  summary: "A summary.",
  confidence: "settled",
  reason: "One sentence says why.",
}

const project = {
  kind: "project",
  number: 3,
  title: "A project",
  summary: "A summary.",
  repository: "https://github.com/example/project",
}

test("schema: a valid note passes, with defaults filled in", () => {
  const parsed = entrySchema.parse(note)
  assert.deepEqual(parsed, { ...note, connects: [], cites: [] })
})

test("schema: notes and lab entries need a confidence word, one of the three", () => {
  assert.equal(entrySchema.safeParse({ ...note, confidence: undefined }).success, false)
  assert.equal(
    entrySchema.safeParse({ ...note, kind: "lab", confidence: undefined }).success,
    false,
  )
  assert.equal(entrySchema.safeParse({ ...note, confidence: "certain" }).success, false)
})

test("schema: a note gives a reason for its confidence word; a lab entry has no page for one", () => {
  const { reason: _, ...unreasoned } = note
  assert.equal(entrySchema.safeParse(unreasoned).success, false)
  assert.equal(entrySchema.safeParse({ ...unreasoned, kind: "lab" }).success, true)
  assert.equal(entrySchema.safeParse({ ...note, kind: "lab" }).success, false)
})

test("schema: a project links to its repository, and refuses a confidence word", () => {
  assert.equal(entrySchema.safeParse(project).success, true)
  assert.equal(entrySchema.safeParse({ ...project, confidence: "settled" }).success, false)
  const { repository: _, ...unlinked } = project
  assert.equal(entrySchema.safeParse(unlinked).success, false)
  assert.equal(entrySchema.safeParse({ ...project, repository: "http://a.b/c" }).success, false)
})

test("schema: a project may link its site, its documentation and where it installs from", () => {
  const linked = {
    ...project,
    site: "https://example.com/",
    documentation: "https://example.com/docs/",
    install: [{ name: "A marketplace", url: "https://example.com/m" }],
  }
  assert.equal(entrySchema.safeParse(linked).success, true)
  for (const key of ["site", "documentation"]) {
    assert.equal(entrySchema.safeParse({ ...linked, [key]: "http://example.com/" }).success, false)
  }
  const place = (extra: object) => ({ ...linked, install: [extra] })
  assert.equal(entrySchema.safeParse(place({ url: "https://example.com/m" })).success, false)
  assert.equal(
    entrySchema.safeParse(place({ name: "", url: "https://example.com/m" })).success,
    false,
  )
  assert.equal(
    entrySchema.safeParse(place({ name: "M", url: "http://example.com/m" })).success,
    false,
  )
  assert.equal(
    entrySchema.safeParse(place({ name: "M", url: "https://example.com/m", note: "x" })).success,
    false,
  )
  assert.equal(entrySchema.safeParse({ ...linked, install: [] }).success, false)
})

test("schema: only a project takes links", () => {
  const { reason: _, ...lab } = { ...note, kind: "lab" }
  assert.equal(entrySchema.safeParse(lab).success, true)
  const links = {
    site: "https://example.com/",
    documentation: "https://example.com/docs/",
    install: [{ name: "A marketplace", url: "https://example.com/m" }],
  }
  for (const [key, value] of Object.entries(links)) {
    assert.equal(entrySchema.safeParse({ ...note, [key]: value }).success, false, `note ${key}`)
    assert.equal(entrySchema.safeParse({ ...lab, [key]: value }).success, false, `lab ${key}`)
  }
})

test("schema: an unknown or misspelt key is refused", () => {
  assert.equal(entrySchema.safeParse({ ...note, conects: [1] }).success, false)
})

test("schema: numbers are positive whole numbers", () => {
  assert.equal(entrySchema.safeParse({ ...note, number: 0 }).success, false)
  assert.equal(entrySchema.safeParse({ ...note, number: 2.5 }).success, false)
})

test("schema: a citation is id@fingerprint, of a bullet or of an entry", () => {
  assert.equal(entrySchema.safeParse({ ...note, cites: ["org.bullet@0123abcd"] }).success, true)
  assert.equal(entrySchema.safeParse({ ...note, cites: ["org@0123abcd"] }).success, true)
  assert.equal(entrySchema.safeParse({ ...note, cites: ["org.bullet"] }).success, false)
  assert.equal(entrySchema.safeParse({ ...note, cites: ["org.a.b@0123abcd"] }).success, false)
  assert.equal(entrySchema.safeParse({ ...note, cites: ["org.bullet@0123ABCD"] }).success, false)
})

test("a set that keeps every rule passes", () => {
  const set = [entry("one", 1, { connects: [2] }), entry("two", 2, { connects: [1] })]
  assert.deepEqual(checkEntries(set, nothing), [])
})

test("two entries can't share a number", () => {
  const problems = checkEntries([entry("one", 1), entry("other", 1)], nothing)
  assert.deepEqual(problems, [
    "number 1 is given to more than one entry (one, other); numbers are never shared",
  ])
})

test("every cross-reference resolves, and not to itself", () => {
  assert.deepEqual(checkEntries([entry("one", 1, { connects: [9] })], nothing), [
    "one connects to entry 9, which doesn't exist",
  ])
  assert.deepEqual(checkEntries([entry("one", 1, { connects: [1] })], nothing), [
    "one connects to itself",
  ])
})

test("a withdrawn entry keeps its number, and nothing connects to it", () => {
  const withdrawn = entry("old", 1, { withdrawn: "Superseded by entry 2." })
  assert.deepEqual(checkEntries([withdrawn, entry("new", 2)], nothing), [])
  assert.deepEqual(checkEntries([withdrawn, entry("new", 2, { connects: [1] })], nothing), [
    "new connects to entry 1, which is withdrawn",
  ])
})

test("schema: the draft marker is only ever true", () => {
  assert.equal(entrySchema.safeParse({ ...note, draft: true }).success, true)
  assert.equal(entrySchema.safeParse({ ...note, draft: false }).success, false)
  assert.equal(entrySchema.safeParse({ ...note, draft: "true" }).success, false)
})

test("a draft builds only where drafts are allowed", () => {
  const set = [entry("one", 1), entry("two", 2, { draft: true })]
  assert.deepEqual(checkEntries(set, nothing, { drafts: true }), [])
  assert.deepEqual(checkEntries(set, nothing), [
    "two is a draft (draft: true), and drafts build only on the drafts branch, never in CI; make entry:publish copies a finished one without its marker",
  ])
})

test("published numbers run from 1 without a gap, except where drafts are allowed", () => {
  const set = [entry("two", 2), entry("four", 4)]
  assert.deepEqual(checkEntries(set, nothing), [
    "no entry has number 1; published numbers run from 1 without a gap",
    "no entry has number 3; published numbers run from 1 without a gap",
  ])
  assert.deepEqual(checkEntries(set, nothing, { drafts: true }), [])
  assert.deepEqual(checkEntries([], nothing), [])
})

test("a published entry can't be deleted", () => {
  const published: Published = {
    releases: RELEASE,
    entries: [{ number: 1, id: "one", published: "1.0.0" }],
    addresses: [],
  }
  assert.deepEqual(checkEntries([], published), [
    "entry 1 (one) was published and is gone; withdraw an entry instead of deleting it",
  ])
})

test("a published number can't be reused", () => {
  const published: Published = {
    releases: RELEASE,
    entries: [{ number: 1, id: "one", published: "1.0.0" }],
    addresses: [],
  }
  assert.deepEqual(checkEntries([entry("another", 1)], published), [
    "entry 1 was published as one, and another now has its number; numbers are never reused",
  ])
})

test("only a note may carry a pending revision", () => {
  assert.equal(entrySchema.safeParse({ ...note, revised: "Adds a trial." }).success, true)
  assert.equal(entrySchema.safeParse({ ...note, revised: "" }).success, false)
  const { reason: _, ...lab } = { ...note, kind: "lab" }
  assert.equal(entrySchema.safeParse({ ...lab, revised: "Adds a trial." }).success, false)
  assert.equal(entrySchema.safeParse({ ...project, revised: "Adds a trial." }).success, false)
})

test("a revision is for a published note that isn't withdrawn", () => {
  const revised = (extra: Partial<Entry> = {}) =>
    entry("one", 1, {
      kind: "note",
      confidence: "open",
      reason: "A reason.",
      revised: "Adds a trial.",
      ...extra,
    } as Partial<Entry>)
  const recorded = (extra = {}): Published => ({
    releases: [...RELEASE, { version: "1.1.0", at: "2026-02-15T12:00:00Z" }],
    entries: [{ number: 1, id: "one", published: "1.0.0", ...extra }],
    addresses: [],
  })
  assert.deepEqual(checkEntries([revised()], recorded()), [])
  assert.deepEqual(checkEntries([revised()], nothing), [
    "one carries revised, and only a published note is revised; a note being published needs none",
  ])
  assert.deepEqual(checkEntries([revised({ withdrawn: "Why." })], recorded()), [
    "one carries revised, and a withdrawn entry isn't revised",
  ])
  assert.deepEqual(
    checkEntries([revised({ withdrawn: "Why." })], recorded({ withdrawn: "1.1.0" })),
    ["one carries revised, and a withdrawn entry isn't revised"],
  )
  // Withdrawn in the record, with the sentence gone from its file: both are refused.
  assert.deepEqual(checkEntries([revised()], recorded({ withdrawn: "1.1.0" })), [
    "one carries revised, and a withdrawn entry isn't revised",
    "one was withdrawn in 1.1.0, and a withdrawn entry stays withdrawn; keep its withdrawn sentence",
  ])
})

test("an entry the record holds as withdrawn stays withdrawn", () => {
  const published: Published = {
    releases: [...RELEASE, { version: "1.1.0", at: "2026-02-15T12:00:00Z" }],
    entries: [{ number: 1, id: "one", published: "1.0.0", withdrawn: "1.1.0" }],
    addresses: [],
  }
  assert.deepEqual(checkEntries([entry("one", 1)], published), [
    "one was withdrawn in 1.1.0, and a withdrawn entry stays withdrawn; keep its withdrawn sentence",
  ])
  assert.deepEqual(checkEntries([entry("one", 1, { withdrawn: "Why." })], published), [])
})

test("an entry's file name is its address: lowercase words joined by hyphens", () => {
  assert.deepEqual(checkEntries([entry("a-good-name", 1)], nothing), [])
  for (const id of ["Capitals", "under_score", "notes/nested", "trailing-"]) {
    assert.deepEqual(checkEntries([entry(id, 1)], nothing), [
      `${id}: an entry's file name is its address, so it is lowercase words joined by hyphens, directly in src/content/entries/`,
    ])
  }
})

test("a note and a project have readable addresses; a lab entry is found in the index", () => {
  const lab = entry("lab-one", 3, { kind: "lab", confidence: "open" } as Partial<Entry>)
  assert.equal(addressOf(entry("one", 1, { kind: "note" } as Partial<Entry>)), "/notes/one/")
  assert.equal(addressOf(entry("two", 2)), "/projects/two/")
  assert.equal(addressOf(lab), undefined)
  assert.equal(hrefOf(lab), "/notes/#3")
})

/** An entry with its text. A link in the HTML is written as Markdown renders it. */
function written(id: string, number: number, html: string, extra: Partial<Entry> = {}): Written {
  return { ...entry(id, number, extra), body: html === "" ? "" : "text", html }
}

test("text: a typogram is followed by its caption, a paragraph in italics", () => {
  const diagram = '<pre data-language="typogram"><code>+--+</code></pre>'
  const captioned = written("one", 1, `${diagram}\n<p><em>What to notice.</em></p>`)
  assert.deepEqual(checkText([captioned]), [])
  assert.deepEqual(checkText([written("one", 1, `${diagram}\n<p>Plain words.</p>`)]), [
    "one has a typogram without its caption; follow each with a paragraph in italics that says what to notice",
  ])
})

test("text: a cross-reference resolves and is listed in connects", () => {
  const two = written("two", 2, "")
  const ok = written("one", 1, '<p>See <a href="/2/"></a>.</p>', { connects: [2] })
  assert.deepEqual(checkText([ok, two]), [])
  const unlisted = written("one", 1, '<p>See <a href="/2/"></a>.</p>')
  assert.deepEqual(checkText([unlisted, two]), [
    "one links to /2/; add 2 to its connects, so every connection is listed",
  ])
})

test("text: a cross-reference to nothing, to itself or to a withdrawn entry is refused", () => {
  const gone = written("gone", 3, "", { withdrawn: "Kept as a record." })
  const links = '<p><a href="/9/"></a> <a href="/1/"></a> <a href="/3/"></a></p>'
  assert.deepEqual(checkText([written("one", 1, links, { connects: [9, 1, 3] }), gone]), [
    "one links to /9/, and entry 9 doesn't exist",
    "one links to /1/, which is itself",
    "one links to /3/, and entry 3 is withdrawn",
  ])
})

test("text: a cross-reference has no words of its own, and ends in a slash", () => {
  const two = written("two", 2, "")
  const html = '<p><a href="/2/">the other one</a> and <a href="/2"></a></p>'
  assert.deepEqual(checkText([written("one", 1, html, { connects: [2] }), two]), [
    "one links to /2/; write a cross-reference as [](/2/), and the page fills in the title and number",
    "one links to /2; write a cross-reference as [](/2/), and the page fills in the title and number",
  ])
})

test("text: the title is the only top-level heading", () => {
  assert.deepEqual(checkText([written("one", 1, '<h1 id="x">Another title</h1>')]), [
    "one has a top-level heading (#) in its text; the title is the only one, so start each section with ##",
  ])
})

test("text: a lab entry has none, since it has no page", () => {
  const lab = { kind: "lab", confidence: "open" } as Partial<Entry>
  assert.deepEqual(checkText([written("lab-one", 1, "", lab)]), [])
  assert.deepEqual(checkText([written("lab-one", 1, "<p>Words.</p>", lab)]), [
    "lab-one is a lab entry, which has no page, so its text would never be shown; say what it is in its summary",
  ])
})

test("a cross-reference is filled in as the title and number, linked to the address", () => {
  const entries = [
    entry("one", 1, { title: "Fish & chips" }),
    entry("lab-two", 2, { kind: "lab", title: "Two" } as Partial<Entry>),
  ]
  assert.equal(
    fillCrossRefs('<p>See <a href="/1/"></a> and <a href="/2/"></a>.</p>', entries),
    '<p>See <a class="xref" href="/projects/one/">Fish &amp; chips (1)</a> and <a class="xref" href="/notes/#2">Two (2)</a>.</p>',
  )
  const other = '<p><a href="/3/"></a> <a href="/1/">words</a> <a href="/notes/">x</a></p>'
  assert.equal(fillCrossRefs(other, entries), other)
})

test("text is split into rows at each top-level ## heading and ---", () => {
  const html = [
    "<p>Opening.</p>",
    '<h2 id="problem">problem</h2>',
    "<p>A statement.</p>",
    "<hr>",
    "<p>More.</p>",
    "<blockquote>",
    '<h2 id="quoted">quoted</h2>',
    "<hr>",
    "</blockquote>",
    '<h2 id="connects-to">connects <code>to</code></h2>',
  ].join("\n")
  assert.deepEqual(sections(html), [
    { html: "<p>Opening.</p>" },
    { label: "problem", id: "problem", html: "<p>A statement.</p>" },
    {
      html: '<p>More.</p>\n<blockquote>\n<h2 id="quoted">quoted</h2>\n<hr>\n</blockquote>',
    },
    { label: "connects <code>to</code>", id: "connects-to", html: "" },
  ])
  assert.deepEqual(sections(""), [])
})
