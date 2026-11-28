// The content collections. So far there is one: the numbered entries (src/lib/entries.ts).
//
// Its loader also holds the copy to the résumé export (src/lib/experience.ts): the
// committed export must pass the same rules as on import, and every citation must match it
// (the drift check). The loader runs on every build, sync and type check, so either
// failure stops them.
//
// Every build also writes the entries it loaded, by number and id, to build/entries.json,
// for make addresses:record (scripts/record-addresses.ts).

import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs"
import { defineCollection } from "astro:content"
import { glob } from "astro/loaders"
import experienceData from "./data/experience.json"
import published from "./data/published.json"
import { checkEntries, entrySchema, type Entry, type EntryData } from "./lib/entries.ts"
import { checkCitations, loadExperience } from "./lib/experience.ts"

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

const fail = (heading: string, problems: string[]): never => {
  throw new Error(`${heading}:\n${problems.map(p => `  ${p}`).join("\n")}`)
}

const entries = defineCollection({
  loader: {
    name: "entries",
    async load(context) {
      const experience = loadExperience(experienceData)
      // Before the first entry is written there is nothing to load.
      if (!hasEntries()) {
        context.store.clear()
        writeList(context.config.root, [])
        return
      }
      await files.load(context)
      const all: Entry[] = [...context.store.values()].map(stored => ({
        ...(stored.data as EntryData),
        id: stored.id,
      }))
      const problems = checkEntries(all, published)
      if (problems.length > 0) fail("The entries break the numbering rules", problems)
      const citing = all.map(e => ({ copy: `entry ${e.number} (${e.id})`, cites: e.cites }))
      const drift = checkCitations(experience, citing)
      if (drift.length > 0) fail("The copy no longer matches the résumé export it cites", drift)
      writeList(context.config.root, all)
    },
  },
  schema: entrySchema,
})

export const collections = { entries }
