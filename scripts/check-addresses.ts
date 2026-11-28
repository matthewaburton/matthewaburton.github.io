// make addresses:check: every address in src/data/published.json still resolves in the
// built site, to a page or to a forward. A published address never disappears.

import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { missingAddresses, type Published } from "../src/lib/entries.ts"

const ROOT = join(import.meta.dirname, "..")
const DIST = join(ROOT, "dist")

if (!existsSync(DIST)) {
  console.error("addresses:check: dist/ not found; run make build first")
  process.exit(1)
}
const published = JSON.parse(
  readFileSync(join(ROOT, "src", "data", "published.json"), "utf8"),
) as Published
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
