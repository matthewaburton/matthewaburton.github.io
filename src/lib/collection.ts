// The collections as pages read them: the entries, the home page's opening and current work.
// src/content.config.ts loads them and enforces their rules; src/lib/entries.ts and
// src/lib/home.ts hold the rules, and entries.ts the rendering helpers.
//
// Text from front matter is set with typographic punctuation here, as pages read it
// (src/lib/typography.ts), and never in a schema: Astro's content cache keeps what a schema
// produced until the file itself changes, so a schema's transform would go stale.

import { getCollection, getEntry, render, type CollectionEntry } from "astro:content"
import {
  fillCrossRefs,
  inOrder,
  sections,
  type Entry,
  type EntryData,
  type Section,
} from "./entries.ts"
import { fillTypograms, renderTypogram, typogramSources } from "./typograms.ts"
import { smartPunctuation } from "./typography.ts"

export type Stored = CollectionEntry<"entries">

/** An entry's front-matter text as a page prints it. */
function typeset(data: EntryData): EntryData {
  const text = {
    title: smartPunctuation(data.title),
    summary: smartPunctuation(data.summary),
    ...(data.withdrawn === undefined ? {} : { withdrawn: smartPunctuation(data.withdrawn) }),
  }
  if (data.kind === "note") return { ...data, ...text, reason: smartPunctuation(data.reason) }
  if (data.kind === "project" && data.install) {
    const install = data.install.map(place => ({ ...place, name: smartPunctuation(place.name) }))
    return { ...data, ...text, install }
  }
  return { ...data, ...text }
}

export const asEntry = (stored: Stored): Entry => ({ ...typeset(stored.data), id: stored.id })

/** The home page's opening, with its title and lede as the page prints them. */
export async function readOpening() {
  const opening = await getEntry("home", "home")
  if (!opening) return undefined
  const { title, lede } = opening.data
  return {
    ...opening,
    data: { ...opening.data, title: smartPunctuation(title), lede: smartPunctuation(lede) },
  }
}

/** Current work, if it is written, with each line as the page prints it. */
export async function readNow() {
  const now = await getEntry("now", "now")
  if (!now) return undefined
  const items = now.data.items.map(item => ({ ...item, text: smartPunctuation(item.text) }))
  return { ...now, data: { ...now.data, items } }
}

/** Every entry as stored, in writing order. */
export async function storedInOrder(): Promise<Stored[]> {
  return [...(await getCollection("entries"))].sort((a, b) => a.data.number - b.data.number)
}

/** Every entry, in writing order. */
export async function allEntries(): Promise<Entry[]> {
  return inOrder((await getCollection("entries")).map(asEntry))
}

export type Row = Section & { Content: Awaited<ReturnType<typeof render>>["Content"] }

/**
 * The entry's text as the rows of the ruled margin, with its cross-references filled in
 * and its typograms drawn. Each row renders through Astro, so images in the text are
 * handled as usual.
 */
export async function rowsOf(stored: Stored, entries: Entry[]): Promise<Row[]> {
  const rendered = stored.rendered ?? { html: "" }
  const svgs = typogramSources(stored.body ?? "").map(renderTypogram)
  const html = fillCrossRefs(fillTypograms(rendered.html, svgs), entries)
  return Promise.all(
    sections(html).map(async section => {
      const { Content } = await render({ ...stored, rendered: { ...rendered, html: section.html } })
      return { ...section, Content }
    }),
  )
}
