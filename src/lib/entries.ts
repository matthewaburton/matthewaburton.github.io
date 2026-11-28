// Entries: the numbered notes, projects and lab entries. Each is a Markdown file in
// src/content/entries/ whose front matter follows `entrySchema`. `checkEntries` enforces
// the rules that span the whole collection; the collection's loader runs it on every
// build, so a broken rule fails the build.

import { z } from "astro/zod"

export const CONFIDENCE = ["settled", "holding", "open"] as const

/**
 * A citation of the résumé export: a bullet's id, or an entry's for its titles and dates,
 * then the fingerprint of the wording the copy was written against (src/lib/experience.ts).
 */
const citation = z
  .string()
  .regex(
    /^[a-z0-9-]+(?:\.[a-z0-9-]+)?@[0-9a-f]{8}$/,
    "a citation is id@fingerprint: org.bullet@0123abcd for a bullet, org@0123abcd for an entry's titles and dates",
  )

const common = {
  /** Given in writing order, permanent, never reused. */
  number: z.number().int().positive(),
  title: z.string().min(1),
  summary: z.string().min(1),
  /** The numbers of the entries this one connects to. */
  connects: z.array(z.number().int().positive()).default([]),
  /** Set once an entry is withdrawn: one sentence saying why. It keeps its number. */
  withdrawn: z.string().min(1).optional(),
  /** The résumé-export bullets the entry rests on (the drift check reads these). */
  cites: z.array(citation).default([]),
}

// Strict objects refuse unknown keys, so a misspelt field fails instead of vanishing.
// Notes and lab entries carry a confidence word; projects don't, and refuse one.
export const entrySchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("note"), confidence: z.enum(CONFIDENCE), ...common }),
  z.strictObject({ kind: z.literal("lab"), confidence: z.enum(CONFIDENCE), ...common }),
  z.strictObject({ kind: z.literal("project"), ...common }),
])

export type EntryData = z.infer<typeof entrySchema>
export type Entry = EntryData & { id: string }

/** What has been published: src/data/published.json. Nothing in it is ever removed. */
export interface Published {
  /** Every entry ever published, by number and file id. */
  entries: { number: number; id: string }[]
  /** Every address ever published. Each must keep resolving, to a page or a forward. */
  addresses: string[]
}

/** The rules that span the collection. Returns one line per problem. */
export function checkEntries(entries: Entry[], published: Published): string[] {
  const problems: string[] = []
  const byNumber = new Map<number, Entry[]>()
  for (const entry of entries) {
    byNumber.set(entry.number, [...(byNumber.get(entry.number) ?? []), entry])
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
