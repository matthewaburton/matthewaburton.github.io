// Diagrams drawn in plain text. An entry writes one as a fenced block in the language
// `typogram`, followed by its caption, a paragraph in italics (docs/design.md, Figures).
// The page renders the block with typograms, at build time, into a figure: the SVG
// without typograms' own stylesheet, so the site's CSS draws it in the theme's colors.

import { spawnSync } from "node:child_process"
import { fileURLToPath } from "node:url"

/** Registers the fence language with the highlighter, which leaves the text as it is. */
export const typogramLanguage = {
  name: "typogram",
  scopeName: "text.typogram",
  patterns: [],
  repository: {},
}

const FENCE = /^```typogram[^\S\n]*\n([\s\S]*?)\n```[^\S\n]*$/gm

/** The source of every typogram in an entry's Markdown, in order. */
export const typogramSources = (markdown: string): string[] =>
  [...markdown.matchAll(FENCE)].map(match => match[1]!)

// A rendered block, then the italic paragraph that captions it.
const BLOCK = /<pre[^>]*data-language="typogram"[^>]*>[\s\S]*?<\/pre>/g
const CAPTIONED =
  /<pre[^>]*data-language="typogram"[^>]*>[\s\S]*?<\/pre>\s*<p><em>([\s\S]*?)<\/em><\/p>/g

/** How many typograms the rendered text holds, and how many have their caption. */
export function typogramCount(html: string): { blocks: number; captioned: number } {
  return { blocks: html.match(BLOCK)?.length ?? 0, captioned: html.match(CAPTIONED)?.length ?? 0 }
}

/** A third of the drawing's scale, so its text is the size of an aside (Entry.astro). */
const ZOOM = "0.3333"

/** Render one typogram to SVG with the typograms command, without its stylesheet. */
export function renderTypogram(source: string): string {
  const cli = fileURLToPath(new URL("./typograms-cli.mjs", import.meta.resolve("typograms")))
  const result = spawnSync(process.execPath, [cli, "--zoom", ZOOM], {
    input: source,
    encoding: "utf8",
  })
  if (result.status !== 0) {
    throw new Error(`typograms couldn't render a diagram: ${result.stderr.trim()}`)
  }
  return result.stdout
    .replace(/<style>[\s\S]*?<\/style>/, "")
    .replace(/<svg[^>]*>/, tag => tag.replace(/\s(?:debug|class)="[^"]*"/g, ""))
    .trim()
}

/**
 * Each rendered typogram block and its caption, replaced by a figure holding the SVG.
 * The SVG is named by its caption.
 */
export function fillTypograms(html: string, svgs: string[]): string {
  let index = 0
  const filled = html.replace(CAPTIONED, (_block, caption: string) => {
    const svg = svgs[index]
    if (svg === undefined) throw new Error("more typograms in the text than were rendered")
    index += 1
    const id = `figure-${index}`
    const named = svg.replace("<svg", `<svg role="img" aria-labelledby="${id}"`)
    return `<figure class="typogram">${named}<figcaption id="${id}">${caption}</figcaption></figure>`
  })
  if (index !== svgs.length) throw new Error("fewer captioned typograms in the text than rendered")
  return filled
}
