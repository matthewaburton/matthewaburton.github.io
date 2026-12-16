# Phase 2: Writing (v1.x)

**Goal:** make the site ready to publish a body of findings from the lab's research, and
prove it with the first notes. Writing should be cheap to publish and hard to get wrong.

Planned on 2026-12-15. Phase 1 already built most of a notes system: the note as a kind of
entry, its confidence word and the sentence of reason, the rows of the ruled margin,
cross-references, typograms, withdrawal, and the first note, "Why this site is numbered"
(12). This phase adds what writing over time needs: drafts, dates, revisions, a feed, and
the commands that carry a note from draft to release.

## Findings, as notes

- The lab's research, Kerando (9) and Mundology (10), publishes its findings as a series of
  numbered notes rather than a single paper. Each note makes one claim: what worked, what
  didn't, or a tradeoff. Its confidence word says how sure the claim is.
- The repositories hold the method, the experiment records and the commentary. The site
  holds the findings.
- A finding is about the pattern, not about what a tool can do today (content rule 3). The
  tools a trial used are named as its setup, with its date, and never ranked.
- Until a repository is public, the notes describe it without linking (content rule 5).
- One note maps the series, and Selected work can lead with it.
- A note is written in the first person for what Matt did. The _therefore_ stays in the
  imperative, as a pattern's would.

## Drafts

- Drafts never reach the public remote. Every draft lives on one local branch, `drafts`,
  and carries `draft: true` in its front matter. The marker is a guard, not a status:
  `entry:publish` copies a finished entry onto `main` without it, so `main`'s history never
  holds a draft, and `main`'s build refuses the marker, so no release can include one.
- The branch is backed up to a private repository of its own, with its Actions turned off.
  The local git configuration names the backup's address, which stays out of tracked files.
- The pre-push hook refuses any push that carries a file marked `draft: true`, from any
  branch, unless the push goes to that address. It refuses too when no backup is configured.
  It matches the address git gives it, so a push to an address rather than to a remote's
  name is checked the same way. Guarding the marker rather than the branch's name also
  covers a branch made from `drafts`, or `drafts` merged into another branch.
- The hook's other checks run on the backup push too: a draft is clean before it leaves
  the machine, and fixup commits are refused there as everywhere. Working notes that use
  private names stay in `.private/`.
- On `drafts`, `make dev` shows the site with every draft in it, and the checks run as
  usual.
- Edits to published entries, to current work and to the opening happen on `main`, never
  on `drafts`, so nothing on `main` ever names a draft.
- After each release, `main` is merged into `drafts`, and each newly published entry takes
  `main`'s version, without its marker. A rebase would replay a published draft's commits
  onto its published copy, and conflict at every release. Nothing on `drafts` is rewritten,
  so its backup is never force-pushed.

## Numbers

- A draft takes the next free number when it starts, so drafts can refer to one another.
  The number is a working label, never shown to readers, until a release records it; from
  then on it is permanent.
- Published numbers have no gaps. `main`'s build and the release refuse one. The rule
  doesn't apply on `drafts`, so an abandoned draft can simply be deleted.
- If a lower-numbered draft is still waiting, it is published too, or the later draft is
  renumbered. Only other drafts refer to it, so that costs nothing.
- An abandoned draft's number was never published, so it is given again.
- Because published numbers have no gaps, they rise with publication: the highest-numbered
  entries are the most recent.
- "Writing order" therefore means the order in which entries are finished and published.
  The account in "Why this site is numbered" holds as written, since readers never see a
  draft's number. AGENTS.md and `docs/design.md`, which both say numbers are never reused
  or changed, are reworded to say exactly this.

## Dates, revisions and confidence

The author writes why; the release writes when.

- **When.** Everything the release records is stamped with its version and the moment
  `make release:prepare` runs, as a full timestamp in UTC, so two releases on one day get
  distinct times. A release that is redone runs `release:prepare` again, which stamps it
  again.
- **Publication.** The record, `src/data/published.json`, keeps each entry's first release.
  The entries published so far are filled in from the release tags.
- **Revisions.** A pending revision is one sentence in a note's front matter, `revised`,
  saying what changed. `release:prepare` moves it into the record under the new version,
  replacing any it moved for the same version, and removes it from the file. The release
  refuses an entry that still carries one. A correction (a typo, punctuation, a link) is
  not a revision and records nothing.
- **Withdrawals.** The record stamps an entry's withdrawal the same way.
- **Confidence.** The record keeps each note's and lab entry's confidence word at every
  release, so a change is recorded with its date without any bookkeeping.
- **Versions.** A changed confidence word, a revision and a withdrawal are each a minor
  release. For a confidence change, the release notes name the entry's number and its new
  word, and the release checks both the version and the notes. The release workflow checks
  out only the tagged commit, so these checks read versions and history from the record,
  never from git.
- **Unmarked changes.** Before it commits, `release:prepare` lists each published note whose
  text changed since the previous release without a new `revised` sentence. The list
  prompts a judgment: it can't tell a revision from a correction, so it never refuses.
- **Entries not yet recorded.** Drafts, and the fixture site's entries, have no recorded
  dates. Their pages show none, and the feed leaves them out. At release every entry is
  recorded, as every number already must be.
- **What readers see.** A note shows when it was published, and at its foot a short history
  of its revisions and confidence changes, each with its date. A project shows only when it
  was published: its repository's releases are its history. Dates read as month and year,
  as current work's do. `docs/design.md` changes first.

## The feed

- An Atom feed at `/feed.xml`. The address is permanent and recorded in `published.json`.
  The record and every check that reads the built site learn the feed, which today read
  only pages: the address and link checks, and the deny and banned checks. A test holds it
  to Atom's rules.
- It carries every entry the Writing index lists, newest first by its `updated` date: notes
  and projects in full, and lab entries as their summary. A note's content includes its
  confidence line and reason; a project's includes its links. `/now/` and Experience stay
  out.
- The feed gives its own address, title and author (the name only, under content rule 8),
  and links to itself. Each entry's identifier is its short address in full
  (`https://mattburton.dev/12/`). Its `published` date is its first release, and its
  `updated` date its latest revision, confidence change or withdrawal, as full times in
  UTC. Corrections move nothing, so subscribers hear only about changes of substance. A
  withdrawn entry updates once, to its one sentence.
- Links in the content are absolute. Feed readers don't load the site's stylesheet, so a
  diagram becomes its caption and a link to the figure on the page, code is plain, without
  its colors, and margin labels become small headings. The interactive figures of Phase 3
  use the same fallback.
- A figure's identifier moves from its caption to the figure itself, so a link to it lands
  on the diagram rather than below it.
- Every page names the feed in its head, for feed readers to find. The Writing index and the
  colophon link it with a plain word, and no icon.
- Feed readers don't run the visit counter, so subscriptions go uncounted.

## The home page

- The home page shows the five highest-numbered current notes, which are the most recent,
  oldest first like every list on the site. Once there are more, the link to the Writing
  index follows them. Experience and current work are already summarized the same way.
- Projects and lab entries stay complete for now. This replaces the rule that every group on
  the home page is complete, so `docs/design.md` and AGENTS.md change first.

## Writing a note

- Every note starts from an outline: the problem, the _therefore_, the points in order, the
  evidence for each, and a proposed confidence word with its reason. The text is written
  from the outline.
- Before it is published, a note is reviewed against the content rules and the register:
  every claim defensible, nothing time-sensitive, every cross-reference in `connects`, every
  diagram captioned.
- Notes stay Markdown in this phase. Interactive figures wait for Phase 3.

## Commands

- `make entry:new KIND=note TITLE="..."`: on `drafts` only. Takes the next free number and
  writes the file with its front matter laid out, the draft marker included.
- `make dev` on `drafts`: the site with every draft in it.
- `make entry:publish ENTRIES="<name> ..."`: on `main`. Copies each finished entry over from
  `drafts`, without its marker. It takes several at once, so drafts that refer to one
  another publish together, and refuses if publishing would leave a gap, naming the draft
  still waiting.
- `make entry:renumber`: on `drafts`. Moves, swaps or shifts drafts' numbers, and updates
  every `connects` and `[](/N/)` reference to them. It never touches a published number.
- `make drafts:sync`: on `drafts`. Merges `main` into it after a release, giving each newly
  published entry `main`'s version, and stops on any other conflict.
- `make release:prepare VERSION=x.y.z`: sets `VERSION`, stamps the record (publications,
  revisions, withdrawals and confidence words), removes the pending revision sentences,
  lists unmarked changes, runs every check, and commits the release. The release notes and
  `make release` follow, as now.

## Where the rules live

- **The checks** enforce what a machine can: the schema, the record's stamps, the gap rule,
  the draft marker and the push guard with its backup address, and the release's checks on
  versions and confidence changes.
- **AGENTS.md** states the rules, including the judgment calls a check can't make: what
  counts as a revision, how numbers are given, where drafts live and where edits are made.
- **`docs/design.md`** says how dates, histories and the feed's link look.
- **A skill**, `write-a-note` in `.agents/skills/`, walks through the steps and points to
  AGENTS.md for the rules rather than repeating them. It is written last, once the commands
  exist.

## First notes

The first two prove the system: both are public, both have source material, and neither
needs an interactive figure. Each gets its number when its draft starts.

| Note                                           | Source                        | Notes                                                                            |
| ---------------------------------------------- | ----------------------------- | -------------------------------------------------------------------------------- |
| Owning a frozen fork                           | typograms planning documents  | First. Fixtures before rewrites; one transformation per phase.                   |
| Skills that drift on purpose                   | agent-skills                  | First. Copied skills are expected to change; a harvest loop brings changes home. |
| Measure a color where it's drawn               | Critical Rhino's design notes | Mostly written. Waits for its contrast figure, unless a sentence will do.        |
| Retiring a library the language caught up with | opt's history                 | Optional types for Go before generics: what it did, and why it retired.          |
| Build an app the pattern can't handle yet      | Kerando's design documents    | A candidate for the findings series.                                             |
| An agent interviewed its own designer          | Mundology's rehearsal lessons | A candidate for the findings series.                                             |

## Open questions

- How a lab entry links its repository once the repository is public.

## Exit criteria

- A finished draft reaches a release with `make entry:publish`, `make release:prepare` and
  one tag.
- The first two notes are published, cross-referenced, dated, and in the feed.
- The feed is valid Atom, its address is in the record, and every check that reads the
  pages reads it too.
- A draft can't reach the public remote from any branch.
- The findings series can be published with no new machinery.
