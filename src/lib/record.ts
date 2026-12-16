// The record of what has been published: src/data/published.json. Only a release writes it
// (make release:prepare, scripts/release-prepare.ts), the build checks it on every run, and
// nothing in it is ever removed. A time is held once, on its release; everything else names
// a release by its version:
//
//   releases   every release from v1.0.0, at the moment it was prepared, in UTC
//   entries    every entry published: its number and file id, the release that published
//              it, the confidence word it was published with and each change after, each
//              revision of a note, and the release that withdrew it
//   addresses  every address published; each must keep resolving, to a page or a forward
//
// AGENTS.md ("Releases") gives the rules.

import { z } from "astro/zod"
import { CONFIDENCE } from "./entries.ts"

/** A version: major, minor and patch, as VERSION holds it (no v). */
const VERSION = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/

/** A moment in UTC, to the second: 2026-12-15T04:01:47Z. */
const TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/

/** Whether a time names a real moment: it reads back as written, so no February 30th. */
const real = (time: string): boolean => {
  const moment = new Date(time)
  return !Number.isNaN(moment.getTime()) && moment.toISOString() === time.replace(/Z$/, ".000Z")
}

const version = z.string().regex(VERSION, "a version like 1.2.0")

const recordSchema = z.strictObject({
  releases: z.array(
    z.strictObject({
      version,
      at: z
        .string()
        .regex(TIME, "a time in UTC, like 2026-12-15T04:01:47Z")
        .refine(real, "a real moment: no such date or time"),
    }),
  ),
  entries: z.array(
    z.strictObject({
      number: z.number().int().positive(),
      id: z.string().min(1),
      /** The release that published it. */
      published: version,
      /** Notes and lab entries: the word it was published with, then each change. */
      confidence: z
        .array(z.strictObject({ version, word: z.enum(CONFIDENCE) }))
        .min(1)
        .optional(),
      /** Notes: each revision, one sentence on what changed, at the release that made it. */
      revisions: z
        .array(z.strictObject({ version, text: z.string().min(1) }))
        .min(1)
        .optional(),
      /** The release that withdrew it. */
      withdrawn: version.optional(),
    }),
  ),
  addresses: z.array(z.string()),
})

/** What has been published: src/data/published.json. */
export type Published = z.infer<typeof recordSchema>
export type Recorded = Published["entries"][number]
export type Word = (typeof CONFIDENCE)[number]

/** What a build has, as the build writes it to build/entries.json, and its pages. */
export interface BuiltEntry {
  number: number
  id: string
  kind: "note" | "project" | "lab"
  /** Notes and lab entries. */
  confidence?: Word
  withdrawn: boolean
  /** A note's pending revision, as its front matter gives it. */
  revised?: string
}
export interface Built {
  entries: BuiltEntry[]
  addresses: string[]
}

/** A version's parts, or null when it isn't one. */
export function parseVersion(text: string): [number, number, number] | null {
  const match = VERSION.exec(text)
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : null
}

/** Negative, zero or positive as version a is below, equal to or above version b. */
export function compareVersions(a: string, b: string): number {
  const [x, y] = [parseVersion(a), parseVersion(b)]
  if (!x || !y) throw new Error(`not a version: ${x ? b : a}`)
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]
}

/** A patch release, such as 1.2.1, fixes and adds nothing. */
export const isPatch = (text: string): boolean => (parseVersion(text)?.[2] ?? 0) > 0

/** Parse a record as JSON gives it: the record, or the problems that refuse it. */
export function parseRecord(data: unknown): { record?: Published; problems: string[] } {
  const parsed = recordSchema.safeParse(data)
  if (!parsed.success) {
    return {
      problems: parsed.error.issues.map(
        issue => `${issue.path.join(".") || "the record"}: ${issue.message}`,
      ),
    }
  }
  return { record: parsed.data, problems: checkRecord(parsed.data) }
}

/** Every release an entry names: its publication, confidence words, revisions, withdrawal. */
const versionsNamed = (entry: Recorded): string[] => [
  entry.published,
  ...(entry.confidence ?? []).map(c => c.version),
  ...(entry.revisions ?? []).map(r => r.version),
  ...(entry.withdrawn ? [entry.withdrawn] : []),
]

/**
 * The rules a record keeps: releases rise in version and in time; every version an entry
 * names is a release; an entry's history starts where it was published, rises from there
 * and stops where it was withdrawn: a revision or a change of word comes after
 * publication and before withdrawal, and a withdrawal after publication; and no number,
 * id or address is recorded twice. One line per problem.
 */
export function checkRecord(record: Published): string[] {
  const problems: string[] = []
  record.releases.forEach((release, i) => {
    const before = record.releases[i - 1]
    if (!before) return
    if (compareVersions(before.version, release.version) >= 0) {
      problems.push(
        `release ${release.version} follows ${before.version}; releases rise in version`,
      )
    }
    if (Date.parse(before.at) >= Date.parse(release.at)) {
      problems.push(
        `release ${release.version} (${release.at}) isn't later than ${before.version} (${before.at}); releases rise in time`,
      )
    }
  })

  const releases = new Set(record.releases.map(r => r.version))
  const numbers = new Set<number>()
  const ids = new Set<string>()
  for (const entry of record.entries) {
    const name = `entry ${entry.number} (${entry.id})`
    if (numbers.has(entry.number)) problems.push(`${name} is recorded twice`)
    else if (ids.has(entry.id)) problems.push(`${name}: the id ${entry.id} is recorded twice`)
    numbers.add(entry.number)
    ids.add(entry.id)
    const named = versionsNamed(entry)
    for (const v of new Set(named)) {
      if (!releases.has(v)) problems.push(`${name} names release ${v}, which isn't recorded`)
    }
    const rising = (what: string, versions: string[]) =>
      versions.forEach((v, i) => {
        if (i > 0 && compareVersions(versions[i - 1]!, v) >= 0) {
          problems.push(`${name}'s ${what} must rise in version, one per release`)
        }
      })
    if (entry.confidence) {
      if (entry.confidence[0]!.version !== entry.published) {
        problems.push(
          `${name}'s confidence starts at ${entry.confidence[0]!.version}, not where it was published (${entry.published})`,
        )
      }
      rising(
        "confidence words",
        entry.confidence.map(c => c.version),
      )
      entry.confidence.forEach((c, i) => {
        if (i > 0 && entry.confidence![i - 1]!.word === c.word) {
          problems.push(`${name} records the word ${c.word} at ${c.version} without a change`)
        }
      })
    }
    if (entry.revisions)
      rising(
        "revisions",
        entry.revisions.map(r => r.version),
      )
    for (const v of named) {
      if (releases.has(v) && compareVersions(v, entry.published) < 0) {
        problems.push(`${name} names release ${v}, before it was published (${entry.published})`)
      }
    }
    // A note is revised after it is published. The rising rule holds a change of word there.
    for (const r of entry.revisions ?? []) {
      if (r.version === entry.published) {
        problems.push(
          `${name} records a revision at ${r.version}, when it was published; a revision comes after`,
        )
      }
    }
    if (entry.withdrawn) {
      if (entry.withdrawn === entry.published) {
        problems.push(
          `${name} was withdrawn at ${entry.withdrawn}, when it was published; only a published entry is withdrawn`,
        )
      }
      // Nothing changes once it is withdrawn.
      const changes = [
        ...(entry.revisions ?? []).map(r => ({ what: "a revision", version: r.version })),
        ...(entry.confidence ?? [])
          .slice(1)
          .map(c => ({ what: `the word ${c.word}`, version: c.version })),
      ]
      for (const change of changes) {
        if (compareVersions(change.version, entry.withdrawn) >= 0) {
          problems.push(
            `${name} records ${change.what} at ${change.version}, once it was withdrawn (${entry.withdrawn})`,
          )
        }
      }
    }
  }

  const addresses = new Set<string>()
  for (const address of record.addresses) {
    if (addresses.has(address)) problems.push(`address ${address} is recorded twice`)
    addresses.add(address)
  }
  return problems
}

/** The latest confidence word an entry's record holds. */
export const latestWord = (entry: Recorded): Word | undefined => entry.confidence?.at(-1)?.word

/** What the build has that the record lacks: one line per entry number or address. */
export function unrecorded(record: Published, built: Built): string[] {
  const numbers = new Set(record.entries.map(e => e.number))
  const addresses = new Set(record.addresses)
  return [
    ...built.entries
      .filter(e => !numbers.has(e.number))
      .map(e => `entry ${e.number} (${e.id}) isn't recorded`),
    ...built.addresses.filter(a => !addresses.has(a)).map(a => `address ${a} isn't recorded`),
  ]
}

/**
 * Published addresses that no longer resolve. `exists` says whether the built site has a
 * page (or a forward) at an address. Addresses start and end with a slash.
 */
export function missingAddresses(
  record: Published,
  exists: (address: string) => boolean,
): string[] {
  return record.addresses.flatMap(address => {
    if (!/^\/(?:.+\/)?$/.test(address))
      return [`${address} is not an address: it must start and end with /`]
    return exists(address) ? [] : [`${address} was published and no longer resolves; add a forward`]
  })
}

/**
 * A release to stamp into the record: its version, the moment it was prepared, and the
 * revisions an earlier run of the same release recorded, by entry number. That run removed
 * their sentences from the entries, so a rerun carries them over.
 */
export interface Stamp {
  version: string
  at: string
  carried?: ReadonlyMap<number, string>
}

/** An entry as the record writes it, its fields always in the same order. */
function recordedEntry(entry: Recorded): Recorded {
  return {
    number: entry.number,
    id: entry.id,
    published: entry.published,
    ...(entry.confidence && { confidence: entry.confidence }),
    ...(entry.revisions && { revisions: entry.revisions }),
    ...(entry.withdrawn && { withdrawn: entry.withdrawn }),
  }
}

/**
 * What a recorded entry's history says of its kind against the build: confidence words
 * only while it isn't a project, and revisions only while it is a note. Nothing recorded is
 * removed, so an entry can't cross either line once published.
 */
function kindProblems(known: Recorded, b: BuiltEntry): string[] {
  const name = `entry ${b.number} (${b.id})`
  return [
    ...(b.kind === "project" && known.confidence
      ? [
          `${name} is a project, and the record holds its confidence words, which only a note or lab entry has`,
        ]
      : []),
    ...(b.kind !== "project" && !known.confidence
      ? [`${name} is a ${b.kind}, and the record holds no confidence word for it, as for a project`]
      : []),
    ...(b.kind !== "note" && known.revisions
      ? [`${name} is a ${b.kind}, and the record holds revisions for it, which only a note has`]
      : []),
  ]
}

/**
 * The record with a release stamped into it, from `base`, the record before the release,
 * and what the build has. It records the release at its moment; each entry and address
 * the build adds, published at the release; each note's pending revision, or the one an
 * earlier run carried, which a pending one replaces; each changed confidence word; and
 * each new withdrawal. Nothing is removed. `recorded` lists what the release recorded
 * besides itself, one line each; `problems`, what the build has that no release can
 * record.
 */
export function stamp(
  base: Published,
  built: Built,
  { version, at, carried = new Map<number, string>() }: Stamp,
): { record: Published; recorded: string[]; problems: string[] } {
  const recorded: string[] = []
  const problems: string[] = []
  const byNumber = new Map(base.entries.map(e => [e.number, e]))
  const entries = base.entries.map(e => ({ ...e }))
  for (const b of built.entries) {
    const name = `entry ${b.number} (${b.id})`
    const known = byNumber.get(b.number)
    if (!known) {
      if (b.withdrawn) {
        problems.push(
          `${name} is withdrawn, and was never published; publish it in one release and withdraw it in a later one`,
        )
        continue
      }
      recorded.push(`${name}, published`)
      entries.push({
        number: b.number,
        id: b.id,
        published: version,
        ...(b.confidence && { confidence: [{ version, word: b.confidence }] }),
      })
      continue
    }
    problems.push(...kindProblems(known, b))
    const current = entries.find(e => e.number === b.number)!
    // A withdrawn entry is never revised, so a revision carried to one is dropped.
    const revision = b.revised ?? (b.withdrawn ? undefined : carried.get(b.number))
    if (revision !== undefined) {
      recorded.push(`${name}, revised: ${revision}`)
      current.revisions = [
        ...(known.revisions ?? []).filter(r => r.version !== version),
        { version, text: revision },
      ]
    }
    if (b.confidence && latestWord(known) !== b.confidence) {
      recorded.push(`${name}, its confidence word: ${b.confidence}`)
      current.confidence = [...(known.confidence ?? []), { version, word: b.confidence }]
    }
    if (b.withdrawn && !known.withdrawn) {
      recorded.push(`${name}, withdrawn`)
      current.withdrawn = version
    }
  }
  const addresses = new Set(base.addresses)
  for (const address of built.addresses) {
    if (!addresses.has(address)) recorded.push(`address ${address}`)
  }
  return {
    record: {
      releases: [...base.releases.filter(r => r.version !== version), { version, at }].sort(
        (a, b) => compareVersions(a.version, b.version),
      ),
      entries: entries.map(recordedEntry).sort((a, b) => a.number - b.number),
      addresses: [...new Set([...base.addresses, ...built.addresses])].sort(),
    },
    recorded,
    problems,
  }
}

/** A record as releases before v1.3.0 left it: each entry's number and id, and the addresses. */
const earlierSchema = z.object({
  entries: z.array(z.object({ number: z.number(), id: z.string() })),
  addresses: z.array(z.string()),
})

/**
 * What `earlier`, the record as an earlier release left it, holds that `record` lacks, one
 * line each: nothing recorded is ever removed. A record in the shape before releases were
 * recorded holds only numbers, ids and addresses; one in this shape, every release and
 * every entry's history, which may only grow.
 */
export function lacking(earlier: unknown, record: Published): string[] {
  const parsed = recordSchema.safeParse(earlier)
  const old = parsed.success ? parsed.data : earlierSchema.safeParse(earlier).data
  if (!old) return ["the earlier record can't be read"]
  const lines: string[] = []
  const now = new Map(record.entries.map(e => [e.number, e]))
  if (parsed.success) {
    const at = new Map(record.releases.map(r => [r.version, r.at]))
    for (const release of parsed.data.releases) {
      if (at.get(release.version) !== release.at)
        lines.push(`release ${release.version} at ${release.at}`)
    }
  }
  for (const e of old.entries) {
    const name = `entry ${e.number} (${e.id})`
    const held = now.get(e.number)
    if (!held || held.id !== e.id) {
      lines.push(name)
      continue
    }
    if (!parsed.success) continue
    const was = e as Recorded
    const prefix = <T>(before: T[] | undefined, after: T[] | undefined) =>
      (before ?? []).every((item, i) => JSON.stringify(item) === JSON.stringify(after?.[i]))
    if (held.published !== was.published) lines.push(`${name}, published at ${was.published}`)
    if (!prefix(was.confidence, held.confidence)) lines.push(`${name}'s confidence words`)
    if (!prefix(was.revisions, held.revisions)) lines.push(`${name}'s revisions`)
    if (was.withdrawn && held.withdrawn !== was.withdrawn)
      lines.push(`${name}, withdrawn at ${was.withdrawn}`)
  }
  const addresses = new Set(record.addresses)
  for (const address of old.addresses) {
    if (!addresses.has(address)) lines.push(`address ${address}`)
  }
  return lines
}

/** What an entry records at a release: its publication, a revision, a confidence change, a withdrawal. */
function recordsAt(entry: Recorded, version: string): string[] {
  return [
    ...(entry.published === version ? ["its publication"] : []),
    ...(entry.revisions ?? []).filter(r => r.version === version).map(() => "a revision"),
    ...(entry.confidence ?? [])
      .slice(1)
      .filter(c => c.version === version)
      .map(c => `a confidence change to ${c.word}`),
    ...(entry.withdrawn === version ? ["its withdrawal"] : []),
  ]
}

/**
 * The confidence changes a release records: each word recorded at it after an entry's
 * first, which is the word the entry was published with.
 */
export function confidenceChanges(
  record: Published,
  version: string,
): { number: number; id: string; word: Word }[] {
  return record.entries.flatMap(entry =>
    (entry.confidence ?? [])
      .slice(1)
      .filter(c => c.version === version)
      .map(c => ({ number: entry.number, id: entry.id, word: c.word })),
  )
}

const FENCE = /^ {0,3}(`{3,}|~{3,})/
const HEADING = /^ {0,3}#{1,6}(?:\s|$)/
/** A thematic break, or under a paragraph, the line that makes it a heading. */
const RULE = /^ {0,3}(?:=+|-+|(?:\*[ \t]*){3,}|(?:_[ \t]*){3,})[ \t]*$/
const BULLET = /^( *)[-*+][ \t]+/
const ORDERED = /^( *)(\d{1,9})[.)][ \t]+/

/**
 * The items of release notes, as Markdown reads them: each list item or paragraph, its
 * wrapped lines joined. Headings, code blocks and rules are no items, and end the one
 * before them. A bullet, or an ordered list starting at 1, starts an item anywhere; a
 * later number starts one only as the next item of an ordered list, so a wrapped line
 * that begins "16. " stays in its paragraph.
 */
export function noteItems(notes: string): string[] {
  const items: string[] = []
  let item: string[] = []
  /** The current item's kind, and for a list item, the indent its text starts at. */
  let kind: "none" | "paragraph" | "bullet" | "ordered" = "none"
  let indent = 0
  let fence: string | undefined
  const end = () => {
    if (item.length > 0) items.push(item.join(" "))
    item = []
    kind = "none"
  }
  for (const line of notes.split(/\r?\n/)) {
    if (fence !== undefined) {
      if (line.trim().startsWith(fence)) fence = undefined
      continue
    }
    const opened = FENCE.exec(line)
    if (opened) {
      end()
      fence = opened[1]![0]!.repeat(opened[1]!.length)
      continue
    }
    if (line.trim() === "") {
      end()
      continue
    }
    if (HEADING.test(line)) {
      end()
      continue
    }
    if (RULE.test(line)) {
      // Under a paragraph, = or - makes it a heading, which is no item.
      if (kind === "paragraph" && /^ {0,3}[=-]/.test(line)) item = []
      end()
      continue
    }
    const bullet = BULLET.exec(line)
    const ordered = ORDERED.exec(line)
    const startsItem =
      bullet !== null ||
      (ordered !== null &&
        (ordered[2] === "1" ||
          kind === "none" ||
          (kind === "ordered" && ordered[1]!.length < indent)))
    if (startsItem) {
      end()
      const marker = (bullet ?? ordered)!
      kind = bullet ? "bullet" : "ordered"
      indent = marker[0].length
    } else if (kind === "none") {
      kind = "paragraph"
    }
    item.push(line.trim())
  }
  end()
  return items
}

/** An item's text without code spans, link destinations and autolinks, which name nothing. */
const prose = (item: string): string =>
  item
    .replace(/(`+)[\s\S]*?\1/g, " ")
    .replace(/\]\([^)]*\)/g, "]")
    .replace(/<[^<>\s]+>/g, " ")

/**
 * Whether the notes name a confidence change: one item holds both the entry's number, as
 * a cross-reference gives it, "(12)", and its new word, in any case, italic or bold, as a
 * word of its own: not inside another, or joined to one by _ or *.
 */
export function notesName(notes: string, number: number, word: string): boolean {
  const named = new RegExp(`(?<![\\p{L}\\p{N}_*])[_*]*${word}[_*]*(?![\\p{L}\\p{N}_*])`, "iu")
  return noteItems(notes)
    .map(prose)
    .some(item => item.includes(`(${number})`) && named.test(item))
}

/**
 * Why a release can't be made: the record (at the tagged commit) and the build disagree,
 * or the version or the notes don't fit what the record says the release did. It reads
 * only the record and the build, never git history, so the release workflow's shallow
 * checkout checks a release as make release does. One line per problem.
 *
 * It can't see a new page that isn't an entry, added in a patch release, since addresses
 * carry no version; make release:prepare refuses that before the release commit.
 */
export function releaseProblems(
  record: Published,
  built: Built,
  version: string,
  notes: string,
): string[] {
  const prepare = `make release:prepare VERSION=${version}`
  const problems = unrecorded(record, built).map(
    line => `${line}; prepare the release with ${prepare}`,
  )
  const byNumber = new Map(record.entries.map(e => [e.number, e]))
  for (const b of built.entries) {
    const name = `entry ${b.number} (${b.id})`
    if (b.revised !== undefined) {
      problems.push(`${name} still carries revised; ${prepare} moves it into the record`)
    }
    const recorded = byNumber.get(b.number)
    if (!recorded) continue
    const kind = kindProblems(recorded, b)
    problems.push(...kind)
    const word = latestWord(recorded)
    if (kind.length === 0 && b.confidence !== word) {
      problems.push(
        `${name}'s confidence word is ${b.confidence}, and the record's latest is ${word}; prepare the release again with ${prepare}`,
      )
    }
    if (b.withdrawn !== (recorded.withdrawn !== undefined)) {
      problems.push(
        `${name} is ${b.withdrawn ? "" : "not "}withdrawn, and the record says ${recorded.withdrawn ? `it was withdrawn in ${recorded.withdrawn}` : "it isn't"}; prepare the release again with ${prepare}`,
      )
    }
  }

  const latest = record.releases.at(-1)?.version
  if (!record.releases.some(r => r.version === version)) {
    problems.push(`the record doesn't hold release ${version}; prepare it with ${prepare}`)
  } else if (latest !== version) {
    problems.push(`${version} isn't the record's latest release, ${latest}`)
  }

  if (isPatch(version)) {
    for (const entry of record.entries) {
      for (const what of recordsAt(entry, version)) {
        problems.push(
          `${version} is a patch release, which adds nothing, and records ${what} for entry ${entry.number} (${entry.id}); make it a minor release`,
        )
      }
    }
  }

  for (const change of confidenceChanges(record, version)) {
    if (!notesName(notes, change.number, change.word)) {
      problems.push(
        `the notes don't name the confidence change of entry ${change.number} (${change.id}) to ${change.word}: one item must hold "(${change.number})" and the word`,
      )
    }
  }
  return problems
}

/** The record as the file holds it: two-space JSON, as Prettier leaves it. */
export const formatRecord = (record: Published): string => `${JSON.stringify(record, null, 2)}\n`
