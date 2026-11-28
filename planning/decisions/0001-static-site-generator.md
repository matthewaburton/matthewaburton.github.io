# ADR 0001: Static site generator

**Status:** accepted in principle (2026-11-27); confirmed when Phase 0 scaffolds the site.

## Context

The site is mostly prose, with interactive figures embedded in some pages. It needs:

- **Content validated at build time:** entry numbers unique and never reused,
  cross-references that resolve, confidence values from a fixed set, and drafts excluded
  from releases.
- **Interactive figures inside essays**, such as the contrast picker, without sending
  JavaScript to pages that don't need it.
- **Structured data** from the résumé export, rendered in the site's own design.
- **Static output** for GitHub Pages, built by a tag-driven release workflow.
- **Small, pinned dependencies**, and checks (contrast, deny list, addresses) that run in
  `make check`.

## Options

| Option                                                                   | For                                                                                                                                                                                                       | Against                                                                                                                                              |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Astro**                                                                | Content collections with schemas validate front matter and references at build time. MDX puts components inside prose. Pages ship no JavaScript unless a component asks for it. Static output by default. | A Node toolchain and its dependency tree.                                                                                                            |
| **Eleventy**                                                             | Small and flexible; plain templates; static output.                                                                                                                                                       | Schema validation and interactive components are assembled by hand.                                                                                  |
| **Hugo**                                                                 | One binary, written in Go, very fast.                                                                                                                                                                     | Interactive components and typed content validation fit poorly; templating is restrictive for figure-heavy essays.                                   |
| **Hand-rolled** (Python standard library, as Critical Rhino does, or Go) | Total control, no dependencies. Critical Rhino proves the pattern for a single page.                                                                                                                      | No Markdown parser in Python's standard library. Rebuilding collections, MDX-like embedding and a dev server is most of what Astro already provides. |

## Decision

Astro. The deciding factor is the content model: the numbering and cross-reference rules are
this site's core, and Astro's schemas enforce them in the build rather than in review. MDX
covers the essays with figures, and pages without figures stay free of JavaScript.

## Consequences

- Node becomes the project's runtime, pinned in `.nvmrc`; dependencies are pinned and
  reviewed like code.
- Contrast, deny-list and address checks are scripts that `make check` runs alongside the
  Astro build.
- If the dependency weight proves wrong, the content (Markdown with front matter) and the
  tokens move to another generator without rewriting the writing.
