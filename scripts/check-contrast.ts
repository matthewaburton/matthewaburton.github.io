// make contrast:check: every pair declared in the tokens file's `contrast` meets its
// minimum in both themes, and docs/design.md's measured tables give the right ratios.
//
// The minimums are fixed: 4.5:1 for text, 3:1 for marks. When a pair fails, change the
// color, never the minimum.

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { contrastRatio } from "../src/lib/contrast.ts"
import { color, contrast } from "../src/styles/tokens.ts"

process.chdir(join(import.meta.dirname, ".."))

const DESIGN = "docs/design.md"
const MINIMUM = { text: 4.5, marks: 3 } as const
const THEMES = ["light", "dark"] as const
type ColorName = keyof typeof color

const problems: string[] = []
const measured = new Map<string, number>()
const key = (fg: string, bg: string, theme: string) => `${fg} on ${bg}, ${theme}`
let lowest = { pair: "", ratio: Infinity }

for (const kind of ["text", "marks"] as const) {
  for (const group of contrast[kind]) {
    for (const bg of group.on) {
      for (const fg of group.colors) {
        for (const theme of THEMES) {
          const ratio = contrastRatio(color[fg][theme], color[bg][theme])
          measured.set(key(fg, bg, theme), ratio)
          if (ratio < lowest.ratio) lowest = { pair: key(fg, bg, theme), ratio }
          if (ratio < MINIMUM[kind]) {
            problems.push(
              `${key(fg, bg, theme)} is ${ratio.toFixed(2)}:1; ${kind} needs ${MINIMUM[kind]}:1. Change the color, not the minimum.`,
            )
          }
        }
      }
    }
  }
}

// docs/design.md's measured tables: a header row "| On | `fg` | ... |", then rows
// "| `bg`, theme | ratio | ... |", each ratio rounded to two places.
const reported = new Set<string>()
let columns: string[] | null = null
readFileSync(DESIGN, "utf8")
  .split("\n")
  .forEach((line, i) => {
    if (!line.startsWith("|")) {
      columns = null
      return
    }
    const cells = line
      .split("|")
      .slice(1, -1)
      .map(cell => cell.trim())
    if (cells[0] === "On") {
      columns = cells.slice(1).map(cell => /^`([^`]+)`$/.exec(cell)?.[1] ?? cell)
      return
    }
    const row = /^`([^`]+)`, (light|dark)$/.exec(cells[0] ?? "")
    if (!columns || !row) return
    const [, bg, theme] = row as unknown as [string, ColorName, string]
    columns.forEach((fg, c) => {
      const pair = key(fg, bg, theme)
      const ratio = measured.get(pair)
      const where = `${DESIGN}:${i + 1}`
      if (ratio === undefined) {
        problems.push(`${where}: ${pair} is not a declared pair in the tokens file's contrast`)
        return
      }
      reported.add(pair)
      if (cells[c + 1] !== ratio.toFixed(2)) {
        problems.push(
          `${where}: ${pair} reads ${cells[c + 1] || "(nothing)"}, but measures ${ratio.toFixed(2)}`,
        )
      }
    })
  })
for (const pair of measured.keys()) {
  if (!reported.has(pair)) problems.push(`${DESIGN}: no measured ratio for ${pair}`)
}

if (problems.length > 0) {
  console.error(problems.map(problem => `  ${problem}`).join("\n"))
  console.error(`contrast:check: ${problems.length} problem(s)`)
  process.exit(1)
}
console.log(
  `contrast:check: ${measured.size / THEMES.length} pairs pass in both themes; the lowest is ${lowest.pair}, ${lowest.ratio.toFixed(2)}:1`,
)
