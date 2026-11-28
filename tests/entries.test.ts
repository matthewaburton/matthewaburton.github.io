// Fixtures for the entry and address rules (src/lib/entries.ts). They stand in for real
// entries until Phase 1 writes them.

import assert from "node:assert/strict"
import { test } from "node:test"
import {
  checkEntries,
  entrySchema,
  missingAddresses,
  record,
  unrecorded,
  type Entry,
  type Published,
} from "../src/lib/entries.ts"

const nothing: Published = { entries: [], addresses: [] }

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

test("schema: a project refuses a confidence word", () => {
  assert.equal(entrySchema.safeParse({ ...note, kind: "project" }).success, false)
  const { confidence: _, ...project } = { ...note, kind: "project" }
  assert.equal(entrySchema.safeParse(project).success, true)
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

test("a published entry can't be deleted", () => {
  const published: Published = { entries: [{ number: 1, id: "one" }], addresses: [] }
  assert.deepEqual(checkEntries([], published), [
    "entry 1 (one) was published and is gone; withdraw an entry instead of deleting it",
  ])
})

test("a published number can't be reused", () => {
  const published: Published = { entries: [{ number: 1, id: "one" }], addresses: [] }
  assert.deepEqual(checkEntries([entry("another", 1)], published), [
    "entry 1 was published as one, and another now has its number; numbers are never reused",
  ])
})

test("a published address must keep resolving", () => {
  const published: Published = { entries: [], addresses: ["/", "/notes/a/", "/notes/b/"] }
  const built = new Set(["/", "/notes/a/"])
  assert.deepEqual(
    missingAddresses(published, a => built.has(a)),
    ["/notes/b/ was published and no longer resolves; add a forward"],
  )
})

test("an address starts and ends with a slash", () => {
  const published: Published = { entries: [], addresses: ["/notes/a", "notes/a/"] }
  assert.deepEqual(
    missingAddresses(published, () => true),
    [
      "/notes/a is not an address: it must start and end with /",
      "notes/a/ is not an address: it must start and end with /",
    ],
  )
})

test("the record lacks whatever the build added", () => {
  const published: Published = { entries: [{ number: 1, id: "one" }], addresses: ["/"] }
  const built: Published = {
    entries: [
      { number: 1, id: "one" },
      { number: 2, id: "two" },
    ],
    addresses: ["/", "/notes/two/"],
  }
  assert.deepEqual(unrecorded(published, built), [
    "entry 2 (two) isn't recorded",
    "address /notes/two/ isn't recorded",
  ])
  assert.deepEqual(unrecorded(record(published, built), built), [])
})

test("recording adds, sorts and never removes", () => {
  const published: Published = {
    entries: [{ number: 3, id: "three" }],
    addresses: ["/notes/old/", "/"],
  }
  const built: Published = { entries: [{ number: 1, id: "one" }], addresses: ["/about/"] }
  assert.deepEqual(record(published, built), {
    entries: [
      { number: 1, id: "one" },
      { number: 3, id: "three" },
    ],
    addresses: ["/", "/about/", "/notes/old/"],
  })
})
