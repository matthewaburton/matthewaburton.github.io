# Phase 0: implementation plan

The build order for [Phase 0](phase-0-foundation.md), agreed on 2026-11-27. The phase document
says what and why; this one says in what order, and what "done" means for each step. Each
step lands as its own local commit, and step 7 folds them into one before the first push.
Nothing deploys.

## 1. Scaffold

- Astro, static output, TypeScript in strict mode. Node 24 pinned in `.nvmrc`; npm with a
  committed `package-lock.json`; dependency versions pinned exactly.
- A `Makefile` wraps everything, in the style of Critical Rhino's: `help`, `setup`
  (`npm ci`, then the hooks), `doctor` (Node and npm at their pins, the private deny list
  present), `dev`, `build`, `check`, `versions`, `clean`. `make help` lists each target with
  its one-line description.
- `VERSION` at the root, starting at `0.1.0`. The footer and the release workflow read it;
  nothing else holds the version.
- Shared skills: copy `commit-message`, `review-plan`, `verify-changes`, `ask-questions`,
  `explore-codebase` and `make-todos` from `agent-skills` into `.agents/skills/`, and link
  `.claude/skills` and `.cursor/skills` to it, as Critical Rhino does.
- AGENTS.md's "Layout" and "Checks" sections list the real paths and commands.
- **Done when** `make setup && make build` works from a fresh clone and `make doctor`
  reports every pin.

## 2. Licenses and fonts

- `LICENSE` (MIT) at the root. The CC BY 4.0 notice for the writing in its own file, naming
  which paths count as writing.
- EB Garamond and Red Hat Mono, subset to the characters the design uses, as WOFF2 files
  beside each font's `OFL.txt`. A make target regenerates the subsets from pinned upstream
  releases.
- No network font requests anywhere: the link check in step 4 fails the build on an
  external font URL.
- **Done when** the placeholder page renders in both faces with the network off.

## 3. Design tokens

- One tokens file holds the colors for both themes, the type scale, spacing and the margin
  layout. CSS custom properties are generated from it, and the contrast check reads it.
  Components use tokens only; a lint rule rejects a hex color outside the tokens file.
- Light and dark themes follow `prefers-color-scheme`, with a switch in the navigation that
  remembers the choice.
- A placeholder page uses every token: the ruled margin, a numbered entry with its
  confidence word, an aside, the navigation and the colophon. No real content.
- **Done when** every token appears on the placeholder page and the tables in
  `docs/design.md` match the tokens file.

## 4. Checks (`make check`)

- **Contrast:** reads the tokens file and a declared list of which text tokens land on which
  surfaces, in both themes. Minimums of 4.5:1 for text and 3:1 for marks; each failing pair
  is printed with its ratio.
- **Deny list:** seed `.private/deny-terms.txt` from the résumé repository's list plus the
  site's own off-limits terms: one term per line, matched as a whole word, ignoring case.
  The check scans tracked files, the built output and staged changes, and reports a hit by
  the term's line number in the list, never the term. A missing list fails the check; it
  never passes silently. CI reads the list from a repository secret.
- **Banned phrases:** the résumé repository's banned-phrase list, copied in once after
  checking it holds nothing private, applied to site copy.
- **Entries:** content-collection schemas. Numbers are unique and never reused, a withdrawn
  entry keeps its number, confidence is one of the three words, and every cross-reference
  resolves. Test fixtures stand in until Phase 1 adds real entries.
- **Addresses:** a committed list of published addresses, empty until launch. The build
  fails if one disappears without a forward. Tested with fixtures.
- **Links, formatting, types and lint:** internal links checked in the built output, with no
  network; Prettier; `astro check`; ESLint.
- **Hooks** (`make setup:hooks`, through `core.hooksPath`): `pre-commit` runs the deny-list
  check on staged changes, and `commit-msg` runs it on the message.
- **Done when** `make check` passes on the placeholder page.

## 5. Release

- `make release VERSION=x.y.z NOTES=<file>` refuses a dirty tree, a `VERSION` mismatch, or
  notes that fail the deny-list or banned-phrase checks. Only then does it create the
  annotated tag, with the notes as its message. It never pushes.
- `make addresses:record` adds every page address and entry number in the built site to
  `src/data/published.json`. From v1.0.0 on, `make release` refuses to tag while the build
  has an address or entry number the record lacks, so every release commit carries a
  complete record and the address check protects every published page. Before launch
  nothing deploys, so nothing is recorded.
- A `pre-push` hook scans everything in the pushed range: every annotated tag's message,
  every commit message, every changed file, and the branch and tag names. It refuses any
  commit whose subject starts with `fixup!`, `squash!` or `amend!`. One hit refuses the
  whole push.
- `.github/workflows/ci.yml` runs `make check` on every push.
- `.github/workflows/release.yml`, modeled on Critical Rhino's: on a `v*` tag, check that the
  tag matches `VERSION` and is annotated, check the notes again, build, and create the GitHub
  release from the tag's message. The deploy job exists but stays off until launch, behind a
  repository variable that defaults to off.
- **Done when** both workflows pass a local dry run and the hooks behave as described. The
  workflows' first real run waits for the repository (step 7).

## 6. Proof

Plant each failure the exit criteria name, show that it is caught with a clear message, then
remove it:

- a failing contrast pair;
- a deny-list term, in a scratch branch that is never pushed;
- a dangling cross-reference;
- a deny-list term in release notes, refused by `make release`;
- a hand-made tag carrying one, in a scratch clone, refused by the `pre-push` hook;
- a `fixup!` commit, refused by the `pre-push` hook.

**Done when** each failure is caught and the scratch branches and clones are deleted.

## 7. Before the first push

- Fold the local history into one commit with a fresh, neutral message (AGENTS.md, "Clean
  also means a deliberate history").
- Scan the whole history and every tag once, and read every tracked file and the commit
  message for personal reasons a rule should not carry (AGENTS.md, "Word rules
  generically").
- Matt creates `matthewaburton/matthewaburton.github.io` and adds the deny list as a
  repository secret. Before pushing, he checks whether Pages is on and what it publishes
  from. If it would publish the default branch, he switches the source to GitHub Actions
  first, so the push publishes nothing: the first deploy is the launch.
- Matt pushes, then runs `make release` for `v0.1.0` and pushes the tag. That run proves the
  release workflow end to end, with the deploy still off.
- **Done when** every Phase 0 exit criterion holds.

Phase 1 starts with its own planning session.
