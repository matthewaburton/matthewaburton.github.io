# Phase 0: Foundation

**Goal:** a working site skeleton with the design tokens, every check, and the release
pipeline in place, proven end to end without deploying anything. The build order is in
[the implementation plan](phase-0-implementation.md).

## Why this phase exists

The first public deploy is the launch (v1.0.0). Everything that makes later releases safe
has to work before then: the contrast check, the deny-list check, the numbering checks, and
the tag-driven release. Building them first means Phase 1 is only about content.

## Decisions to make first

| Decision                    | Starting position                                                                                                                           | Notes                                                                                                                                                                                                                                                                                                                                                                                             |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Static site generator       | Astro ([ADR 0001](decisions/0001-static-site-generator.md))                                                                                 | Confirm by scaffolding.                                                                                                                                                                                                                                                                                                                                                                           |
| Runtime and package manager | **Decided (2026-11-27):** Node 24, pinned in `.nvmrc`; npm with a committed lockfile                                                        | Matches the résumé repository, so both projects share one toolchain and can move to a newer LTS line together.                                                                                                                                                                                                                                                                                    |
| Fonts                       | **Decided (2026-11-27):** self-hosted, subset EB Garamond and Red Hat Mono; no network fonts                                                | Both are under the SIL Open Font License 1.1 with no Reserved Font Name, so subsets may keep their names. Ship each font's `OFL.txt`, with its copyright line, beside the font files.                                                                                                                                                                                                             |
| Deny list                   | **Decided (2026-11-27):** the site's own list in `.private/`, seeded from the résumé repository's list plus the site's own off-limits terms | Neither repository's edits can weaken the other's check. The file is never committed; CI reads it from a repository secret. Match whole words, so a short term can't fire inside a longer one.                                                                                                                                                                                                    |
| Licenses                    | **Decided (2026-11-27):** MIT for code; CC BY 4.0 for writing                                                                               | MIT in `LICENSE` at the root. The writing's license, and which paths count as writing, are in `LICENSE-WRITING.md`; the colophon states it too.                                                                                                                                                                                                                                                   |
| Analytics                   | **Decided (2026-11-27):** Google Search Console and GoatCounter; no Google Analytics                                                        | Search Console needs no script or cookies and reports how search finds the site. GoatCounter counts page views and referrers without cookies, so no consent banner; load its script from the site itself. The colophon says visits are counted without cookies. Google Analytics 4 is out: it needs a consent banner for EU and UK visitors, and the ad blockers common among engineers block it. |

## Scope

### Repository and tooling

- Scaffold the site. `make` wraps everything, as in Critical Rhino and the résumé repository:
  `make help`, `make setup`, `make doctor`, `make dev`, `make build`, `make check`,
  `make versions`, `make clean`.
- Copy the shared agent skills (`commit-message`, `review-plan`, `verify-changes` and the
  rest) from `agent-skills` into `.agents/skills/`, with `.claude/skills` and
  `.cursor/skills` linked to it.
- `VERSION` lives in one place, which both the site footer and the release workflow read.

### Design tokens

- Turn [`docs/design.md`](../docs/design.md) into tokens: colors for both themes, the type
  scale, the margin layout. Components use tokens only; no component sets its own hex.
- Light and dark themes, following `prefers-color-scheme` and switchable from the
  navigation; the choice is remembered.

### Checks (`make check`)

- **Contrast:** every text color token against every surface token it can land on, in both
  themes. Minimums are fixed: 4.5:1 for text, 3:1 for marks; decoration is exempt.
  A failing pair fails the build. Never lower a minimum to pass.
- **Deny list:** no term from the private list in any tracked file, in the built output, or
  in staged changes. Messages give a term's line number in the list, never the term.
- **Banned phrases:** the résumé's boilerplate list, applied to site copy.
- **Entries:** numbers unique, never reused, and every cross-reference resolves. A withdrawn
  entry keeps its number.
- **Addresses:** a published address never disappears. The build compares against a
  committed list of published addresses; removing one requires a forward. From v1.0.0 on,
  a release can't be tagged until the list records every address it publishes.
- **Links, formatting, types and lint.**
- **Git hooks** (`make setup:hooks`): `pre-commit` and `commit-msg` run the deny-list check.

### Nothing leaves the machine unchecked

A tag's message is the release notes, and pushing the tag publishes them. Git keeps them
forever, and the release workflow only runs after the push. So the checks that matter run
locally, before anything is sent:

- **`make release`** is the only way to tag. It takes the version and a notes file, runs the
  deny-list and banned-phrase checks on the notes, confirms `VERSION` matches, and only then
  creates the annotated tag. Nobody runs `git tag` by hand.
- **A `pre-push` hook** scans everything about to leave: every annotated tag's message, every
  commit message in the pushed range, every file changed in those commits, and the names of
  the branches and tags themselves. One hit refuses the whole push. It also catches anything
  committed with hooks skipped or before they were installed. It refuses any commit whose
  subject starts with `fixup!`, `squash!` or `amend!`, so an unfinished autosquash can't
  leave the machine.
- **The release workflow checks the notes again** before it creates the GitHub release. By
  then the tag is public, so this is a backstop, not the protection; it keeps a bad tag's
  notes off the Releases page while the tag is deleted and redone.
- **Before the first push**, the local history is curated into deliberate commits (the
  planning history included), then the whole history and every tag are scanned once, and
  every tracked file and commit message is read for personal reasons that a rule should not
  carry (AGENTS.md, "Word rules generically").

### Release pipeline

Copy Critical Rhino's model:

- `ci.yml` runs `make check` and a build on every push.
- `release.yml` runs on `v*` tags. It refuses a tag that isn't annotated or doesn't match
  `VERSION`, re-runs the checks, creates the GitHub release with the tag's message as its
  notes, builds the site, and deploys to Pages.
- The `github-pages` environment allows `v*` tags.
- Agents never push. Matt pushes the commit and the tag.
- **Until launch, the deploy job is disabled**, or runs as a dry run that uploads the
  artifact without deploying. A user site goes public the moment Pages deploys it.

## Exit criteria

- `make check` passes locally and in CI on a placeholder page that uses every token.
- A deliberately failing contrast pair, a planted deny-list term (in a scratch branch), and a
  dangling cross-reference each fail the build with a clear message.
- A planted term in release notes is refused by `make release`, and a tag carrying one
  (made by hand, in a scratch clone) is refused by the `pre-push` hook.
- A test tag runs the release workflow through every step except the deploy.
- AGENTS.md lists the real commands, and `docs/design.md` matches the tokens.

## Out of scope

Real content, the custom domain, the résumé export, and any deploy.
