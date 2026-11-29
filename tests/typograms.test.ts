// Diagrams in an entry's text (src/lib/typograms.ts): found in the Markdown, drawn by the
// typograms command, and set in the page as a figure with its caption.

import assert from "node:assert/strict"
import { test } from "node:test"
import {
  fillTypograms,
  renderTypogram,
  typogramCount,
  typogramSources,
} from "../src/lib/typograms.ts"

const BOXES = "+---+   +---+\n| a |-->| b |\n+---+   +---+"

/** A typogram block as the highlighter renders it, with or without its caption. */
const block = (caption?: string) =>
  `<pre class="astro-code" data-language="typogram"><code><span class="line">+---+</span></code></pre>` +
  (caption === undefined ? "" : `\n<p><em>${caption}</em></p>`)

test("every typogram in the Markdown is found, in order, and nothing else", () => {
  const markdown = [
    "Text.",
    "```typogram",
    BOXES,
    "```",
    "",
    "```toml",
    "a = 1",
    "```",
    "",
    "```typogram",
    "o-->o",
    "```",
  ].join("\n")
  assert.deepEqual(typogramSources(markdown), [BOXES, "o-->o"])
  assert.deepEqual(typogramSources("No diagrams here."), [])
})

test("a typogram renders to SVG without typograms' own stylesheet", () => {
  const svg = renderTypogram(BOXES)
  assert.match(svg, /^<svg[^>]*viewBox="[^"]+"/)
  assert.doesNotMatch(svg, /<style>|debug=|class="debug"|black/)
  assert.match(svg, /<line /)
})

test("each captioned block becomes a figure, its drawing named by its caption", () => {
  const html = `<p>Before.</p>\n${block("What to notice.")}\n<p>After.</p>`
  const filled = fillTypograms(html, ['<svg viewBox="0 0 1 1"></svg>'])
  assert.equal(
    filled,
    '<p>Before.</p>\n<figure class="typogram"><svg role="img" aria-labelledby="figure-1" viewBox="0 0 1 1"></svg>' +
      '<figcaption id="figure-1">What to notice.</figcaption></figure>\n<p>After.</p>',
  )
})

test("the blocks and the drawings must agree in number", () => {
  assert.throws(() => fillTypograms(block("One."), []), /more typograms/)
  assert.throws(() => fillTypograms(block("One."), ["<svg></svg>", "<svg></svg>"]), /fewer/)
})

test("a block is counted, and so is its caption", () => {
  assert.deepEqual(typogramCount(block("Caption.") + block()), { blocks: 2, captioned: 1 })
  assert.deepEqual(typogramCount("<p>None.</p>"), { blocks: 0, captioned: 0 })
})
