// make experience:import: copy the résumé export's `site` profile into the site.
//
//   node scripts/import-experience.ts <résumé checkout> <target>
//
// It copies the checkout's out/site/profile.json byte for byte, and only an export that
// may be committed: no deny-list term or banned phrase, never a draft, never a format the
// site doesn't know, and nothing the site doesn't render (src/lib/experience.ts). A
// missing file fails the import: it means the latest export didn't pass, and the committed
// copy is never used instead. The make target then checks every citation against the copy.

import { spawnSync } from "node:child_process"
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { readExperience } from "../src/lib/experience.ts"

const ROOT = join(import.meta.dirname, "..")

function refuse(problems: string[]): never {
  console.error("experience:import: refused; nothing was copied:")
  for (const problem of problems) console.error(`  ${problem}`)
  process.exit(1)
}

/** Run a check script from the checkout; true when it passes. Its own output explains. */
const passes = (...args: string[]) =>
  spawnSync("node", args, { cwd: ROOT, stdio: "inherit" }).status === 0

const [resume, targetArg] = process.argv.slice(2)
if (!resume) {
  refuse(["set RESUME to the résumé repository's checkout: make experience:import RESUME=<path>"])
}
if (!targetArg) refuse(["usage: import-experience.ts <résumé checkout> <target>"])

const source = join(resolve(resume), "out", "site", "profile.json")
if (!existsSync(source)) {
  refuse([
    `there is no export at ${source}`,
    "Run make export PROFILE=site in the résumé repository. A missing file means the latest",
    "export didn't pass, and the copy committed here is never used instead.",
  ])
}

// The deny list first, so no message below can repeat a term from the export.
if (!passes("scripts/check-deny.ts", "--file", source)) {
  refuse(["the export holds a term from the deny list"])
}
if (!passes("scripts/check-banned.ts", "--file", source))
  refuse(["the export holds a banned phrase"])

const bytes = readFileSync(source)
let raw: unknown
try {
  raw = JSON.parse(bytes.toString("utf8"))
} catch {
  refuse([`${source} isn't valid JSON`])
}
const { experience, problems } = readExperience(raw)
if (!experience) refuse(problems)

const target = resolve(targetArg)
const current = existsSync(target) && readFileSync(target).equals(bytes)
if (!current) writeFileSync(target, bytes)
console.log(
  `experience:import: ${current ? "already current" : "copied"}: the site profile, from résumé commit ${experience.source.commit.slice(0, 7)}, at ${targetArg}`,
)
