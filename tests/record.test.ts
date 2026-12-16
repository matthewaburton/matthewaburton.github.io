// The record of what has been published (src/lib/record.ts): its shape and rules, what the
// build has that it lacks, and how a release is stamped into it.

import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import {
  checkRecord,
  compareVersions,
  formatRecord,
  isPatch,
  lacking,
  missingAddresses,
  parseRecord,
  stamp,
  unrecorded,
  type Built,
  type Published,
} from "../src/lib/record.ts"
import { readBuilt } from "../scripts/lib/built.ts"

const ROOT = join(import.meta.dirname, "..")

const r100 = { version: "1.0.0", at: "2026-01-15T12:00:00Z" }
const r110 = { version: "1.1.0", at: "2026-02-15T12:00:00Z" }

/** A record with releases 1.0.0 and 1.1.0, a project, a note and a lab entry. */
function sample(): Published {
  return {
    releases: [r100, r110],
    entries: [
      { number: 1, id: "a-project", published: "1.0.0" },
      {
        number: 2,
        id: "a-note",
        published: "1.0.0",
        confidence: [{ version: "1.0.0", word: "holding" }],
      },
      {
        number: 3,
        id: "a-lab",
        published: "1.1.0",
        confidence: [{ version: "1.1.0", word: "open" }],
      },
    ],
    addresses: ["/", "/notes/a-note/", "/projects/a-project/"],
  }
}

/** What a build of the sample has, unchanged. */
function builtFrom(): Built {
  return {
    entries: [
      { number: 1, id: "a-project", kind: "project", withdrawn: false },
      { number: 2, id: "a-note", kind: "note", confidence: "holding", withdrawn: false },
      { number: 3, id: "a-lab", kind: "lab", confidence: "open", withdrawn: false },
    ],
    addresses: ["/", "/notes/a-note/", "/projects/a-project/"],
  }
}

test("versions compare as numbers, and a patch release has a patch number", () => {
  assert.ok(compareVersions("1.10.0", "1.9.0") > 0)
  assert.ok(compareVersions("1.2.1", "1.3.0") < 0)
  assert.equal(compareVersions("2.0.0", "2.0.0"), 0)
  assert.equal(isPatch("1.2.1"), true)
  assert.equal(isPatch("1.3.0"), false)
  assert.equal(isPatch("2.0.0"), false)
})

test("the site's record and the fixture site's keep the rules", () => {
  for (const path of ["src/data/published.json", "tests/fixtures/published.json"]) {
    const { record, problems } = parseRecord(JSON.parse(readFileSync(join(ROOT, path), "utf8")))
    assert.ok(record, path)
    assert.deepEqual(problems, [], path)
  }
})

// Only what was filled in from the tags: every later release adds to the record.
test("the record is filled in from v1.0.0, every entry at the release that published it", () => {
  const { record } = parseRecord(
    JSON.parse(readFileSync(join(ROOT, "src", "data", "published.json"), "utf8")),
  )
  assert.ok(record)
  assert.deepEqual(
    record.releases.slice(0, 5).map(r => r.version),
    ["1.0.0", "1.1.0", "1.1.1", "1.2.0", "1.2.1"],
  )
  const filled = record.entries.filter(e => e.number <= 14)
  assert.deepEqual(
    filled.map(e => e.number),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14],
  )
  for (const e of filled) assert.equal(e.published, e.number <= 12 ? "1.0.0" : "1.1.0")
})

test("the record's file is written as Prettier leaves it", () => {
  const text = readFileSync(join(ROOT, "src", "data", "published.json"), "utf8")
  const { record } = parseRecord(JSON.parse(text))
  assert.ok(record)
  assert.equal(formatRecord(record), text)
})

test("the record's shape is held: an unknown key, a bad version or time is refused", () => {
  const bad = {
    releases: [{ version: "v1.0.0", at: "2026-01-15 12:00" }],
    entries: [{ number: 1, id: "one", published: "1.0.0", extra: true }],
    addresses: [],
  }
  const { record, problems } = parseRecord(bad)
  assert.equal(record, undefined)
  assert.ok(
    problems.some(p => p.startsWith("releases.0.version:")),
    problems.join("\n"),
  )
  assert.ok(
    problems.some(p => p.startsWith("releases.0.at:")),
    problems.join("\n"),
  )
  assert.ok(
    problems.some(p => p.startsWith("entries.0")),
    problems.join("\n"),
  )
})

test("a time names a real moment, in UTC to the second", () => {
  for (const at of ["2026-02-30T12:00:00Z", "2026-01-15T24:00:00Z", "2026-13-01T00:00:00Z"]) {
    const { record, problems } = parseRecord({ ...sample(), releases: [{ ...r100, at }] })
    assert.equal(record, undefined, at)
    assert.ok(
      problems.some(p => p.startsWith("releases.0.at:")),
      `${at}: ${problems.join("\n")}`,
    )
  }
})

test("releases rise in version and in time", () => {
  const record = sample()
  record.releases = [r110, { ...r100, at: "2026-03-01T00:00:00Z" }]
  assert.deepEqual(checkRecord(record), ["release 1.0.0 follows 1.1.0; releases rise in version"])
  record.releases = [r100, { ...r110, at: r100.at }]
  assert.deepEqual(checkRecord(record), [
    "release 1.1.0 (2026-01-15T12:00:00Z) isn't later than 1.0.0 (2026-01-15T12:00:00Z); releases rise in time",
  ])
})

test("each release rises from the one before it, and none is recorded twice", () => {
  const record = sample()
  const r120 = { version: "1.2.0", at: "2026-03-15T12:00:00Z" }
  record.releases = [r100, r120, { ...r110, at: "2026-04-15T12:00:00Z" }]
  assert.deepEqual(checkRecord(record), ["release 1.1.0 follows 1.2.0; releases rise in version"])
  record.releases = [r100, r110, { ...r110, at: r120.at }]
  assert.deepEqual(checkRecord(record), ["release 1.1.0 follows 1.1.0; releases rise in version"])
  record.releases = [r100, r110, { ...r120, at: "2026-02-01T00:00:00Z" }]
  assert.deepEqual(checkRecord(record), [
    "release 1.2.0 (2026-02-01T00:00:00Z) isn't later than 1.1.0 (2026-02-15T12:00:00Z); releases rise in time",
  ])
})

test("every version an entry names is a release, from its publication on", () => {
  const record = sample()
  record.entries[1] = {
    number: 2,
    id: "a-note",
    published: "1.0.0",
    confidence: [
      { version: "1.0.0", word: "holding" },
      { version: "1.2.0", word: "settled" },
    ],
    withdrawn: "1.3.0",
  }
  assert.deepEqual(checkRecord(record), [
    "entry 2 (a-note) names release 1.2.0, which isn't recorded",
    "entry 2 (a-note) names release 1.3.0, which isn't recorded",
  ])
  record.entries[2] = { ...record.entries[2]!, confidence: [{ version: "1.0.0", word: "open" }] }
  assert.ok(
    checkRecord(record).includes(
      "entry 3 (a-lab)'s confidence starts at 1.0.0, not where it was published (1.1.0)",
    ),
  )
})

test("a confidence word is recorded only when it changes, once per release", () => {
  const record = sample()
  record.entries[1] = {
    number: 2,
    id: "a-note",
    published: "1.0.0",
    confidence: [
      { version: "1.0.0", word: "holding" },
      { version: "1.1.0", word: "holding" },
    ],
  }
  assert.deepEqual(checkRecord(record), [
    "entry 2 (a-note) records the word holding at 1.1.0 without a change",
  ])
})

test("nothing is named before publication", () => {
  const record = sample()
  record.entries[2] = {
    number: 3,
    id: "a-lab",
    published: "1.1.0",
    confidence: [{ version: "1.1.0", word: "open" }],
    withdrawn: "1.0.0",
  }
  assert.deepEqual(checkRecord(record), [
    "entry 3 (a-lab) names release 1.0.0, before it was published (1.1.0)",
  ])
  delete record.entries[2].withdrawn
  record.entries[1] = {
    number: 2,
    id: "a-note",
    published: "1.1.0",
    confidence: [{ version: "1.1.0", word: "holding" }],
    revisions: [{ version: "1.0.0", text: "Adds a trial." }],
  }
  assert.deepEqual(checkRecord(record), [
    "entry 2 (a-note) names release 1.0.0, before it was published (1.1.0)",
  ])
})

test("a word recorded again after a change is a change, not a repeat", () => {
  const record = sample()
  const r120 = { version: "1.2.0", at: "2026-03-15T12:00:00Z" }
  record.releases.push(r120)
  record.entries[1]!.confidence = [
    { version: "1.0.0", word: "holding" },
    { version: "1.1.0", word: "settled" },
    { version: "1.2.0", word: "holding" },
  ]
  assert.deepEqual(checkRecord(record), [])
})

test("revisions name releases, rise one per release, and come after publication", () => {
  const record = sample()
  const note = record.entries[1]!
  note.revisions = [{ version: "1.3.0", text: "Adds a trial." }]
  assert.deepEqual(checkRecord(record), [
    "entry 2 (a-note) names release 1.3.0, which isn't recorded",
  ])
  record.releases.push({ version: "1.2.0", at: "2026-03-15T12:00:00Z" })
  note.revisions = [
    { version: "1.2.0", text: "Adds a trial." },
    { version: "1.1.0", text: "Adds another." },
  ]
  assert.deepEqual(checkRecord(record), [
    "entry 2 (a-note)'s revisions must rise in version, one per release",
  ])
  note.revisions = [
    { version: "1.1.0", text: "Adds a trial." },
    { version: "1.1.0", text: "Adds another." },
  ]
  assert.deepEqual(checkRecord(record), [
    "entry 2 (a-note)'s revisions must rise in version, one per release",
  ])
  note.revisions = [{ version: "1.0.0", text: "Adds a trial." }]
  assert.deepEqual(checkRecord(record), [
    "entry 2 (a-note) records a revision at 1.0.0, when it was published; a revision comes after",
  ])
})

test("nothing changes once an entry is withdrawn, and only a published one is", () => {
  const record = sample()
  record.releases.push({ version: "1.2.0", at: "2026-03-15T12:00:00Z" })
  record.entries[1] = {
    ...record.entries[1]!,
    confidence: [
      { version: "1.0.0", word: "holding" },
      { version: "1.2.0", word: "settled" },
    ],
    revisions: [{ version: "1.1.0", text: "Adds a trial." }],
    withdrawn: "1.1.0",
  }
  assert.deepEqual(checkRecord(record), [
    "entry 2 (a-note) records a revision at 1.1.0, once it was withdrawn (1.1.0)",
    "entry 2 (a-note) records the word settled at 1.2.0, once it was withdrawn (1.1.0)",
  ])
  record.entries[1] = { ...record.entries[1]!, confidence: [{ version: "1.0.0", word: "holding" }] }
  delete record.entries[1].revisions
  record.entries[2] = { ...record.entries[2]!, withdrawn: "1.1.0" }
  assert.deepEqual(checkRecord(record), [
    "entry 3 (a-lab) was withdrawn at 1.1.0, when it was published; only a published entry is withdrawn",
  ])
})

test("no number, id or address is recorded twice", () => {
  const record = sample()
  record.entries.push({ number: 1, id: "again", published: "1.0.0" })
  record.entries.push({ number: 4, id: "a-note", published: "1.1.0" })
  record.addresses.push("/")
  assert.deepEqual(checkRecord(record), [
    "entry 1 (again) is recorded twice",
    "entry 4 (a-note): the id a-note is recorded twice",
    "address / is recorded twice",
  ])
})

test("the record lacks whatever the build added", () => {
  const built = builtFrom()
  built.entries.push({ number: 4, id: "new", kind: "note", confidence: "open", withdrawn: false })
  built.addresses.push("/notes/new/")
  assert.deepEqual(unrecorded(sample(), built), [
    "entry 4 (new) isn't recorded",
    "address /notes/new/ isn't recorded",
  ])
  assert.deepEqual(unrecorded(sample(), builtFrom()), [])
})

test("a build's pages are read as addresses, the home page as /", () => {
  const dir = mkdtempSync(join(tmpdir(), "built-"))
  assert.throws(() => readBuilt(dir), /no build found; run make build first/)
  for (const page of ["", "notes/a-note/"]) {
    mkdirSync(join(dir, "dist", page), { recursive: true })
    writeFileSync(join(dir, "dist", page, "index.html"), "<p>page</p>")
  }
  writeFileSync(join(dir, "dist", "robots.txt"), "")
  mkdirSync(join(dir, "build"))
  writeFileSync(join(dir, "build", "entries.json"), `${JSON.stringify(builtFrom().entries)}\n`)
  assert.deepEqual(readBuilt(dir), {
    entries: builtFrom().entries,
    addresses: ["/", "/notes/a-note/"],
  })
  rmSync(dir, { recursive: true, force: true })
})

test("a published address must keep resolving, and starts and ends with a slash", () => {
  const record = { ...sample(), addresses: ["/", "/notes/a/", "/notes/b/", "/notes/c"] }
  const built = new Set(["/", "/notes/a/"])
  assert.deepEqual(
    missingAddresses(record, a => built.has(a)),
    [
      "/notes/b/ was published and no longer resolves; add a forward",
      "/notes/c is not an address: it must start and end with /",
    ],
  )
})

const at = "2026-03-01T09:30:00Z"

test("a release with nothing new records only itself", () => {
  const { record, recorded, problems } = stamp(sample(), builtFrom(), { version: "1.1.1", at })
  assert.deepEqual(recorded, [])
  assert.deepEqual(problems, [])
  assert.deepEqual(record, { ...sample(), releases: [r100, r110, { version: "1.1.1", at }] })
  assert.deepEqual(checkRecord(record), [])
})

test("a new entry and its address are recorded as published at the release", () => {
  const built = builtFrom()
  built.entries.push({ number: 4, id: "new", kind: "note", confidence: "open", withdrawn: false })
  built.addresses.push("/notes/new/")
  const { record, recorded } = stamp(sample(), built, { version: "1.2.0", at })
  assert.deepEqual(recorded, ["entry 4 (new), published", "address /notes/new/"])
  assert.deepEqual(record.entries.at(-1), {
    number: 4,
    id: "new",
    published: "1.2.0",
    confidence: [{ version: "1.2.0", word: "open" }],
  })
  assert.deepEqual(record.addresses, ["/", "/notes/a-note/", "/notes/new/", "/projects/a-project/"])
  assert.deepEqual(checkRecord(record), [])
})

test("a changed confidence word and a withdrawal are recorded at the release", () => {
  const built = builtFrom()
  built.entries[1] = { ...built.entries[1]!, confidence: "settled" }
  built.entries[2] = { ...built.entries[2]!, withdrawn: true }
  const { record, recorded } = stamp(sample(), built, { version: "1.2.0", at })
  assert.deepEqual(recorded, [
    "entry 2 (a-note), its confidence word: settled",
    "entry 3 (a-lab), withdrawn",
  ])
  assert.deepEqual(record.entries[1]!.confidence, [
    { version: "1.0.0", word: "holding" },
    { version: "1.2.0", word: "settled" },
  ])
  assert.equal(record.entries[2]!.withdrawn, "1.2.0")
  assert.deepEqual(checkRecord(record), [])
})

test("stamping never removes what the record holds, and keeps its fields in order", () => {
  const base = sample()
  base.addresses.push("/notes/gone/")
  const { record } = stamp(base, builtFrom(), { version: "1.2.0", at })
  assert.ok(record.addresses.includes("/notes/gone/"))
  assert.deepEqual(Object.keys(record), ["releases", "entries", "addresses"])
  assert.deepEqual(Object.keys(record.entries[1]!), ["number", "id", "published", "confidence"])
})

test("stamping a release the base already holds replaces it, at the new time", () => {
  const { record } = stamp(sample(), builtFrom(), { version: "1.1.0", at })
  assert.deepEqual(record.releases, [r100, { version: "1.1.0", at }])
})

test("a base that already holds a change or a withdrawal is stamped without either again", () => {
  const base = sample()
  base.releases.push({ version: "1.2.0", at: "2026-03-15T12:00:00Z" })
  base.entries[1]!.confidence = [
    { version: "1.0.0", word: "holding" },
    { version: "1.1.0", word: "settled" },
  ]
  base.entries[2]!.withdrawn = "1.2.0"
  const built = builtFrom()
  built.entries[1] = { ...built.entries[1]!, confidence: "settled" }
  built.entries[2] = { ...built.entries[2]!, withdrawn: true }
  const { record, recorded, problems } = stamp(base, built, { version: "1.3.0", at })
  assert.deepEqual(recorded, [])
  assert.deepEqual(problems, [])
  assert.deepEqual(record.entries, base.entries)
})

test("a release can't record an entry withdrawn before it was published, or a changed kind", () => {
  const base = sample()
  base.entries[1]!.revisions = [{ version: "1.1.0", text: "Adds a trial." }]
  const built = builtFrom()
  built.entries[0] = { ...built.entries[0]!, kind: "lab", confidence: "open" }
  built.entries[1] = { number: 2, id: "a-note", kind: "project", withdrawn: false }
  built.entries.push({ number: 4, id: "new", kind: "note", confidence: "open", withdrawn: true })
  const { record, problems } = stamp(base, built, { version: "1.2.0", at })
  assert.deepEqual(problems, [
    "entry 1 (a-project) is a lab, and the record holds no confidence word for it, as for a project",
    "entry 2 (a-note) is a project, and the record holds its confidence words, which only a note or lab entry has",
    "entry 2 (a-note) is a project, and the record holds revisions for it, which only a note has",
    "entry 4 (new) is withdrawn, and was never published; publish it in one release and withdraw it in a later one",
  ])
  assert.equal(
    record.entries.find(e => e.number === 4),
    undefined,
  )
})

test("an earlier record's numbers, ids and addresses must all be held, in its old shape", () => {
  const earlier = {
    entries: [
      { number: 1, id: "a-project" },
      { number: 2, id: "a-note" },
    ],
    addresses: ["/", "/notes/a-note/", "/gone/"],
  }
  assert.deepEqual(lacking(earlier, sample()), ["address /gone/"])
  earlier.entries[1] = { number: 2, id: "renamed" }
  assert.deepEqual(lacking(earlier, sample()), ["entry 2 (renamed)", "address /gone/"])
  assert.deepEqual(lacking({ entries: "none" }, sample()), ["the earlier record can't be read"])
})

test("an earlier record's releases and histories must all be held, and may only grow", () => {
  assert.deepEqual(lacking(sample(), sample()), [])
  const grown = stamp(sample(), builtFrom(), { version: "1.2.0", at }).record
  grown.entries[1]!.confidence!.push({ version: "1.2.0", word: "settled" })
  assert.deepEqual(lacking(sample(), grown), [])

  const earlier = sample()
  earlier.entries[1]!.revisions = [{ version: "1.1.0", text: "Adds a trial." }]
  earlier.entries[2]!.withdrawn = "1.1.0"
  const record = sample()
  record.releases[0] = { ...r100, at: "2026-01-15T12:00:01Z" }
  record.entries[0]!.published = "1.1.0"
  record.entries[1]!.confidence = [{ version: "1.0.0", word: "open" }]
  assert.deepEqual(lacking(earlier, record), [
    "release 1.0.0 at 2026-01-15T12:00:00Z",
    "entry 1 (a-project), published at 1.0.0",
    "entry 2 (a-note)'s confidence words",
    "entry 2 (a-note)'s revisions",
    "entry 3 (a-lab), withdrawn at 1.1.0",
  ])
})

test("a pending revision is recorded at the release", () => {
  const built = builtFrom()
  built.entries[1] = { ...built.entries[1]!, revised: "Adds a second trial." }
  const { record, recorded } = stamp(sample(), built, { version: "1.2.0", at })
  assert.deepEqual(recorded, ["entry 2 (a-note), revised: Adds a second trial."])
  assert.deepEqual(record.entries[1]!.revisions, [
    { version: "1.2.0", text: "Adds a second trial." },
  ])
  assert.deepEqual(Object.keys(record.entries[1]!), [
    "number",
    "id",
    "published",
    "confidence",
    "revisions",
  ])
  assert.deepEqual(checkRecord(record), [])
})

test("a rerun carries over the revision an earlier run moved, and a pending one replaces it", () => {
  const base = sample()
  base.entries[1] = {
    ...base.entries[1]!,
    revisions: [{ version: "1.1.0", text: "An earlier revision." }],
  }
  const carried = new Map([[2, "Adds a second trial."]])
  const kept = stamp(base, builtFrom(), { version: "1.2.0", at, carried })
  assert.deepEqual(kept.record.entries[1]!.revisions, [
    { version: "1.1.0", text: "An earlier revision." },
    { version: "1.2.0", text: "Adds a second trial." },
  ])
  const built = builtFrom()
  built.entries[1] = { ...built.entries[1]!, revised: "Adds a third trial." }
  const replaced = stamp(base, built, { version: "1.2.0", at, carried })
  assert.deepEqual(replaced.record.entries[1]!.revisions, [
    { version: "1.1.0", text: "An earlier revision." },
    { version: "1.2.0", text: "Adds a third trial." },
  ])
})

test("a revision carried to an entry withdrawn since is dropped", () => {
  const built = builtFrom()
  built.entries[1] = { ...built.entries[1]!, withdrawn: true }
  const carried = new Map([[2, "Adds a second trial."]])
  const { record, recorded } = stamp(sample(), built, { version: "1.2.0", at, carried })
  assert.deepEqual(recorded, ["entry 2 (a-note), withdrawn"])
  assert.equal(record.entries[1]!.revisions, undefined)
  assert.deepEqual(checkRecord(record), [])
})
