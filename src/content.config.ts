// The content collections. So far there is one: the numbered entries (src/lib/entries.ts).
//
// Every build also writes the entries it loaded, by number and id, to build/entries.json,
// for make addresses:record (scripts/record-addresses.ts).

import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs"
import { defineCollection } from "astro:content"
import { glob } from "astro/loaders"
import published from "./data/published.json"
import { checkEntries, entrySchema, type Entry, type EntryData } from "./lib/entries.ts"

const BASE = "./src/content/entries"
const files = glob({ pattern: "**/*.md", base: BASE })

const hasEntries = () =>
  existsSync(BASE) &&
  readdirSync(BASE, { recursive: true }).some(file => String(file).endsWith(".md"))

function writeList(root: URL, entries: Entry[]) {
  const dir = new URL("build/", root)
  mkdirSync(dir, { recursive: true })
  const list = entries.map(({ number, id }) => ({ number, id })).sort((a, b) => a.number - b.number)
  writeFileSync(new URL("entries.json", dir), `${JSON.stringify(list, null, 2)}\n`)
}

const entries = defineCollection({
  loader: {
    name: "entries",
    async load(context) {
      // Before the first entry is written there is nothing to load.
      if (!hasEntries()) {
        context.store.clear()
        writeList(context.config.root, [])
        return
      }
      await files.load(context)
      const all = [...context.store.values()].map(stored => ({
        ...(stored.data as EntryData),
        id: stored.id,
      }))
      const problems = checkEntries(all, published)
      if (problems.length > 0) {
        throw new Error(
          `The entries break the numbering rules:\n${problems.map(p => `  ${p}`).join("\n")}`,
        )
      }
      writeList(context.config.root, all)
    },
  },
  schema: entrySchema,
})

export const collections = { entries }
