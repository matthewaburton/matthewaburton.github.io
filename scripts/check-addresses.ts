// make addresses:check: every address in src/data/published.json still resolves in the
// built site, to a page or to a forward. A published address never disappears.
//
//   node scripts/check-addresses.ts [site] [record]   dist/ and src/data/published.json by
//                                                     default

import { existsSync, readFileSync } from "node:fs"
import { join, relative, resolve } from "node:path"
import { missingAddresses, type Published } from "../src/lib/entries.ts"

const ROOT = join(import.meta.dirname, "..")
const DIST = process.argv[2] ? resolve(process.argv[2]) : join(ROOT, "dist")
const RECORD = process.argv[3]
  ? resolve(process.argv[3])
  : join(ROOT, "src", "data", "published.json")

if (!existsSync(DIST)) {
  console.error(`addresses:check: ${relative(ROOT, DIST)}/ not found; run make build first`)
  process.exit(1)
}
const published = JSON.parse(readFileSync(RECORD, "utf8")) as Published
const problems = missingAddresses(published, address =>
  existsSync(join(DIST, address, "index.html")),
)

if (problems.length > 0) {
  console.error(problems.map(problem => `  ${problem}`).join("\n"))
  console.error(`addresses:check: ${problems.length} problem(s)`)
  process.exit(1)
}
console.log(
  published.addresses.length === 0
    ? "addresses:check: no addresses are published yet"
    : `addresses:check: all ${published.addresses.length} published addresses resolve`,
)
