// The home page's copy (src/lib/home.ts): which entries Selected work may name.

import assert from "node:assert/strict"
import { test } from "node:test"
import type { Entry } from "../src/lib/entries.ts"
import { checkSelected } from "../src/lib/home.ts"

const entry = (number: number, extra: Partial<Entry> = {}): Entry =>
  ({
    kind: "project",
    number,
    id: `entry-${number}`,
    title: `Entry ${number}`,
    summary: "A summary.",
    repository: "https://example.com/repo",
    connects: [],
    cites: [],
    ...extra,
  }) as Entry

test("Selected work may name any current entry, in any order", () => {
  assert.deepEqual(checkSelected([3, 1], [entry(1), entry(2), entry(3)]), [])
  assert.deepEqual(checkSelected([], [entry(1)]), [])
})

test("Selected work can't name a missing or withdrawn entry, or one twice", () => {
  const entries = [entry(1), entry(2, { withdrawn: "It was superseded." })]
  assert.deepEqual(checkSelected([9, 2, 1, 1], entries), [
    "src/content/home.md selects entry 9, which doesn't exist",
    "src/content/home.md selects entry 2, which is withdrawn",
    "src/content/home.md selects entry 1 twice",
  ])
})
