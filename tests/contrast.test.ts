import assert from "node:assert/strict"
import { test } from "node:test"
import { contrastRatio } from "../src/lib/contrast.ts"

test("black on white is 21:1, either way round", () => {
  assert.equal(contrastRatio("#000000", "#FFFFFF"), 21)
  assert.equal(contrastRatio("#FFFFFF", "#000000"), 21)
})

test("a color on itself is 1:1", () => {
  assert.equal(contrastRatio("#A63C14", "#A63C14"), 1)
})

test("a known pair measures as WCAG gives it", () => {
  // #767676 on white is the classic lightest gray that passes 4.5:1.
  assert.equal(contrastRatio("#767676", "#FFFFFF").toFixed(2), "4.54")
})

test("only #RRGGBB colors are accepted", () => {
  assert.throws(() => contrastRatio("#FFF", "#000000"))
})
