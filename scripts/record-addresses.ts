// Records what a release publishes: every page address and entry number in the built site
// goes into src/data/published.json, which the address and entry checks then protect.
// Nothing already recorded is removed.
//
//   node scripts/record-addresses.ts          add what the build has (make addresses:record)
//   node scripts/record-addresses.ts --check  fail if the build has anything the record
//                                             lacks (make release, from v1.0.0)
//
// Nothing deploys before v1.0.0, so before then it refuses to record.

import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { join, relative, sep } from "node:path"
import { record, unrecorded, type Published } from "../src/lib/entries.ts"
import { walk } from "./lib/html.ts"

const ROOT = join(import.meta.dirname, "..")
const DIST = join(ROOT, "dist")
const LIST = join(ROOT, "build", "entries.json")
const RECORD = join(ROOT, "src", "data", "published.json")

function fail(message: string): never {
  console.error(`addresses:record: ${message}`)
  process.exit(1)
}

if (!existsSync(DIST) || !existsSync(LIST)) fail("no build found; run make build first")

/** Every page in the built site, as an address: dist/notes/a/index.html is /notes/a/. */
const addresses = walk(DIST)
  .map(path => relative(DIST, path).split(sep).join("/"))
  .filter(path => path === "index.html" || path.endsWith("/index.html"))
  .map(path => `/${path.slice(0, -"index.html".length)}`)

const built: Published = {
  entries: JSON.parse(readFileSync(LIST, "utf8")) as Published["entries"],
  addresses,
}
const published = JSON.parse(readFileSync(RECORD, "utf8")) as Published
const missing = unrecorded(published, built)

if (process.argv[2] === "--check") {
  if (missing.length > 0) {
    console.error(missing.map(line => `  ${line}`).join("\n"))
    fail(`${missing.length} unrecorded; run make addresses:record and commit the record`)
  }
  console.log("addresses:record --check: the record holds every address and entry number")
} else {
  const version = readFileSync(join(ROOT, "VERSION"), "utf8").trim()
  if (Number(version.split(".")[0]) < 1) {
    fail(`VERSION is ${version}: nothing deploys before 1.0.0, so nothing is recorded`)
  }
  if (missing.length === 0) {
    console.log("addresses:record: nothing new to record")
  } else {
    writeFileSync(RECORD, `${JSON.stringify(record(published, built), null, 2)}\n`)
    console.log(missing.map(line => `  ${line.replace("isn't recorded", "recorded")}`).join("\n"))
    console.log(`addresses:record: recorded ${missing.length}; commit src/data/published.json`)
  }
}
