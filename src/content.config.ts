// The content collections: the numbered entries (src/lib/entries.ts), and the home page's
// opening and current work (src/lib/home.ts).
//
// The loaders of the entries and the opening also hold the copy to the résumé export
// (src/lib/experience.ts): the committed export must pass the same rules as on import, and
// every citation must match it (the drift check). The loaders run on every build, sync and
// type check, so either failure stops them.
//
// The loader also checks the record of what has been published (src/lib/record.ts), and
// every build writes the entries it loaded to build/entries.json: each one's number, id,
// kind, confidence word, whether it is withdrawn and any pending revision, for make
// release:prepare and make release (scripts/release-prepare.ts and scripts/release.ts),
// which compare them with the record.
//
// Drafts, and gaps in the numbers, build only on the drafts branch and never in CI
// (src/lib/drafts.ts).
//
// With SITE_FIXTURES=1 (make fixtures:preview, and the tests), the entries come from
// tests/fixtures/entries/ and are held to tests/fixtures/published.json instead, the list
// goes to build/fixtures/, and the opening and current work come from tests/fixtures/ too.
// astro.config.mjs builds that site apart from this one.

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { defineCollection } from "astro:content"
import { glob } from "astro/loaders"
import experienceData from "./data/experience.json"
import {
  checkEntries,
  checkText,
  entrySchema,
  type Entry,
  type EntryData,
  type Written,
} from "./lib/entries.ts"
import { draftsAllowed } from "./lib/drafts.ts"
import { checkCitations, loadExperience, type Citing } from "./lib/experience.ts"
import { nowSchema, openingSchema } from "./lib/home.ts"
import { parseRecord, type BuiltEntry, type Published } from "./lib/record.ts"

const FIXTURES = process.env.SITE_FIXTURES === "1"
const BASE = FIXTURES ? "./tests/fixtures/entries" : "./src/content/entries"
const RECORD = FIXTURES ? "tests/fixtures/published.json" : "src/data/published.json"
const LIST = FIXTURES ? "build/fixtures/" : "build/"
const COPY = FIXTURES ? "./tests/fixtures" : "./src/content"
const files = glob({ pattern: "**/*.md", base: BASE })

const hasEntries = () =>
  existsSync(BASE) &&
  readdirSync(BASE, { recursive: true }).some(file => String(file).endsWith(".md"))

function writeList(root: URL, entries: Entry[]) {
  const dir = new URL(LIST, root)
  mkdirSync(dir, { recursive: true })
  const list: BuiltEntry[] = entries
    .map(entry => ({
      number: entry.number,
      id: entry.id,
      kind: entry.kind,
      ...("confidence" in entry && { confidence: entry.confidence }),
      withdrawn: entry.withdrawn !== undefined,
      ...(entry.kind === "note" && entry.revised !== undefined && { revised: entry.revised }),
    }))
    .sort((a, b) => a.number - b.number)
  writeFileSync(new URL("entries.json", dir), `${JSON.stringify(list, null, 2)}\n`)
}

/** The record, held to its rules (src/lib/record.ts). */
function readRecord(root: URL): Published {
  const { record, problems } = parseRecord(JSON.parse(readFileSync(new URL(RECORD, root), "utf8")))
  if (!record || problems.length > 0)
    return fail(`The record (${RECORD}) breaks its rules`, problems)
  return record
}

const fail = (heading: string, problems: string[]): never => {
  throw new Error(`${heading}:\n${problems.map(p => `  ${p}`).join("\n")}`)
}

/** The drift check, run against the committed export once it passes the import rules. */
function checkDrift(citing: Citing[]) {
  const drift = checkCitations(loadExperience(experienceData), citing)
  if (drift.length > 0) fail("The copy no longer matches the résumé export it cites", drift)
}

const entries = defineCollection({
  loader: {
    name: "entries",
    async load(context) {
      // The record is checked even before the first entry is written, when there is
      // nothing to load: an entry it holds can't be gone.
      const published = readRecord(context.config.root)
      const drafts = draftsAllowed(fileURLToPath(context.config.root))
      if (!hasEntries()) {
        context.store.clear()
        const gone = checkEntries([], published, { drafts })
        if (gone.length > 0) fail("The entries break the rules", gone)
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
      const problems = [...checkEntries(all, published, { drafts }), ...checkText(all)]
      if (problems.length > 0) fail("The entries break the rules", problems)
      checkDrift(all.map(e => ({ copy: `entry ${e.number} (${e.id})`, cites: e.cites })))
      writeList(context.config.root, all)
    },
  },
  schema: entrySchema,
})

const opening = glob({ pattern: "home.md", base: COPY })

const home = defineCollection({
  loader: {
    name: "home",
    async load(context) {
      await opening.load(context)
      const stored = context.store.get("home")
      if (!stored) return fail("The home page has no opening", [`write ${COPY}/home.md`])
      const { cites } = stored.data as { cites: string[] }
      checkDrift([{ copy: `the home page opening (${COPY}/home.md)`, cites }])
    },
  },
  schema: openingSchema,
})

const currentWork = glob({ pattern: "now.md", base: COPY })

const now = defineCollection({
  loader: {
    name: "now",
    async load(context) {
      // Until current work is written, the home page leaves it out.
      if (!existsSync(new URL(`${COPY}/now.md`, context.config.root))) return context.store.clear()
      await currentWork.load(context)
    },
  },
  schema: nowSchema,
})

export const collections = { entries, home, now }
