// The banned-phrase matcher (scripts/lib/patterns.ts), with made-up phrases; the real ones
// are in scripts/banned-phrases.txt.

import assert from "node:assert/strict"
import { test } from "node:test"
import { phrasePattern } from "../scripts/lib/patterns.ts"

const hits = (phrase: string, text: string) => [...text.matchAll(phrasePattern(phrase))].length

test("a phrase matches as whole words, ignoring case, with a space or hyphen as either", () => {
  for (const text of ["best-in-class", "Best in class", "best -\nin  class"]) {
    assert.equal(hits("best-in-class", text), 1, text)
  }
  for (const text of ["bestinclass", "best-in-classes", "the_best in class"]) {
    assert.equal(hits("best-in-class", text), 0, text)
  }
})

test("a quote in a phrase matches any form of it, straight or curly", () => {
  for (const text of ["can't stop", "can’t stop", "can‘t stop"]) {
    assert.equal(hits("can't stop", text), 1, text)
    assert.equal(hits("can’t stop", text), 1, text)
  }
  assert.equal(hits('the "best"', "the “best”"), 1)
  assert.equal(hits("can't stop", "cant stop"), 0)
})
