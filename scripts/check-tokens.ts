// make tokens:check: the design tokens are the only colors in the site, every token is
// used, every custom property a component reads exists, docs/design.md's tables agree
// with the tokens file, and a rule for a width uses the phone width or the width a row's
// columns need. See src/styles/tokens.ts.

import { execFileSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import {
  narrowRowContainer,
  phoneMedia,
  tokens,
  widerThanPhoneMedia,
} from "../src/styles/tokens-css.ts"
import { phoneWidth, phoneWidthAtLeast } from "../src/styles/tokens.ts"

process.chdir(join(import.meta.dirname, ".."))

const TOKENS_FILE = "src/styles/tokens.ts"
const GENERATOR = "src/styles/tokens-css.ts"
const DESIGN = "docs/design.md"
const CODE = /\.(astro|css|ts|js|mjs|svg|html)$/
// Upstream code, kept byte for byte, which sets no colors: GoatCounter's count.js, whose
// comments cite issues by number ("#487").
const UPSTREAM = new Set(["public/goatcounter/count.js"])

// A hex color (not an HTML character reference such as &#8594;) or a CSS color function.
const COLOR =
  /(?<!&)#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color-mix|color)\(/gi
const VAR_USE = /var\(\s*(--[\w-]+)/g
const PROPERTY_DEFINITION = /(?<![\w-])(--[\w-]+)\s*:/g

const problems: string[] = []
const all = tokens()

const files = execFileSync(
  "git",
  ["ls-files", "--cached", "--others", "--exclude-standard", "src", "public"],
  { encoding: "utf8" },
)
  .split("\n")
  .filter(file => CODE.test(file) && !UPSTREAM.has(file) && existsSync(file))

const lineOf = (text: string, index: number) => text.slice(0, index).split("\n").length

// 1. No color outside the tokens file.
for (const file of files) {
  if (file === TOKENS_FILE) continue
  const text = readFileSync(file, "utf8")
  for (const match of text.matchAll(COLOR)) {
    problems.push(
      `${file}:${lineOf(text, match.index)}: ${match[0]} is a color outside ${TOKENS_FILE}; use a token`,
    )
  }
}

// 2. Every token is used, and every custom property read is defined.
const defined = new Set(all.flatMap(token => (token.property ? [token.property] : [])))
const used = new Set<string>()
const reads: { file: string; line: number; name: string }[] = []
for (const file of files) {
  if (file === TOKENS_FILE || file === GENERATOR) continue
  const text = readFileSync(file, "utf8")
  for (const match of text.matchAll(VAR_USE)) {
    used.add(match[1]!)
    reads.push({ file, line: lineOf(text, match.index), name: match[1]! })
  }
  for (const match of text.matchAll(PROPERTY_DEFINITION)) defined.add(match[1]!)
}
for (const token of all) {
  if (token.property && !used.has(token.property)) {
    problems.push(`${TOKENS_FILE}: ${token.property} is never used; use it or remove it`)
  }
}
for (const read of reads) {
  if (!defined.has(read.name)) {
    problems.push(`${read.file}:${read.line}: var(${read.name}) is not a token`)
  }
}

// 3. docs/design.md's tables match: a row whose first cell is a token's name in backticks
// gives the token's values, in backticks, in order.
const byName = new Map(all.map(token => [token.doc, token]))
const rows = new Map<string, number>()
readFileSync(DESIGN, "utf8")
  .split("\n")
  .forEach((line, i) => {
    if (!line.startsWith("|")) return
    const cells = line
      .split("|")
      .slice(1, -1)
      .map(cell => cell.trim())
    const name = /^`([^`]+)`$/.exec(cells[0] ?? "")?.[1]
    if (name === undefined) return
    const where = `${DESIGN}:${i + 1}`
    const token = byName.get(name)
    if (!token) {
      problems.push(`${where}: \`${name}\` is not a token in ${TOKENS_FILE}`)
      return
    }
    rows.set(name, (rows.get(name) ?? 0) + 1)
    const values = cells.slice(1).flatMap(cell => /^`([^`]*)`$/.exec(cell)?.[1] ?? [])
    if (values.join("\n") !== token.values.join("\n")) {
      problems.push(
        `${where}: \`${name}\` reads ${values.join(" / ") || "(nothing)"}, but ${TOKENS_FILE} has ${token.values.join(" / ")}`,
      )
    }
  })
for (const token of all) {
  const count = rows.get(token.doc) ?? 0
  if (count === 0) problems.push(`${DESIGN}: no table row for \`${token.doc}\``)
  if (count > 1) problems.push(`${DESIGN}: \`${token.doc}\` has ${count} table rows`)
}

// 4. A media query on the page's width is layout-phone's, or its opposite, and a container
// query on a row's width, or its inline size, is layout-two's and layout-three's, as
// tokens-css.ts writes them, so a rule that changes at any of these widths can't drift from the
// tokens.
const MEDIA = [phoneMedia, widerThanPhoneMedia]
for (const file of files) {
  if (file === GENERATOR) continue
  const text = readFileSync(file, "utf8")
  for (const match of text.matchAll(/@media\s*([^{]*?)\s*\{/g)) {
    if (/width/.test(match[1]!) && !MEDIA.includes(match[1]!)) {
      problems.push(
        `${file}:${lineOf(text, match.index)}: @media ${match[1]} is neither layout-phone's ${phoneMedia} nor ${widerThanPhoneMedia}`,
      )
    }
  }
  for (const match of text.matchAll(/@container\s*([^{]*?)\s*\{/g)) {
    if (/width|inline-size/.test(match[1]!) && match[1] !== narrowRowContainer) {
      problems.push(
        `${file}:${lineOf(text, match.index)}: @container ${match[1]} isn't layout-two's and layout-three's ${narrowRowContainer}`,
      )
    }
  }
}

// 5. The phone width leaves a screen wider than a phone room for a row's margin and main
// column side by side, beside the page's padding and a classic scrollbar.
if (Number.parseFloat(phoneWidth) < Number.parseFloat(phoneWidthAtLeast)) {
  problems.push(
    `${TOKENS_FILE}: phoneWidth is ${phoneWidth}, under the ${phoneWidthAtLeast} a row's margin and main column need beside the page's padding and a scrollbar`,
  )
}

if (problems.length > 0) {
  console.error(problems.map(problem => `  ${problem}`).join("\n"))
  console.error(`tokens:check: ${problems.length} problem(s)`)
  process.exit(1)
}
console.log(
  `tokens:check: ${all.length} tokens, each used, the design tables match, and width rules use the phone and column widths`,
)
