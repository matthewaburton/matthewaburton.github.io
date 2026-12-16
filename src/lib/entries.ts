// Entries: the numbered notes, projects and lab entries. Each is a Markdown file in
// src/content/entries/ whose front matter follows `entrySchema`. `checkEntries` and
// `checkText` enforce the rules that span the whole collection; the collection's loader
// runs them on every build, so a broken rule fails the build.
//
// The rest renders an entry: its address, its cross-references, and its text split into
// the rows of the ruled margin.

import { z } from "astro/zod"
import { citation } from "./experience.ts"
import { typogramCount } from "./typograms.ts"

export const CONFIDENCE = ["settled", "holding", "open"] as const

const common = {
  /**
   * Given in writing order: the order entries are published. A draft's number is a working
   * label; once published, a number is permanent and never reused.
   */
  number: z.number().int().positive(),
  title: z.string().min(1),
  summary: z.string().min(1),
  /** The numbers of the entries this one connects to. */
  connects: z.array(z.number().int().positive()).default([]),
  /** Set once an entry is withdrawn: one sentence saying why. It keeps its number. */
  withdrawn: z.string().min(1).optional(),
  /** The résumé-export bullets the entry rests on (the drift check reads these). */
  cites: z.array(citation).default([]),
  /** Marks a draft, which builds only on the drafts branch (src/lib/drafts.ts). */
  draft: z.literal(true).optional(),
}

/** An https:// address; `what` names it in the error. */
const https = (what: string) =>
  z.string().regex(/^https:\/\/[^\s]+$/, `${what} is an https:// address`)

// Strict objects refuse unknown keys, so a misspelt field fails instead of vanishing.
// Notes and lab entries carry a confidence word; projects don't, and refuse one. A note
// gives one sentence of reason for its word, shown atop its page; a lab entry has no page.
// A project links to its public repository and, where they exist, to its own site, its
// documentation and the places it is installed from, each named. Only projects take links.
export const entrySchema = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("note"),
    confidence: z.enum(CONFIDENCE),
    reason: z.string().min(1),
    ...common,
  }),
  z.strictObject({ kind: z.literal("lab"), confidence: z.enum(CONFIDENCE), ...common }),
  z.strictObject({
    kind: z.literal("project"),
    repository: https("a repository"),
    site: https("a site").optional(),
    documentation: https("documentation").optional(),
    install: z
      .array(z.strictObject({ name: z.string().min(1), url: https("an install address") }))
      .min(1)
      .optional(),
    ...common,
  }),
])

export type EntryData = z.infer<typeof entrySchema>
export type Entry = EntryData & { id: string }

/** A file name, which is also the entry's address: lowercase words joined by hyphens. */
const FILE_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/**
 * The entry's own address: /notes/<file name>/ or /projects/<file name>/. A lab entry has
 * no page, so no address.
 */
export function addressOf(entry: Entry): string | undefined {
  if (entry.kind === "note") return `/notes/${entry.id}/`
  if (entry.kind === "project") return `/projects/${entry.id}/`
  return undefined
}

/** Where a cross-reference goes: the entry's address, or a lab entry's row in the index. */
export const hrefOf = (entry: Entry): string => addressOf(entry) ?? `/notes/#${entry.number}`

/** How a cross-reference reads: "Critical Rhino (1)". */
export const refText = (entry: Entry): string => `${entry.title} (${entry.number})`

/** Every entry, in writing order. */
export const inOrder = <T extends { number: number }>(entries: T[]): T[] =>
  [...entries].sort((a, b) => a.number - b.number)

/** What has been published: src/data/published.json. Nothing in it is ever removed. */
export interface Published {
  /** Every entry ever published, by number and file id. */
  entries: { number: number; id: string }[]
  /** Every address ever published. Each must keep resolving, to a page or a forward. */
  addresses: string[]
}

/**
 * The rules that span the collection. Returns one line per problem. Only where `drafts` is
 * allowed (the drafts branch, outside CI) may an entry be a draft, or the numbers have a
 * gap; everywhere else the numbers run from 1 without one.
 */
export function checkEntries(
  entries: Entry[],
  published: Published,
  { drafts = false }: { drafts?: boolean } = {},
): string[] {
  const problems: string[] = []
  const byNumber = new Map<number, Entry[]>()
  for (const entry of entries) {
    byNumber.set(entry.number, [...(byNumber.get(entry.number) ?? []), entry])
    if (!FILE_NAME.test(entry.id)) {
      problems.push(
        `${entry.id}: an entry's file name is its address, so it is lowercase words joined by hyphens, directly in src/content/entries/`,
      )
    }
  }

  for (const [number, holders] of byNumber) {
    if (holders.length > 1) {
      const ids = holders
        .map(e => e.id)
        .sort()
        .join(", ")
      problems.push(
        `number ${number} is given to more than one entry (${ids}); numbers are never shared`,
      )
    }
  }

  for (const entry of entries) {
    for (const target of entry.connects) {
      const found = byNumber.get(target)?.[0]
      if (target === entry.number) problems.push(`${entry.id} connects to itself`)
      else if (!found) problems.push(`${entry.id} connects to entry ${target}, which doesn't exist`)
      else if (found.withdrawn)
        problems.push(`${entry.id} connects to entry ${target}, which is withdrawn`)
    }
  }

  if (!drafts) {
    for (const entry of entries.filter(e => e.draft)) {
      problems.push(
        `${entry.id} is a draft (draft: true), and drafts build only on the drafts branch, never in CI; make entry:publish copies a finished one without its marker`,
      )
    }
    const highest = Math.max(0, ...byNumber.keys())
    for (let number = 1; number <= highest; number++) {
      if (!byNumber.has(number)) {
        problems.push(`no entry has number ${number}; published numbers run from 1 without a gap`)
      }
    }
  }

  for (const record of published.entries) {
    const current = byNumber.get(record.number)?.[0]
    if (!current) {
      problems.push(
        `entry ${record.number} (${record.id}) was published and is gone; withdraw an entry instead of deleting it`,
      )
    } else if (current.id !== record.id) {
      problems.push(
        `entry ${record.number} was published as ${record.id}, and ${current.id} now has its number; numbers are never reused`,
      )
    }
  }

  return problems
}

/** An entry with its text: the Markdown as written, and the HTML it renders to. */
export type Written = Entry & { body: string; html: string }

/**
 * A link to an entry's short address, as Markdown renders `[](/2/)`. Its words are
 * captured so a link written with words of its own can be refused.
 */
const SHORT_LINK = /<a href="\/(\d+)(\/?)"[^>]*>([\s\S]*?)<\/a>/g

/**
 * The rules for an entry's text. A cross-reference in the text is written `[](/2/)`, and the
 * page fills in the title and number; it must resolve, and the entry it names must be in
 * `connects`, so the "connects to" list and the index show every connection. The title is
 * the page's only top-level heading. A lab entry has no page, so it has no text.
 */
export function checkText(entries: Written[]): string[] {
  const problems: string[] = []
  const byNumber = new Map(entries.map(e => [e.number, e]))
  for (const entry of entries) {
    if (entry.kind === "lab") {
      if (entry.body.trim() !== "") {
        problems.push(
          `${entry.id} is a lab entry, which has no page, so its text would never be shown; say what it is in its summary`,
        )
      }
      continue
    }
    if (entry.withdrawn) continue
    if (/<h1[\s>]/.test(entry.html)) {
      problems.push(
        `${entry.id} has a top-level heading (#) in its text; the title is the only one, so start each section with ##`,
      )
    }
    const { blocks, captioned } = typogramCount(entry.html)
    if (captioned < blocks) {
      problems.push(
        `${entry.id} has a typogram without its caption; follow each with a paragraph in italics that says what to notice`,
      )
    }
    for (const [, digits, slash, words] of entry.html.matchAll(SHORT_LINK)) {
      const number = Number(digits)
      const target = byNumber.get(number)
      const where = `${entry.id} links to /${digits}${slash}`
      if (words!.trim() !== "" || slash === "") {
        problems.push(
          `${where}; write a cross-reference as [](/${number}/), and the page fills in the title and number`,
        )
      } else if (number === entry.number) problems.push(`${where}, which is itself`)
      else if (!target) problems.push(`${where}, and entry ${number} doesn't exist`)
      else if (target.withdrawn) problems.push(`${where}, and entry ${number} is withdrawn`)
      else if (!entry.connects.includes(number)) {
        problems.push(`${where}; add ${number} to its connects, so every connection is listed`)
      }
    }
  }
  return problems
}

/**
 * The text with each cross-reference filled in: `[](/2/)` becomes "Title (2)", linked to
 * the entry's address. It runs as the page renders, so a renamed entry is never shown
 * under its old title. `checkText` has already refused any that don't resolve.
 */
export function fillCrossRefs(html: string, entries: Entry[]): string {
  const byNumber = new Map(entries.map(e => [e.number, e]))
  return html.replace(SHORT_LINK, (link, digits: string, slash: string, words: string) => {
    const target = byNumber.get(Number(digits))
    if (!target || slash === "" || words.trim() !== "") return link
    return `<a class="xref" href="${hrefOf(target)}">${escapeHtml(refText(target))}</a>`
  })
}

/** Text made safe to place in HTML. */
export const escapeHtml = (text: string): string =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

/** One row of an entry's text: a margin label, if it has one, and what follows it. */
export interface Section {
  /** The heading's inner HTML, which the margin shows. */
  label?: string
  /** The heading's id, so the section can be linked to. */
  id?: string
  html: string
}

const VOID = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "source",
  "track",
  "wbr",
])
const TAG = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][a-zA-Z0-9-]*)\b[^>]*?(\/?)>/g

/**
 * An entry's text, split into the rows of the ruled margin. A level-2 heading (`## problem`)
 * starts a row and becomes its margin label; a thematic break (`---`) starts a row with no
 * label. Only headings and breaks at the top level split the text, never one inside a list
 * or a quotation.
 */
export function sections(html: string): Section[] {
  const out: Section[] = []
  let current: Section = { html: "" }
  let depth = 0
  let cursor = 0
  let label: { start: number; id?: string } | undefined

  const close = (end: number) => {
    current.html = (current.html + html.slice(cursor, end)).trim()
    if (current.label !== undefined || current.html !== "") out.push(current)
  }

  for (const match of html.matchAll(TAG)) {
    const [tag, closing, rawName, selfClosing] = match
    if (rawName === undefined) continue
    const name = rawName.toLowerCase()
    if (closing) {
      depth -= 1
      if (depth === 0 && label && name === "h2") {
        current = { label: html.slice(label.start, match.index).trim(), html: "" }
        if (label.id !== undefined) current.id = label.id
        cursor = match.index + tag.length
        label = undefined
      }
      continue
    }
    if (depth === 0 && (name === "h2" || name === "hr")) {
      close(match.index)
      current = { html: "" }
      cursor = match.index + tag.length
      if (name === "h2") {
        const id = /\sid="([^"]*)"/.exec(tag)?.[1]
        label = { start: cursor, ...(id !== undefined && { id }) }
      }
    }
    if (!VOID.has(name) && !selfClosing) depth += 1
  }
  close(html.length)
  return out
}

/** What the build has that the record lacks: one line per entry number or address. */
export function unrecorded(published: Published, built: Published): string[] {
  const numbers = new Set(published.entries.map(e => e.number))
  const addresses = new Set(published.addresses)
  return [
    ...built.entries
      .filter(e => !numbers.has(e.number))
      .map(e => `entry ${e.number} (${e.id}) isn't recorded`),
    ...built.addresses.filter(a => !addresses.has(a)).map(a => `address ${a} isn't recorded`),
  ]
}

/**
 * The record with everything the build has added. Nothing already recorded is removed or
 * changed; entries are sorted by number and addresses alphabetically.
 */
export function record(published: Published, built: Published): Published {
  const numbers = new Set(published.entries.map(e => e.number))
  return {
    entries: [...published.entries, ...built.entries.filter(e => !numbers.has(e.number))]
      .map(({ number, id }) => ({ number, id }))
      .sort((a, b) => a.number - b.number),
    addresses: [...new Set([...published.addresses, ...built.addresses])].sort(),
  }
}

/**
 * Published addresses that no longer resolve. `exists` says whether the built site has a
 * page (or a forward) at an address. Addresses start and end with a slash.
 */
export function missingAddresses(
  published: Published,
  exists: (address: string) => boolean,
): string[] {
  return published.addresses.flatMap(address => {
    if (!/^\/(?:.+\/)?$/.test(address))
      return [`${address} is not an address: it must start and end with /`]
    return exists(address) ? [] : [`${address} was published and no longer resolves; add a forward`]
  })
}
