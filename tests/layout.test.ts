// The ruled margin between phone width and the width a row's three columns need
// (docs/design.md, Layout): the widths come from the tokens, and base.css carries the rule
// that puts a wrapped aside under the main column's text. make tokens:check holds the
// stylesheet's queries to these strings; this checks that the rule is there at all.

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"
import {
  layout,
  phoneWidth,
  phoneWidthAtLeast,
  threeColumnsWidth,
  twoColumnsWidth,
} from "../src/styles/tokens.ts"
import { narrowRowContainer, tokensCss, widerThanPhoneMedia } from "../src/styles/tokens-css.ts"

const STYLES = join(import.meta.dirname, "..", "src", "styles")
const CSS = readFileSync(join(STYLES, "base.css"), "utf8")
const FONTS = readFileSync(join(STYLES, "fonts.css"), "utf8")
const px = (length: string) => Number.parseFloat(length)

test("the widths a row's columns need are the tokens' own, added up", () => {
  assert.equal(px(twoColumnsWidth), px(layout.margin.wide) + px(layout["main-min"].wide))
  assert.equal(px(threeColumnsWidth), px(twoColumnsWidth) + px(layout["aside-min"].wide))
  assert.equal(narrowRowContainer, "row (39.375rem <= width < 51.875rem)")
  assert.equal(widerThanPhoneMedia, "not all and (max-width: 45em)")
})

test("a screen wider than a phone always has room for a row's margin and main column", () => {
  // Both sides' padding, the two columns, and a classic scrollbar's 17px, Windows'.
  const pad = px(layout["page-pad"].wide)
  assert.equal(px(phoneWidthAtLeast), pad + px(twoColumnsWidth) + pad + 17)
  assert.ok(
    px(phoneWidth) >= px(phoneWidthAtLeast),
    `layout-phone is ${phoneWidth}, under the ${phoneWidthAtLeast} two columns need beside a scrollbar`,
  )
})

// A phone-width row can be as wide as the main column and an aside side by side, so only
// these keep the margin above the main column and the aside below it.
test("at phone width, the margin and the aside each take a line of their own", () => {
  assert.equal(layout.margin.phone, "100%")
  assert.equal(layout["aside-min"].phone, "100%")
})

test("every row is a container, so it measures the width its own columns wrap in", () => {
  assert.match(CSS, /\.row \{[^}]*container: row \/ inline-size;/)
})

// The container query's widths are in rem, the root's font size, and the phone width's media
// query is in em, the browser's own font size. They agree only while nothing sets the root's.
test("nothing sets the root's font size, so the row widths and the phone width agree", () => {
  const sheets = { "base.css": CSS, "fonts.css": FONTS, "tokens-css.ts": tokensCss() }
  const root = /^(html|:root)(\[[^\]]*\]|:[\w-]+(\([^)]*\))?)*$/
  let roots = 0
  for (const [name, sheet] of Object.entries(sheets)) {
    const text = sheet.replace(/\/\*[\s\S]*?\*\//g, "")
    for (const match of text.matchAll(/([^{};]+)\{([^{}]*)\}/g)) {
      if (!match[1]!.split(",").some(selector => root.test(selector.trim()))) continue
      roots++
      assert.doesNotMatch(match[2]!, /(^|[;\s])font(-size)?\s*:/, `${name}: ${match[1]!.trim()}`)
    }
  }
  assert.ok(roots > 0, "found no rule for html or :root")
})

// A column's padding and border fall inside its flex basis, so a wrapped aside's basis, the
// row less the margin, leaves it room beside the margin it is indented by.
test("every column counts its padding and border in its width", () => {
  for (const column of ["col-margin", "col-main", "col-aside"]) {
    assert.match(CSS, new RegExp(`(^|\\n)\\.${column} \\{[^}]*box-sizing: border-box;`), column)
  }
})

test("wider than a phone, a row too narrow for its aside puts it under the main column's text", () => {
  const start = CSS.indexOf(`@media ${widerThanPhoneMedia} {\n  @container ${narrowRowContainer} {`)
  assert.notEqual(start, -1, "base.css has no rule for a row too narrow for its aside")
  const end = CSS.indexOf("\n}\n", start)
  assert.notEqual(end, -1, "base.css never closes the rule for a row too narrow for its aside")
  const rule = CSS.slice(start, end)
  assert.match(rule, /:root \.row > \.col-aside:not\(:empty\) \{/)
  for (const declaration of [
    "flex-basis: calc(100% - var(--layout-margin));",
    "margin-left: var(--layout-margin);",
    "border-left: var(--layout-line) solid var(--color-margin);",
    "padding-top: 0;",
    "padding-right: var(--layout-main-pad);",
    "padding-left: var(--layout-main-pad);",
  ]) {
    assert.ok(rule.includes(declaration), declaration)
  }
  // A baseline row draws the line along its whole height, so the aside's own stretch of it
  // is hidden there, and keeps its width so the aside's text stays level.
  assert.match(
    rule,
    /:root \.row\.baseline > \.col-aside:not\(:empty\) \{\s*border-left-color: transparent;\s*\}/,
  )
})

test("an aside can shrink below its widest word, so it wraps where its width says", () => {
  assert.match(CSS, /(^|\n)\.col-aside \{[^}]*min-width: 0;/)
})
