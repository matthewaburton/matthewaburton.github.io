// Typographic punctuation outside the Markdown (src/lib/typography.ts). Each expected value
// below is what the Markdown processor (satteri, with smart punctuation, as Astro runs it)
// makes of the same text set as a paragraph, so front matter reads as the body does. The
// fixture site checks the same thing end to end (tests/site.test.ts).

import assert from "node:assert/strict"
import { test } from "node:test"
import { cardOpening } from "../src/lib/card.ts"
import { smartPunctuation } from "../src/lib/typography.ts"

const AS_THE_MARKDOWN_SETS_IT: [string, string][] = [
  // Apostrophes: a possessive, a plural possessive, a contraction, a decade.
  ["The Predictioneer's Game skill", "The Predictioneer’s Game skill"],
  ["the teams' work", "the teams’ work"],
  ["it doesn't fit", "it doesn’t fit"],
  ["in the '90s", "in the ’90s"],
  // Quotes, paired by what stands on either side of them.
  ["the '90s' music", "the ‘90s’ music"],
  ["rock 'n' roll", "rock ‘n’ roll"],
  ['He said "hold the core."', "He said “hold the core.”"],
  ["She said 'hold the core.'", "She said ‘hold the core.’"],
  ['say:"Hold."', "say:“Hold.”"],
  [`'"hello"'`, "‘“hello”’"],
  [`"'hello'"`, "“‘hello’”"],
  ['(the "core")', "(the “core”)"],
  ["a dash—'quoted' here", "a dash—‘quoted’ here"],
  ['a dash—"quoted" here', "a dash—“quoted” here"],
  ['"Quote," she said.', "“Quote,” she said."],
  ["it's 'quoted', isn't it?", "it’s ‘quoted’, isn’t it?"],
  // Feet and inches; quotes of one kind don't nest; nothing opens right after ].
  [`5' 11"`, "5’ 11”"],
  ["'a 'b' c'", "’a ‘b’ c’"],
  ["[a]'b'", "[a]’b’"],
  // Dashes and ellipses.
  ["x -- y", "x – y"],
  ["x --- y", "x — y"],
  ["x ---- y", "x –– y"],
  ["wait...", "wait…"],
  ["a - b", "a - b"],
  // Nothing to do.
  ["Already ’curly’ “text”.", "Already ’curly’ “text”."],
  ["plain text", "plain text"],
]

test("text outside the Markdown is set as the Markdown sets the same text", () => {
  for (const [text, set] of AS_THE_MARKDOWN_SETS_IT) {
    assert.equal(smartPunctuation(text), set, JSON.stringify(text))
  }
})

test("what would be Markdown syntax stays text: only the punctuation changes", () => {
  // The processor would read these as a list item, a numbered list and emphasis; outside the
  // Markdown they are plain text, so they keep every character.
  assert.equal(smartPunctuation(" - a fragment's end"), " - a fragment’s end")
  assert.equal(smartPunctuation("1. starts like a list"), "1. starts like a list")
  assert.equal(smartPunctuation("*stars* and snake_case"), "*stars* and snake_case")
})

test("a piece of a longer line is set in the context of what precedes it", () => {
  // Alone, a quote before a space opens; after a word, it closes, as in "word" said.
  assert.equal(smartPunctuation('" said'), "“ said")
  assert.equal(smartPunctuation('" said', "d"), "” said")
  assert.equal(smartPunctuation("'s team", "x"), "’s team")
  assert.equal(smartPunctuation('"core"', " "), "“core”")
  // Only the last character counts, and it is never changed or returned.
  assert.equal(smartPunctuation('" said', `a "x' d`), "” said")
})

test("setting text twice changes nothing more", () => {
  for (const [text] of AS_THE_MARKDOWN_SETS_IT) {
    const once = smartPunctuation(text)
    assert.equal(smartPunctuation(once), once, JSON.stringify(text))
  }
})

test("the card sets the opening as the home page does", () => {
  const home = `---\ntitle: "Matt's work -- in brief"\nlede: He said "hold the core."\n---\n`
  assert.deepEqual(cardOpening(home), {
    title: "Matt’s work – in brief",
    lede: "He said “hold the core.”",
  })
})
