// The banned-phrase check: no phrase from scripts/banned-phrases.txt in what readers get.
//
//   node scripts/check-banned.ts --dist          the built site's text (make banned:check)
//   node scripts/check-banned.ts --file <path>   any text, such as release notes

import { existsSync, readFileSync } from "node:fs"
import { join, relative } from "node:path"
import { pageText, walk } from "./lib/html.ts"

const ROOT = join(import.meta.dirname, "..")
const LIST = join(ROOT, "scripts", "banned-phrases.txt")

const phrases = readFileSync(LIST, "utf8")
  .split("\n")
  .map(line => line.trim())
  .filter(line => line !== "" && !line.startsWith("#"))
  .map(phrase => ({
    phrase,
    pattern: new RegExp(
      `(?<![\\p{L}\\p{N}_])${phrase
        .split(/[\s-]+/)
        .map(word => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
        .join("[\\s-]+")}(?![\\p{L}\\p{N}_])`,
      "giu",
    ),
  }))

function find(source: string, text: string): string[] {
  return phrases.flatMap(({ phrase, pattern }) =>
    [...text.matchAll(pattern)].map(match => {
      const context = text
        .slice(Math.max(0, match.index - 30), match.index + match[0].length + 30)
        .replace(/\s+/g, " ")
        .trim()
      return `${source}: "${phrase}", in "...${context}..."`
    }),
  )
}

const [mode, arg] = process.argv.slice(2)
let problems: string[]
if (mode === "--dist") {
  const dist = join(ROOT, "dist")
  if (!existsSync(dist)) {
    console.error("banned:check: dist/ not found; run make build first")
    process.exit(1)
  }
  problems = walk(dist)
    .filter(path => path.endsWith(".html"))
    .flatMap(path => find(relative(ROOT, path), pageText(readFileSync(path, "utf8"))))
} else if (mode === "--file" && arg) {
  problems = find(arg, readFileSync(arg, "utf8"))
} else {
  console.error("usage: check-banned.ts --dist | --file <path>")
  process.exit(1)
}

if (problems.length > 0) {
  console.error(problems.map(problem => `  ${problem}`).join("\n"))
  console.error(
    `banned:check: ${problems.length} banned phrase(s). Show the quality instead of asserting it.`,
  )
  process.exit(1)
}
console.log(`banned:check ${mode}: clean (${phrases.length} phrases)`)
