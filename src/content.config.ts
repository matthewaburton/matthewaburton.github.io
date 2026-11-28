// The content collections. So far there is one: the numbered entries (src/lib/entries.ts).
//
// Its loader also holds the copy to the résumé export (src/lib/experience.ts): the
// committed export must pass the same rules as on import, and every citation must match it
// (the drift check). The loader runs on every build, sync and type check, so either
// failure stops them.
//
// Every build also writes the entries it loaded, by number and id, to build/entries.json,
// for make addresses:record (scripts/record-addresses.ts).
//
// With SITE_FIXTURES=1 (make fixtures:preview, and the tests), the entries come from
// tests/fixtures/entries/ and are held to tests/fixtures/published.json instead, and the
// list goes to build/fixtures/. astro.config.mjs builds that site apart from this one.

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { defineCollection } from "astro:content"
import { glob } from "astro/loaders"
import experienceData from "./data/experience.json"
import {
  checkEntries,
  checkText,
  entrySchema,
  type Entry,
  type EntryData,
  type Published,
  type Written,
} from "./lib/entries.ts"
import { checkCitations, loadExperience } from "./lib/experience.ts"

const FIXTURES = process.env.SITE_FIXTURES === "1"
const BASE = FIXTURES ? "./tests/fixtures/entries" : "./src/content/entries"
const RECORD = FIXTURES ? "tests/fixtures/published.json" : "src/data/published.json"
const LIST = FIXTURES ? "build/fixtures/" : "build/"
const files = glob({ pattern: "**/*.md", base: BASE })

const hasEntries = () =>
  existsSync(BASE) &&
  readdirSync(BASE, { recursive: true }).some(file => String(file).endsWith(".md"))

function writeList(root: URL, entries: Entry[]) {
  const dir = new URL(LIST, root)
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
      const all: Written[] = [...context.store.values()].map(stored => ({
        ...(stored.data as EntryData),
        id: stored.id,
        body: stored.body ?? "",
        html: stored.rendered?.html ?? "",
      }))
      const published = JSON.parse(
        readFileSync(new URL(RECORD, context.config.root), "utf8"),
      ) as Published
      const problems = [...checkEntries(all, published), ...checkText(all)]
      if (problems.length > 0) fail("The entries break the rules", problems)
      const citing = all.map(e => ({ copy: `entry ${e.number} (${e.id})`, cites: e.cites }))
      const drift = checkCitations(experience, citing)
      if (drift.length > 0) fail("The copy no longer matches the résumé export it cites", drift)
      writeList(context.config.root, all)
    },
  },
  schema: entrySchema,
})

export const collections = { entries }
