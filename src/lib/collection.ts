// The entries collection as pages read it. src/content.config.ts loads it and enforces its
// rules; src/lib/entries.ts holds the rules and the rendering helpers.

import { getCollection, render, type CollectionEntry } from "astro:content"
import { fillCrossRefs, inOrder, sections, type Entry, type Section } from "./entries.ts"
import { fillTypograms, renderTypogram, typogramSources } from "./typograms.ts"

export type Stored = CollectionEntry<"entries">

export const asEntry = (stored: Stored): Entry => ({ ...stored.data, id: stored.id })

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
