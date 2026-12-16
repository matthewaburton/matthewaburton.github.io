---
kind: note
number: 2
title: A note that states a rule
summary: The italic summary under a title says what the note argues.
confidence: settled
reason: The fixtures are built and checked on every run of the tests.
revised: A pending revision, which the next release moves into the record.
connects: [1, 3, 5]
---

Text before the first label sits in a row with an empty margin.

## problem

A statement under the problem label is set larger, in regular weight.

---

A thematic break starts a row with no label, for the argument that follows. Body text
holds `inline code`, **a stronger weight** and [a link](/notes/).

- A list sits in the main column.
- So does its second item.

```toml
# A code block is colored with the code tokens.
[colors.readable]
measure = "where it's drawn"
minimum = 4.5
surfaces = [
  "the background", "a selection", "the current line", "a changed line in a diff",
]
```

## therefore

Therefore: the statement that closes the argument is set larger as well.

## connects to

A note closes with a sentence that links onward: to [](/5/), and to [](/3/), which has no
page and is found in the index.
