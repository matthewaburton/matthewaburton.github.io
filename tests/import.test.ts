// make experience:import (scripts/import-experience.ts), run against a scratch résumé
// checkout and a scratch target. The export is invented, and so is the deny list's term.

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { exported, roles, type Loose } from "./fixtures/experience.ts"

const SCRIPT = join(import.meta.dirname, "..", "scripts", "import-experience.ts")
const COMMITTED = '{ "the copy": "committed earlier" }\n'

function scratch(raw?: Loose | string) {
  const dir = mkdtempSync(join(tmpdir(), "import-test-"))
  const list = join(dir, "terms.txt")
  writeFileSync(list, "# a made-up term\nzebra\n")
  const resume = join(dir, "resume")
  if (raw !== undefined) {
    mkdirSync(join(resume, "out", "site"), { recursive: true })
    const text = typeof raw === "string" ? raw : `${JSON.stringify(raw, null, 2)}\n`
    writeFileSync(join(resume, "out", "site", "profile.json"), text)
  }
  const target = join(dir, "experience.json")
  writeFileSync(target, COMMITTED)
  return {
    resume,
    target,
    run(...args: string[]) {
      const result = spawnSync("node", [SCRIPT, ...args], {
        env: { ...process.env, DENYLIST: list },
        encoding: "utf8",
      })
      return { status: result.status, output: result.stdout + result.stderr }
    },
    import() {
      return this.run(resume, target)
    },
    /** The target still holds what was committed before the import ran. */
    untouched: () => readFileSync(target, "utf8") === COMMITTED,
  }
}

test("a passing export is copied byte for byte", () => {
  const text = `${JSON.stringify(exported(), null, 2)}\n`
  const s = scratch(text)
  const { status, output } = s.import()
  assert.equal(status, 0, output)
  assert.equal(readFileSync(s.target, "utf8"), text)
  assert.match(output, /copied: the site profile, from résumé commit 0000000/)
  assert.match(s.import().output, /already current/)
})

test("without RESUME it refuses and says how to set it", () => {
  const s = scratch(exported())
  const { status, output } = s.run("", s.target)
  assert.equal(status, 1)
  assert.match(output, /set RESUME to the résumé repository's checkout/)
  assert.ok(s.untouched())
})

test("a missing export fails, and the committed copy is left alone", () => {
  const s = scratch()
  const { status, output } = s.import()
  assert.equal(status, 1)
  assert.match(output, /there is no export at .*out\/site\/profile\.json/)
  assert.match(output, /never used instead/)
  assert.ok(s.untouched())
})

test("a draft, an unknown format and an unrendered section are refused unwritten", () => {
  const unrendered = exported()
  unrendered.sections.push({ type: "summary", points: ["A summary."] })
  for (const [raw, reason] of [
    [{ ...exported(), draft: true }, /is a draft/],
    [{ ...exported(), schemaVersion: 3 }, /schemaVersion is 3/],
    [unrendered, /isn't rendered by the site/],
    ["{ not json", /isn't valid JSON/],
  ] as const) {
    const s = scratch(raw)
    const { status, output } = s.import()
    assert.equal(status, 1, output)
    assert.match(output, /refused; nothing was copied/)
    assert.match(output, reason)
    assert.ok(s.untouched())
  }
})

test("a deny-list term is refused without the term being shown", () => {
  const raw = exported()
  roles(raw)[0].bullets[1].text = "Led the zebra team."
  raw.sections.push({ type: "summary", points: ["zebra"] })
  const s = scratch(raw)
  const { status, output } = s.import()
  assert.equal(status, 1)
  assert.match(output, /holds a term from the deny list/)
  assert.doesNotMatch(output, /zebra/i)
  assert.ok(s.untouched())
})

test("a refused import never creates the target", () => {
  const s = scratch({ ...exported(), draft: true })
  const fresh = join(s.resume, "..", "fresh.json")
  assert.equal(s.run(s.resume, fresh).status, 1)
  assert.equal(existsSync(fresh), false)
})
