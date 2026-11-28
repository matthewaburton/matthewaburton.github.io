// Small helpers for reading the built site's HTML. Astro writes predictable markup, so
// patterns are enough here; nothing parses HTML written by hand.

import { readdirSync, statSync } from "node:fs"
import { join } from "node:path"

/** Every file under a directory, recursively. */
export function walk(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? walk(path) : [path]
  })
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
}

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, ref: string) => {
    if (ref[0] === "#") {
      const code =
        ref[1] === "x" || ref[1] === "X" ? Number.parseInt(ref.slice(2), 16) : Number(ref.slice(1))
      return String.fromCodePoint(code)
    }
    return ENTITIES[ref.toLowerCase()] ?? match
  })
}

/**
 * The text a reader gets from a page: its visible text, plus the alt, title, aria-label
 * and description text that screen readers and search results show.
 */
export function pageText(html: string): string {
  const attributes = [
    ...html.matchAll(/\s(?:alt|title|aria-label)\s*=\s*"([^"]*)"/gi),
    ...html.matchAll(/<meta\s+[^>]*name="description"[^>]*content="([^"]*)"/gi),
  ].map(match => match[1])
  const visible = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
  return decodeEntities([visible, ...attributes].join("\n")).replace(/[ \t\r\f\v]+/g, " ")
}
