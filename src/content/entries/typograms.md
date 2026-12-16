---
kind: project
number: 6
title: typograms
summary: A TypeScript fork of typograms, which turns diagrams drawn in plain text into SVG, kept with its features frozen and its output checked against the original's, byte for byte.
repository: https://github.com/mab-js/typograms
site: https://mab-js.github.io/typograms/
connects: [1, 3]
---

## the original

typograms turns a diagram drawn in plain text, with boxes, lines and arrows typed as
ordinary characters, into SVG. Its format trades the expressiveness of SVG for text that is easy to edit, store and send. Google built it, and archived it in January 2025.

## problem

Once the project was archived, it received no more fixes, and the copy of the library that pages loaded lived at an address that could disappear
without notice.

## added

The fork began by locking the original in place. Its last commit is tagged, and a test
suite renders every diagram in the original's documentation with the original renderer and
requires the fork's output to match it byte for byte. Every change since is held to that
test.

With the test in place, the fork moved the build to current tools with continuous
integration, removed dependencies nothing used, ported the code to strict TypeScript, and
split it into modules. It removed an unfinished rewrite the original had left in place,
whose tests never touched the renderer that shipped. It added a command-line tool that
renders a file to SVG, rewrote the README, and updated the documentation site.
Version 1.0 is released with the browser and module builds and their type declarations,
under the original's Apache license, with Google credited in its notice.

## left alone

The diagram language is frozen: no new elements, and none of the original's known
rendering quirks is fixed, since fixing one would change what an existing diagram draws.
The documentation lists them as known limitations.

## connects to

This site draws its diagrams with it, as on the pages of [](/1/) and [](/3/).
