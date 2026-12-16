---
kind: project
number: 1
title: A project
summary: A project's summary says what it is and what it does, in a sentence or two.
repository: https://github.com/matthewaburton/matthewaburton.github.io
site: https://example.com/a-project/
documentation: https://example.com/a-project/docs/
install:
  - name: A "marketplace"
    url: https://example.com/marketplace/a-project
  - name: Another place
    url: https://example.org/a-project
connects: [2]
---

## problem

A project page opens with the problem, under a label in the margin.

## approach

Then the approach. A cross-reference in the text, such as [](/2/), is written as an empty
link to the entry's short address, and the page fills in its title and number.

A diagram is written as a typogram, then a caption in italics:

```typogram
+--------+       +-------+
| source +------>|  SVG  |
+--------+       +---+---+
                     |
                     o
```

_A typogram is drawn at build time in the theme's ink; its caption says what to notice._
