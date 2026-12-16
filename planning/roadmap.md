# Roadmap: mattburton.dev

## What this is

Matt Burton's personal site, served by GitHub Pages from this repository at
[mattburton.dev](https://mattburton.dev). It has three jobs, built in this order:

1. **A calling card.** Who Matt is, what he has built, and his experience, for every reader:
   hiring managers, founders and investors, engineers who come across his tools, and Matt
   himself.
2. **Writing.** Notes: findings from the lab's research, and notes adapted from design
   documents already written, with no posting schedule.
3. **A workbench.** Live, working demonstrations: figures you can operate, tools you can
   try.

## Source of truth

This roadmap is the source of truth for the plan. Each phase has its own document with
enough context to start a planning session when its turn comes; phase documents are not
implementation guides. [`docs/design.md`](../docs/design.md) records the approved design.
[`AGENTS.md`](../AGENTS.md) holds the rules every change follows.

## Principles

- **Nothing reaches a remote until it is clean.** The repository is public, and git keeps
  every version. No term from the private deny list appears in any file, path, commit
  message, branch name, or tag message (the release notes). The checks run locally,
  before a push, because anything pushed is already public. Rules that guard private
  material are worded generically. Clean also means a deliberate history: no fix-up or
  rework commits, so each pushed commit reads as if it were made right the first time.
- **Credit _A Pattern Language_ wherever its influence shows, and never copy it.** The
  site's numbered, cross-referenced form owes it a debt. It borrows the habit, never the
  book's cover, emblem, typography or words.
- **Every claim is defensible.** The résumé's content rules apply here, nearly verbatim.
- **Measured, not asserted.** Every text color passes 4.5:1 on every surface it can land
  on, in both themes, and a check enforces it.
- **Communicative, not flashy.** Rich media earns its place by saying something a sentence
  cannot.
- **The site changes only on a release.** An annotated tag carries the release notes;
  the release workflow deploys.

## State at planning time (2026-11-27)

- **Design approved** after three rounds on a private design canvas (link in
  `.private/`): the Notebook direction, tuned toward _A Pattern Language_ and then made
  Matt's own. `docs/design.md` records it.
- **Domain:** Matt owns `mattburton.dev`, verified on his GitHub account. Not yet pointed
  anywhere.
- **Repository:** this one, local only, no remote. The GitHub repository
  `matthewaburton/matthewaburton.github.io` does not exist yet.
- **Experience data:** the résumé repository (private) has a JSON export of a `site`
  profile, merged to its main branch. Matt approved the profile on 2026-11-27.
- **Critical Rhino** already serves its own site at
  `matthewaburton.github.io/critical-rhino/` and hard-codes that address in four places.

## Phasing

| #   | Phase                                   | One-line goal                                                                        | Ships as   |
| --- | --------------------------------------- | ------------------------------------------------------------------------------------ | ---------- |
| 0   | [Foundation](phase-0-foundation.md)     | Stack, tokens, checks, and the release pipeline, with nothing deployed.              | no deploy  |
| 1   | [Calling card](phase-1-calling-card.md) | Home, projects, experience, `/now`, and the Writing index; launch on mattburton.dev. | **v1.0.0** |
| 2   | [Writing](phase-2-writing.md)           | Drafts, dates, a feed and the first notes, ready for the lab's findings.             | v1.x       |
| 3   | [Workbench](phase-3-workbench.md)       | Live demonstrations and reusable figure components.                                  | v1.x       |

The order reflects two principles:

1. **Nothing public before it is ready.** A GitHub user site goes live the moment Pages is
   enabled, so Phase 0 proves the pipeline without deploying, and the first deploy is the
   launch.
2. **Content before machinery.** Phase 1 ships real pages with the numbering rules already
   enforced, so Phase 2 adds notes to a system that exists rather than inventing one.

## Decisions made

Recorded so they are not reopened by accident. Dates are when Matt decided.

| Decision                                                                                                                                  | Date       |
| ----------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| Shape: calling card, then writing, then workbench, in that order; every reader                                                            | 2026-11-26 |
| Root site lives in `matthewaburton.github.io`; the profile repository stays the profile README                                            | 2026-11-26 |
| Reuse Critical Rhino's release process, not its site template                                                                             | 2026-11-26 |
| Carry the résumé's content rules over nearly verbatim                                                                                     | 2026-11-26 |
| Domain: `mattburton.dev`                                                                                                                  | 2026-11-27 |
| Experience comes from the résumé repository's JSON export, rendered in the site's own design                                              | 2026-11-27 |
| No phone, no email, no PDF résumé; contact through LinkedIn and GitHub                                                                    | 2026-11-27 |
| Design: Notebook direction; EB Garamond and Red Hat Mono; Critical Rhino cream                                                            | 2026-11-27 |
| The four borrowed devices, made Matt's own (see `docs/design.md`)                                                                         | 2026-11-27 |
| Numbers in writing order, permanent, never reused                                                                                         | 2026-11-27 |
| Readable addresses (`/notes/<slug>/`) that never change                                                                                   | 2026-11-27 |
| Confidence is a word: _settled_, _holding_, _open_                                                                                        | 2026-11-27 |
| Formal register for every label and line of copy                                                                                          | 2026-11-27 |
| Planning documents live here, written clean; private specifics stay in `.private/`                                                        | 2026-11-27 |
| Static site generator: Astro, accepted in principle ([ADR 0001](decisions/0001-static-site-generator.md))                                 | 2026-11-27 |
| Analytics: Google Search Console and GoatCounter, with no cookies and no consent banner; no Google Analytics                              | 2026-11-27 |
| Runtime: Node 24 and npm, matching the résumé repository                                                                                  | 2026-11-27 |
| Fonts: self-hosted, subset EB Garamond and Red Hat Mono (both SIL OFL 1.1, no Reserved Font Name)                                         | 2026-11-27 |
| Deny list: the site's own, in `.private/`, seeded from the résumé repository's                                                            | 2026-11-27 |
| Licenses: MIT for code, CC BY 4.0 for writing                                                                                             | 2026-11-27 |
| Home page opening and headline, "I build teams, and I build with them." ([text in Phase 1](phase-1-calling-card.md))                      | 2026-11-27 |
| Projects at launch: Critical Rhino, typograms, xmind-mcp, golem, sheets-mcp, trello-mcp, logging, agent-skills, predictioneers-game-skill | 2026-11-28 |
| Experience omits the export's Open Source section; the project pages cover open-source work                                               | 2026-11-28 |
| Experience shows one line per role and no skills; a cited bullet it doesn't show travels as its fingerprint alone                         | 2026-11-28 |
| GoatCounter's script is served from the site; its counter is the only outside address a page contacts                                     | 2026-11-28 |
| Project pages link a project's own site, its documentation and where to install it, where those exist                                     | 2026-12-15 |
| The lab's findings are published as a series of numbered notes; the repositories hold the method and the commentary                       | 2026-12-15 |
| Drafts stay on one `drafts` branch, marked as drafts and backed up to a private remote; the pre-push hook sends them nowhere else         | 2026-12-15 |
| A draft's number is provisional until a release records it; published numbers have no gaps                                                | 2026-12-15 |
| The release records publication dates, revisions and confidence changes; a note shows its history, a project its date                     | 2026-12-15 |
| An Atom feed at `/feed.xml` carries every entry, in full, with diagrams as their captions and a link                                      | 2026-12-15 |
| The home page shows the five most recent notes; projects and lab entries stay complete                                                    | 2026-12-15 |
| Notes stay Markdown in Phase 2; interactive figures wait for Phase 3                                                                      | 2026-12-15 |
| A revision or a withdrawal is a minor release, as a changed confidence word is                                                            | 2026-12-15 |

## Open questions

None at the moment.

## Depends on Matt, outside this repository

- Add résumé-level wording for employer work that belongs on the site, so the export
  carries it.
- At launch: DNS records for `mattburton.dev`, and the custom domain in the Pages settings.

## Versioning

Critical Rhino's rules, translated from install paths to addresses:

- **Major:** an address changes, so a saved link breaks.
- **Minor:** a new page, note or section; a confidence mark changes.
- **Patch:** fixes that change no address and add nothing (copy edits, styles, build).

Before launch the version stays at 0.x and nothing deploys. v1.0.0 is the launch.
