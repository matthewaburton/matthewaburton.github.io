# Phase 2: Writing (v1.x)

**Goal:** a notes system that makes writing cheap to publish and hard to get wrong, and the
first notes, adapted from documents Matt has already written.

## The notes system

- A note is a Markdown or MDX file with front matter: number, title, summary, confidence,
  the entries it connects to, and status (`draft` or published). The build validates it.
- **Drafts never deploy.** A draft builds locally and in CI, but the release excludes it.
- **Structure.** Notes open with a confidence line ("Confidence: _settled_." plus one
  sentence of reason) and a "connects to" block in the margin. Pattern-shaped notes, ones
  that state a rule to follow, may use the margin labels _problem_ and _therefore_. Others
  don't.
- **Confidence changes over time.** Changing a note's confidence is a minor release, and the
  release notes say what changed and why.
- **A feed** (Atom) for readers who subscribe. Full text, no tracking.
- **Typography:** essays are set in EB Garamond; code in Red Hat Mono, colored with Critical
  Rhino's readable tones in both themes.

## First notes

Candidates, each adapted from writing that already exists. Matt picks and orders them; each
gets its number when it's written.

| Note                                           | Source                        | Notes                                                                     |
| ---------------------------------------------- | ----------------------------- | ------------------------------------------------------------------------- |
| Measure a color where it's drawn               | Critical Rhino's design notes | Mostly written; the interactive contrast figure exists in the mockups.    |
| Owning a frozen fork                           | typograms planning documents  | Fixtures before rewrites; one transformation per phase.                   |
| Skills that drift on purpose                   | agent-skills                  | Copied skills are expected to change; a harvest loop brings changes home. |
| Build an app the pattern can't handle yet      | Kerando's design documents    | Kerando is private; the note describes it without linking.                |
| An agent interviewed its own designer          | Mundology's rehearsal lessons | Same: describe, don't link, until public.                                 |
| Retiring a library the language caught up with | opt's history                 | Optional types for Go before generics: what it did, and why it retired.   |

The Kerando and Mundology whitepaper, when it exists, gets its own entry and page.

## Exit criteria

- A new note goes from file to release with one command and one tag.
- The first two notes are published, cross-referenced, and in the feed.
