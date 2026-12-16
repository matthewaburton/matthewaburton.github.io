// Front matter as the build reads it. Astro's content loader parses it with
// @astrojs/internal-helpers, a dependency of Astro's rather than of the site's, so it is
// found from Astro itself: whatever version Astro uses, this uses too.

import { createRequire } from "node:module"

const fromAstro = createRequire(createRequire(import.meta.url).resolve("astro"))
const helpers = fromAstro("@astrojs/internal-helpers/frontmatter") as {
  parseFrontmatter: (code: string) => { frontmatter: Record<string, unknown>; content: string }
}

/** A file's front matter and the text after it, as the build reads them; throws on bad YAML. */
export function readFrontMatter(text: string): { data: Record<string, unknown>; body: string } {
  const { frontmatter, content } = helpers.parseFrontmatter(text)
  return { data: frontmatter, body: content }
}
