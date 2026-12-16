# AGENTS.md

Guidance for AI agents, and people, working in this repository. `CLAUDE.md` is a symlink to
this file. Read it before changing anything.

## What this is

The source for Matt Burton's site, [mattburton.dev](https://mattburton.dev). Phase 0, the
foundation, is complete (v0.1.0); Phase 1, the calling card, launched the site (v1.0.0); and
Phase 2, writing, is planned.
[`planning/roadmap.md`](planning/roadmap.md) is the plan, and
[`docs/design.md`](docs/design.md) is the approved design.

## Layout

```
AGENTS.md             this file (CLAUDE.md links here)
README.md             for people visiting the repository
LICENSE               MIT, for the code
LICENSE-WRITING.md    CC BY 4.0, for the writing, and what counts as writing
Makefile              every command; run make to list them
VERSION               the site's version; nothing else holds it
package.json          dependencies, pinned exactly; package-lock.json locks them
.nvmrc, .npmrc        Node 24; npm saves exact versions and enforces the engines
astro.config.mjs      Astro's settings
tsconfig.json         TypeScript, in strict mode
eslint.config.js      ESLint's rules; .prettierrc and .prettierignore for Prettier
src/pages/            one file per page; notes/ and projects/ hold the entry pages and
                      the Writing index, and [number].astro the short addresses
src/content/          the copy, loaded by content.config.ts: entries/ holds the numbered
                      entries, one Markdown file each; home.md the home page's opening;
                      now.md current work, once it is written
src/data/             published.json: the record of every release, and every entry and
                      address published; experience.json: the résumé export, as make
                      experience:import copies it
src/layouts/          page layouts: Base, Entry (a note's or project's page), Forward
src/lib/              shared code: entries.ts, experience.ts, home.ts and record.ts hold
                      the rules,
                      collection.ts reads the entries, the opening and current work for
                      pages, typography.ts sets the punctuation outside the Markdown,
                      typograms.ts draws the entries' diagrams, code-wrap.ts marks code lines
                      so they wrap, version.ts reads VERSION, counter.ts names the visit
                      counter, sitemap.ts writes the sitemap, card.ts names the link-preview
                      card and the icons, drafts.ts says where drafts may build
src/styles/           tokens.ts (every color and size), the CSS made from it, base.css, fonts.css,
                      code-theme.ts (the code tokens as the highlighter's theme)
src/components/       components (ThemeSwitch.astro; CrossRef.astro; ConfidenceLegend.astro;
                      EntryGroup.astro and WorkList.astro, the home page's groups and current
                      work; Profiles.astro, the LinkedIn and GitHub links; Inline.astro
                      renders the export's markup)
public/fonts/         the font subsets, each family beside its OFL.txt
public/goatcounter/   GoatCounter's count.js, which counts visits, unchanged, beside its ISC.txt
public/robots.txt     lets every crawler in and names the sitemap
public/*.png, .ico    the link-preview card and the icons, as make images renders them
scripts/              build and check scripts, run by make; lib/ holds their shared code,
                      and hooks/ the git hooks
.github/workflows/    ci.yml runs every check on every push; release.yml runs on a tag
tests/                unit tests and fixtures for the checks (make test); fixtures/entries/,
                      fixtures/home.md and fixtures/now.md hold the fixture site's entries,
                      opening and current work (make fixtures:preview)
planning/roadmap.md   the plan: principles, phases, decisions, open questions
planning/phase-*.md   one document per phase
planning/decisions/   architecture decision records
docs/design.md        the approved design and its rules
.agents/skills/       agent skills (.claude/skills and .cursor/skills link here)
.private/             private notes and the deny list; gitignored, never committed
```

Keep this layout current: update it in the change that adds, moves or removes a path.

## The first rule: this repository is public

- **Nothing leaves this machine until it is clean.** No term from the private deny list in
  any file, path, commit message, branch name, or tag message. The specifics live in
  `.private/`, which git ignores; nothing in it is ever copied into a tracked file.
- **Clean also means a deliberate history.** Every commit that reaches the remote reads as
  if the change were made right the first time: no fix-up, rework or "address review"
  commits. Before a push, fold each fix into the commit it fixes (`git commit --fixup`,
  then an autosquash rebase) and squash rework into the change it reworks. Pushed history
  is never rewritten; a mistake found after a push gets a forward fix, so the curating
  happens before the push.
- **Word rules generically.** A rule that names what it protects publishes the name, and a
  rule that gives a personal reason publishes the reason. State the rule here; keep any such
  reason in `.private/`. The deny list can't catch this, so read for it before every push.
- **Release notes are public the moment a tag is pushed.** Tag only with `make release`,
  which checks the notes first.
- **Push only from a checkout where `make doctor` passes,** with the hooks on and the deny
  list present. The hooks are what check a push before it leaves: a clone without them, or
  an edit made on github.com, reaches the remote unchecked, and CI finds a problem only
  once it is public. So never edit files on github.com.
- **CI's copy of the deny list is the `DENY_TERMS` repository secret.** After changing the
  list, update the secret with `make deny:secret`.
- No personal paths, email addresses, phone numbers or machine-specific settings in tracked
  files.
- When unsure whether something may be published, ask. Never guess.

## Content rules

Adapted from the résumé's rules. They apply to people and agents alike.

1. **Every claim must be defensible in an interview.** Write at exactly the scope of what Matt
   did, and distinguish "I built" from "my team delivered."
2. **No implied adoption.** Don't suggest users, customers, stars or uptake that haven't been
   stated. "Built" isn't "widely used."
3. **No time-sensitive comparisons.** A claim about a third-party product's current
   capabilities goes stale between releases; leave it off the site.
4. **Employer work appears only at résumé level,** and only through the résumé export: no
   internal names, no code, no screenshots. Copy that rests on the export cites the bullets
   it uses. When a cited bullet changes, the build fails until Matt re-reads the copy and
   the citation is updated; never update a citation without that re-read.
5. **Private projects may be described, never linked,** until they're public.
6. **Former employers:** describe Matt's work, never the employer's problems.
7. **No boilerplate:** no phrase that asserts a quality instead of showing it.
8. **No contact details beyond LinkedIn and GitHub:** no phone, no email, no PDF résumé.
9. **Formal register** in every label and line of copy. Plain words, short sentences.
10. **When a fact is missing or unclear, ask Matt.** Never fill a gap with something
    plausible.
11. **No vendor leads.** No vendor is ever the leading point of a summary, heading, bullet or
    paragraph, and Matt is never presented as a vendor's team lead. Lead with what Matt built
    and the teams he has led. Vendor work appears wherever it is factually relevant, never as
    the headline.
12. **Scope by kind and outcome.** Say what kind of work it was and what it achieved,
    rather than leaning on a bare figure. Never round a figure up or inflate it to sound
    bigger.

## Credit, without copying

The site's numbered, cross-referenced form owes a debt to _A Pattern Language_ (Christopher
Alexander, Sara Ishikawa, Murray Silverstein and colleagues, 1977).

- **Credit it wherever the form appears:** the colophon on every page, the Writing index, and
  the note "Why this site is numbered".
- **Never copy it.** [`docs/design.md`](docs/design.md) lists what the site borrows and what
  it never uses. A new element that resembles the book needs Matt's approval first.

## Entries and addresses

- Numbers are given in writing order: the order in which entries are finished and
  published. The entries at launch took theirs in the order their work began. A draft's
  number is a working label until it is published; from then on it is permanent, never
  reused and never changed. Published numbers run from 1 without a gap, and the build
  refuses one. A withdrawn entry keeps its number. Groups never own a range of numbers.
- Addresses use readable names and never change once published. If one must, the old address
  forwards, and the release is major.
- Every cross-reference must resolve; the build checks it.
- Each entry is a Markdown file in `src/content/entries/`. Its front matter gives `kind`
  (`note`, `project` or `lab`), `number`, `title`, `summary` and `connects` (the numbers it
  links to); for notes and lab entries `confidence`; for a note `reason`, one sentence on
  its confidence word; for a project `repository`, its public repository's `https://`
  address. A project may also give `site`, its own site; `documentation`, where a library's
  documentation lives; and `install`, the places it is installed from, each a `name` and a
  `url`. Every address is `https://`, and only projects take these. They link the project's
  own places: not pages others generate about it, and not what its repository already leads
  to. `cites`, `withdrawn` and `revised` are described below, and `draft` under "Drafts".
  The schema refuses any other key, and a confidence word on a project.
- Front matter is written with plain `'`, `"`, `--` and `...`, as the text is. Pages set
  them as typographic marks, by the Markdown's rules (`src/lib/typography.ts`).
- The file name is the address: `src/content/entries/critical-rhino.md` is
  `/projects/critical-rhino/` for a project, or `/notes/critical-rhino/` for a note. It is
  lowercase words joined by hyphens. A lab entry has no page and no text: its summary
  describes it in the Writing index and on the home page.
- Every entry also has a short address, `/1/`, that forwards to its page, or to a lab
  entry's row in the Writing index (`/notes/#1`).
- An entry's text is set in the rows of the ruled margin. `## problem` starts a row with
  "problem" as its margin label; `---` starts a row with no label. On a note, the rows
  labeled _problem_ and _therefore_ are set as statements, larger. The title is the page's
  only `#` heading.
- A cross-reference in the text is an empty link to the entry's short address, `[](/1/)`;
  the page fills in "Critical Rhino (1)", linked to its address. Every entry the text
  refers to must be in `connects`.
- A diagram is a fenced block in the language `typogram`, followed by its caption: a
  paragraph in italics that says what to notice. The page draws it at build time with
  typograms, as a figure in the theme's ink. The build refuses a typogram without its
  caption. In a label, `'` draws a rounded corner and `-` a line, so labels avoid both. A `^`
  can't meet a box edge cleanly (on the edge it pokes through; below it, it stops short), so
  arrowheads go partway along their lines, which meet boxes at `+`.
- Never delete an entry: set `withdrawn` to one sentence saying why, and it keeps its number
  and its address, whose page then gives only that sentence. Nothing may connect to a
  withdrawn entry.
- `src/data/published.json` is the record of what has been published (`src/lib/record.ts`):
  every release from v1.0.0, at the moment it was prepared, in UTC; every entry, with the
  release that published it, the confidence word it was published with and each change
  after, each revision of a note, and the release that withdrew it; and every address. A
  time is held once, on its release; everything else names a release by its version.
- Only `make release:prepare` writes the record, and nothing is ever removed from it. The
  build checks it on every run: releases rise in version and in time; a revision or a
  change of word comes after publication and before any withdrawal; nothing is recorded
  twice. It also fails if a recorded number moves to another entry, a recorded address
  stops resolving, or a withdrawn entry is no longer withdrawn.
- Confidence is one of _settled_, _holding_ or _open_, on notes and lab entries only.
  Changing one is a minor release, and the release notes say why: one item of them, a list
  item or a paragraph, names the entry's number as a cross-reference gives it, `(12)`, and
  its new word. The release checks it.
- A published note that changes in substance gets `revised`: one sentence saying what
  changed. It is pending until the release moves it into the record, at that release, and
  removes it from the note; the note then shows it in its history. A revision is a minor
  release. A correction is not a revision and records nothing: a typo, punctuation, a link
  fixed or brought up to date. The build refuses `revised` on a note the record doesn't
  hold, since a note being published needs none, and on a withdrawn one.

## Drafts

- An entry is written as a draft before it is published. A draft carries `draft: true` in
  its front matter and lives only on the local `drafts` branch. It takes the next free
  number when it starts, so drafts can refer to one another.
- The build allows a draft, and a gap in the numbers, only on the `drafts` branch, and
  never when the `CI` environment variable is set. Anywhere else it refuses both
  (`src/lib/drafts.ts`). No tracked file on `main` carries the marker, the fixtures
  included: a test that needs a draft writes one to a temporary directory.
- Edits to published entries, to current work and to the opening are made on `main`, never
  on `drafts`, so nothing on `main` ever names a draft.
- Drafts never reach the public remote. The `drafts` branch is backed up to a private
  repository of its own, with its Actions turned off, whose address `drafts.backup` names
  in the local git configuration; the address stays out of tracked files.
- The pre-push hook sends a draft only to that address. A file version whose front matter
  sets a `draft` key, at any path and in any case, quoting or form, is a draft. A push
  carrying one anywhere else is refused, from any branch or tag, and so is every such push
  while `drafts.backup` is unset, empty or `origin`'s address. Its other checks run on the
  backup push too, so a draft is clean before it leaves the machine.

The commands carry a draft from its start to `main`:

- `make entry:new KIND=note TITLE="..."`, on `drafts`: takes the next free number, above
  every entry on `drafts` and on `main`; makes the file name from the title; and lays out
  the front matter for its kind, with the marker. A field still to be written holds
  "(to write)", which `entry:publish` refuses.
- `make dev` on `drafts` shows the site with every draft in it.
- `make entry:publish ENTRIES="<name> ..."`, on `main`: copies each finished draft from
  `drafts` without its marker, and leaves the files to be committed; the next release
  publishes them. It takes several at once, so drafts that refer to one another publish
  together. It refuses a gap in the published numbers, naming the draft still waiting or
  saying to renumber; a number `main` already has; and a reference, in `connects` or as
  `[](/N/)`, to a draft it isn't publishing.
- `make entry:renumber MOVES="15=16 16=15"`, on `drafts`: renumbers drafts all at once, so
  swaps work, and updates each `connects` and `[](/N/)` that names a moved draft. It changes
  only marked files. It never renumbers a published entry and never moves a draft onto a
  published number, but a draft may move off one, as when an entry added on `main` took a
  number a draft had.
- `make drafts:sync`, on `drafts`, after each release: merges `main` into it. A newly
  published entry takes `main`'s version, but only when the draft is unchanged since it was
  published; otherwise, as on any other conflict, the merge stops for a person to resolve.
  A merge never rewrites `drafts`, so its backup is never force-pushed. While `main` ends
  at a release commit with no tag, which may still be replaced, it waits. Matt then pushes
  `drafts` to the backup.

## The home page

- The opening is `src/content/home.md`: its `title`, `lede` and `cites` in front matter,
  its paragraphs in the body. It is used as written, with its punctuation set as an
  entry's is; the phase 1 document gives the rules an edit to it keeps to.
- Its `selected` lists the entries the home page leads with, as Selected work, in the order
  given. Each must be a current entry, named once; the build refuses anything else. A
  selected entry also stays in its usual group, so every group is complete.
- Current work is `src/content/now.md`: `updated`, the month it was last brought up to
  date (`YYYY-MM`), and `items`, each a `state` (`active`, `on hold` or `released`) and one
  line of `text`, its punctuation set as an entry's is; any prose in its body appears on
  `/now/` only. `/now/` shows every line, and the home page the active ones, with a link to
  the rest. Until the file exists, neither appears, and the navigation leaves out its link.
- A `released` line names its project's latest release as major and minor
  (`xmind-mcp 0.2`), so a patch release leaves it true. When a project releases a new minor
  or major version, the next release of the site updates its line, and every line is
  checked against the projects' releases before each release of the site.
- The rest is drawn from the entries, leaving out withdrawn ones, and from the export's most
  recent roles. A section with nothing in it is left out, along with any link to it.

## Experience

- `src/data/experience.json` is the résumé export's `site` profile, which the Experience
  page renders. Never edit it by hand: change the résumé repository, then run
  `make experience:import RESUME=<its checkout>`, which copies the export byte for byte.
  The checkout's path is given on the command line or in the environment, never committed.
- The pages set the export's punctuation as they print it, as they set an entry's, and
  leave code spans and addresses as written. The file, its fingerprints and its checks keep
  the export's own text.
- The import refuses a missing export, and never falls back to the copy committed here. It
  also refuses a draft, an unknown `schemaVersion`, any section or field the site doesn't
  render, contact details, a deny-list term and a banned phrase, and copies nothing. The
  build holds the committed copy to the same rules.
- The `cites` of an entry, or of the opening, lists the export's bullets it rests on, as
  `id@fingerprint`
  (`org.bullet@0123abcd`; `org@0123abcd` cites an entry's titles and dates). On import and
  on every build, a cited bullet that is gone or reworded fails, naming the copy, the
  bullet and its new fingerprint. Content rule 4 says when a citation may change.
- The page shows each role with one line. A bullet the copy cites but the page doesn't show
  is in the export's `citable` list as its id and fingerprint, never its text, and the
  check covers it the same way.

## Design

- Read [`docs/design.md`](docs/design.md) before changing anything visual. If a change breaks
  a rule there, change the rule there first, deliberately.
- Every color, size and measure is a token in `src/styles/tokens.ts`. Components read the
  tokens as CSS custom properties and never set their own values. Change a token and its row
  in the design notes' tables together.
- Contrast minimums are fixed: 4.5:1 for text, 3:1 for marks; decoration is exempt. When a
  check fails, change the color, never the minimum.
- Figures follow the rules in the design notes: a caption that says what to notice, a
  sentence instead when a sentence would do, motion only to explain a change, and a
  version that works without JavaScript.

## Checks

Run `make` to list every command. Start with `make setup`, which installs the locked
dependencies and enables the git hooks, and `make doctor`, which confirms that Node and npm
are at their pins (`.nvmrc` and the `engines` in `package.json`), that the dependencies
match the lockfile, that the private deny list is present, and that the hooks are on. It
also says whether `drafts.backup` is set, which only a checkout with drafts needs.

The hooks (`scripts/hooks/`) refuse a commit whose staged changes or message hold a term
from the deny list, and a push that would send one anywhere: a tag message, a commit
message, any version of a file, a path, or a branch or tag name. The push hook also refuses
`fixup!`, `squash!` and `amend!` commits, and sends a draft only to the backup ("Drafts").
It skips only what the remote already has, so a push to a new remote scans the whole
history. Never skip the hooks with `--no-verify`.

- `make check` runs every check; run it before each commit. So far:
  - `make typecheck`: `astro check` in strict mode; a warning fails it.
  - `make lint`: ESLint, for correctness; `make fmt:check`: Prettier, for formatting.
    `make fmt` formats everything.
  - `make test`: the unit tests, which hold the fixtures for the entry and address rules,
    the résumé export's rules and the import. They also build the fixture site, every kind
    of entry from `tests/fixtures/entries/`, and check its pages, cross-references, index,
    short addresses, home page and navigation. The release commands run in scratch
    repositories with a stub build, and once with the real build and `make check`, in a
    copy of the checkout, where a release publishes a new note.
  - `make tokens:check`: colors come only from `src/styles/tokens.ts`, every token is used,
    every `var()` names a token, the tables in `docs/design.md` match the tokens file, and a
    rule that changes at a width uses the query `src/styles/tokens-css.ts` writes for it: the
    phone width's (`phoneMedia`, or `widerThanPhoneMedia` for wider), or a row's
    (`narrowRowContainer`, for a row with no room for its aside). The phone width is never
    less than `phoneWidthAtLeast`, so a screen wider than a phone has room for a row's margin
    and main column beside a scrollbar.
  - `make contrast:check`: every color pair declared in the tokens file's `contrast` meets
    its minimum in both themes, and the measured tables in `docs/design.md` are right.
  - `make deny:check`: no term from the deny list in any tracked or new file, any path, or
    the built site. It builds the site first, and reports a hit by the term's line number
    in the list, never the term. A term matches as whole words, ignoring case, and a quote
    in it matches straight or curly (`scripts/lib/patterns.ts`).
  - `make banned:check`: the built site's text, including alt text and descriptions, holds
    no phrase from `scripts/banned-phrases.txt` (content rule 7), matched as the deny
    list's terms are.
  - `make addresses:check`: every address in `src/data/published.json` still resolves in
    the built site, to a page or a forward.
  - `make links:check`: every link and reference in the built site resolves, fragments
    included, and so does every forward's destination; nothing loads from another site;
    the visit counter in `src/lib/counter.ts` is the one outside address a page contacts,
    named only in the `data-goatcounter` attribute that `count.js` reads; no `mailto:` or
    `tel:` links. `/critical-rhino/` belongs to Critical Rhino's own site, a Pages site of the
    same account that this domain also serves: links there pass, and nothing is built there.

  The entry rules and the citation check run on every build, so `make build` fails on a
  broken one.

- `make workflows:check` lints the GitHub workflows with actionlint, shellcheck included,
  from its pinned Docker image. Run it after changing a workflow; it needs Docker, so
  `make check` leaves it out.

- `make build` builds the site into `dist/`. `make dev` serves it while you work, and
  `make preview` serves the built copy. `make fixtures:preview` builds and serves the
  fixture site, to see every kind of entry before the real ones exist.
- `make fonts` regenerates the font subsets from pinned upstream files, checked by SHA-256.
  It needs uv and the network; the subsets are committed, so nothing else does.
- `make counter` fetches GoatCounter's `count.js` from a pinned release, checked by SHA-256,
  into `public/goatcounter/`; the copy is committed. Every page runs it, so read a new
  release's script before committing it, and keep the release named in `ISC.txt` in step.
- `make images` renders the link-preview card and the icons into `public/` with a local
  Chrome, from the tokens, the fonts and the home page's opening. They are committed, so
  run it again after changing any of those, and look at the card before committing it.
- Dependencies are pinned to exact versions. Change one deliberately, with
  `npm install <package>@<version>`, and commit the lockfile with it.

## Commits

- Follow the `commit-message` skill in `.agents/skills/`: imperative, plain messages.
- No co-author or "generated with" trailers.
- Agents never push, never create tags by hand, and never create GitHub releases, issues or
  pull requests. Matt pushes.

## Releases

One version covers the site.

- **Major:** an address changes, so a saved link breaks.
- **Minor:** a new page, note or section, a changed confidence word, or a withdrawal.
- **Patch:** fixes that change no address, add nothing, and record nothing but the release
  itself.

To release:

1. Run `make release:prepare VERSION=1.3.0` on `main`, with nothing uncommitted. The
   version is the next patch, minor or major release after the last (after 1.2.1: 1.2.2,
   1.3.0 or 2.0.0), and a patch version is refused when the release would record anything
   but itself. It sets `VERSION`, builds the site, and stamps the record with the moment it
   runs, in UTC: the release, each new entry and address, each note's `revised` sentence,
   which it then removes from the note, each changed confidence word and each new
   withdrawal. Then it runs `make check` and commits `Release 1.3.0`. If anything fails, or
   it is stopped, it puts back every file it changed, and the refusal says what to do next.
   Last, it lists each published note whose text changed since the last tag without a
   `revised` sentence: a judgment, since a correction records nothing, so it never refuses.
   If one is a revision after all, add the sentence to the note, amend it into the release
   commit, and run it again.
2. Write the release notes for readers in `notes.md`, which git ignores: what's new, what
   changed, and any confidence changes with their reasons.
3. Run `make release VERSION=1.3.0 NOTES=notes.md`. It refuses an uncommitted change or
   untracked file, a branch other than main, a `VERSION` that doesn't match, a tag that
   exists, a `HEAD` that isn't the release commit, and notes that are empty or hold a
   deny-list term or banned phrase. Then it runs `make check`, and refuses unless the record
   and the build agree, as `make release:prepare` leaves them: anything the build has that
   the record lacks, an entry that still carries `revised`, a confidence word or withdrawal
   the record's latest doesn't match, a `VERSION` that isn't the record's latest release, a
   patch version at which any entry records something, and a confidence change the notes
   don't name. Only then does it create the annotated tag on `HEAD`, with the notes as its
   message, Markdown headings kept. It never pushes.
4. Matt pushes the commit and the tag: `git push origin main v1.3.0`. The `pre-push` hook
   checks every tag message, commit message and changed file before anything is sent.

The last release is the last tag, or a later release commit already on origin without
one. A release prepared and not tagged is tagged, or dropped, before the next is prepared.

To redo a release before it is pushed, run `make release:prepare` again with the same
version while its release commit is `HEAD`. It replaces the commit, starting from the record
at the commit before it and keeping the revisions the commit moved out of their notes, and
stamps the release afresh, with a new time. A fix found after the release commit goes before
it; the command says how to drop the commit and keep what follows. Whether the commit was
pushed is asked of origin itself. Once it is on origin, it is never replaced: tag it as it
is with `make release`, or fix it forward with the next release.

The release workflow runs `make check` again, then refuses a tag that isn't annotated,
doesn't match `VERSION` or isn't on the release commit, notes that fail the checks, and
everything `make release` refuses in the record, the build and the notes
(`node scripts/release.ts --verify`). It reads only the tagged commit, never git history, so
its shallow checkout reaches the same answer. One thing it can't see is a new page that
isn't an entry, added in a patch release, since addresses carry no version;
`make release:prepare` refuses that before the release commit. It creates the GitHub release
with the tag's notes, deploys to Pages, and asks the GitHub profile to redraw from the
release. The site changes only on a release.

- Both workflows read the deny list from the `DENY_TERMS` repository secret, and fail
  without it.
- The deploy runs only when the `DEPLOY_PAGES` repository variable is `true`. It stays unset
  until launch (v1.0.0), so nothing deploys before then. At launch, the `github-pages`
  environment also needs a rule that allows `v*` tags.
- The profile job turns on and runs the workflow in `matthewaburton/matthewaburton` with the
  `PROFILE_WORKFLOW_TOKEN` repository secret: a fine-grained token with Actions read and
  write on that repository alone. It expires in December 2027. Before then, create one with
  the same scope and replace the secret (`gh secret set PROFILE_WORKFLOW_TOKEN`). If it
  lapses, only that job fails, and the profile catches up on its daily run.
