---
kind: project
number: 13
title: Pinax
summary: A Go library that draws a repository's banner, social preview and mark as SVG, each on the same drafting sheet, so that the repositories that use it read as a set.
repository: https://github.com/mab-go/pinax
documentation: https://pkg.go.dev/github.com/mab-go/pinax
connects: [1, 2, 5, 9, 14]
---

## problem

[](/9/) and [](/14/) drew their banners with programs rather than by hand, on the same
drafting sheet: a double border, a title block, grain and darkened edges. The code for the
sheet was copied between the two programs, and every other repository that wanted the look
would have needed a copy of its own.

## approach

Pinax takes the sheet out into a library. A repository's banner is a small Go program of its
own: it draws the repository's idea and hands it to Pinax, which places it on the sheet and
writes the banner, the social preview and the mark. Pinax holds no drawing style; each
repository's drawing is its own.

The SVGs change only through code. Run with `-check`, a banner program writes nothing, and
fails if a committed file is missing or differs from what it would draw, so CI catches a
drawing edited by hand or a program changed without redrawing.

That check needs the same bytes on every machine. On a CPU with a fused multiply-add, such
as arm64, Go may compute `x + y*z` with one rounding instead of two, which can move a
coordinate by a tenth. Pinax rounds each product before it reaches a sum, a check reads the
compiled code for fused instructions, and CI compares the output on amd64 and arm64.

Lettering is set as outlines from three embedded fonts, so a banner looks the same whatever
fonts its viewer has, and a title block refuses lettering that doesn't fit its space. Marks
meant to look drawn by hand, lines that waver and circles that overrun, are seeded, so they
too come out the same on every run.

## connects to

[](/1/), [](/2/) and [](/5/) draw their banners with it, as do the two projects it came
from.
