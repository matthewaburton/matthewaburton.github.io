/**
 * Turns the design tokens into CSS custom properties, and lists them for the checks.
 *
 * Colors take their light values by default and their dark values when the reader's system
 * prefers dark, unless the theme switch has chosen; the switch sets data-theme on <html>.
 * Layout tokens take their phone values at or below the phone width.
 */

import * as t from "./tokens.ts"

export interface Token {
  /** The name in docs/design.md's tables. */
  doc: string
  /** The CSS custom property, or null for a value used only in a media or container query. */
  property: string | null
  /** As the tables give them: [value], [light, dark] or [wide, phone]. */
  values: readonly string[]
}

function group(prefix: string, entries: Record<string, string>): Token[] {
  return Object.entries(entries).map(([name, value]) => ({
    doc: `${prefix}-${name}`,
    property: `--${prefix}-${name}`,
    values: [value],
  }))
}

/** Every token, in the order the tokens file declares them. */
export function tokens(): Token[] {
  return [
    ...Object.entries(t.color).map(([name, v]) => ({
      doc: name,
      property: `--color-${name}`,
      values: [v.light, v.dark],
    })),
    ...group("font", t.font),
    ...group("weight", t.weight),
    ...group("text", t.text),
    ...group("leading", t.leading),
    ...group("tracking", t.tracking),
    ...group("measure", t.measure),
    ...group("space", t.space),
    ...Object.entries(t.layout).map(([name, v]: [string, { wide: string; phone?: string }]) => ({
      doc: `layout-${name}`,
      property: `--layout-${name}`,
      values: v.phone === undefined ? [v.wide] : [v.wide, v.phone],
    })),
    { doc: "layout-phone", property: null, values: [t.phoneWidth] },
    { doc: "layout-two", property: null, values: [t.twoColumnsWidth] },
    { doc: "layout-three", property: null, values: [t.threeColumnsWidth] },
    ...group("control", t.control),
    ...group("motion", t.motion),
  ]
}

const ROOT_FONT_SIZE = 16

/** A px length becomes rem, so it scales with the reader's font size; 2px or less stays. */
function toCss(value: string, unit = "rem"): string {
  return value.replace(/(\d*\.?\d+)px\b/g, (match, n: string) => {
    const px = Number(n)
    return px <= 2 ? match : `${Number((px / ROOT_FONT_SIZE).toFixed(5))}${unit}`
  })
}

/**
 * The media query for phone width. Media queries can't read custom properties, so the
 * width is written in; a rule elsewhere that changes at phone width uses this query as it
 * stands, and make tokens:check holds it to it.
 */
export const phoneMedia = `(max-width: ${toCss(t.phoneWidth, "em")})`

/** Wider than a phone: the opposite of phoneMedia, so the two meet with nothing between. */
export const widerThanPhoneMedia = `not all and ${phoneMedia}`

/**
 * The container query for a row with room for its margin and main column side by side, but
 * not its aside. Every row is a container named row (base.css), so it measures the very width
 * its columns wrap in. Like phoneMedia, the widths are written in, in rem as the layout's
 * lengths are, and make tokens:check holds base.css to them.
 */
export const narrowRowContainer = `row (${toCss(t.twoColumnsWidth)} <= width < ${toCss(t.threeColumnsWidth)})`

function block(selector: string, lines: string[], indent = ""): string {
  return `${indent}${selector} {\n${lines.map(l => `${indent}  ${l}`).join("\n")}\n${indent}}`
}

/** The stylesheet that defines every token. */
export function tokensCss(): string {
  const colors = (theme: "light" | "dark") => [
    `color-scheme: ${theme};`,
    ...Object.entries(t.color).map(([name, v]) => `--color-${name}: ${v[theme]};`),
  ]
  const all = tokens().filter(token => token.property !== null)
  const base = all
    .filter(token => !token.property!.startsWith("--color-"))
    .map(token => `${token.property}: ${toCss(token.values[0]!)};`)
  const phone = Object.entries(t.layout as Record<string, { wide: string; phone?: string }>)
    .filter(([, v]) => v.phone !== undefined)
    .map(([name, v]) => `--layout-${name}: ${toCss(v.phone!)};`)

  return [
    block(":root", [...colors("light"), ...base]),
    block(':root[data-theme="dark"]', colors("dark")),
    `@media (prefers-color-scheme: dark) {\n${block(':root:not([data-theme="light"])', colors("dark"), "  ")}\n}`,
    `@media ${phoneMedia} {\n${block(":root", phone, "  ")}\n}`,
    `@media (prefers-reduced-motion: reduce) {\n${block(":root", ["--motion-ease: 0s;"], "  ")}\n}`,
  ].join("\n\n")
}
