# Phase 2: implementation plan

The build order for [Phase 2](phase-2-writing.md), agreed on 2026-12-15. The phase document
says what and why; this one says in what order, and what "done" means for each step. Each
step lands as local commits that Matt reviews and pushes. A fix found before the push folds
into the commit it fixes; pushed history is never rewritten. Unlike Phase 1's steps, these
change a live site: a step that changes what readers see ends in its own release, and a step
that changes only the tooling is pushed without one.

## Order

| Step | What                               | Ships as   |
| ---- | ---------------------------------- | ---------- |
| 1    | Drafts                             | no release |
| 2    | The record and `release:prepare`   | no release |
| 3    | Dates on pages                     | v1.3.0     |
| 4    | The feed and the home page's notes | v1.4.0     |
| 5    | The skill                          | no release |
| 6    | The first notes                    | v1.5.0     |

- **Drafts come first,** so the first notes can be outlined and written while the rest is
  built. The writing, not the code, is the longest part of the phase.
- **The record comes next.** The dates, the feed and the release's checks all read it, so
  its shape is the one decision that is expensive to change later.
- **Each release tests the step before it on a small change.** Dates are the first release
  made with `release:prepare`, before the feed depends on it.

## 1. Drafts

- **The marker.** An entry may carry `draft: true`. The build refuses it unless the
  checkout's branch is `drafts`, and always when the `CI` environment variable is set: CI
  checks out a pushed branch by its name, so a `drafts` that reached the public remote would
  otherwise build there.
- **The rules take whether drafts are allowed as an argument,** so the tests pass on any
  branch, `drafts` included. A test of the build's own branch detection uses a scratch
  checkout.
- **No tracked file on `main` carries the marker,** the fixtures included. A test that needs
  a draft writes one to a temporary directory.
- **Numbers.** Off `drafts`, the build refuses a gap: published numbers run from 1 without
  one. AGENTS.md and `docs/design.md` are reworded as the phase document says: numbers are
  given in the order entries are published, and never reused or changed once published.
- **The push guard.** The pre-push hook already reads every version of every file a push
  adds. It now refuses a push in which any of them, at any path, opens with front matter
  that sets a `draft` key, unless the address git gives the hook matches `drafts.backup` in
  the local git configuration.
  - Front matter is found after a byte-order mark, with either line ending. A `draft` key
    counts in any case or quoting, and with any value, since the schema allows only
    `draft: true`. It fails closed.
  - Only front matter counts, so a document that mentions the marker doesn't trip it.
  - A trailing `.git` or `/` on either address is ignored. The guard refuses every marked
    push while `drafts.backup` is unset, empty, or the same as `origin`'s address.
  - The deny scan and the refusal of fixup commits run on every push, the backup's
    included.
- **Commands:**
  - `make entry:new KIND=note TITLE="..."`, on `drafts` only. It takes the next free number,
    makes the file name from the title, and lays out the front matter for its kind, marker
    included.
  - `make entry:publish ENTRIES="<name> ..."`, on `main` only. It copies each named entry
    from `drafts` without its marker, and leaves the files to be committed. It refuses a
    gap, naming the draft still waiting, or saying to renumber when no draft holds the
    missing number. It also refuses an entry that connects or refers to a draft it isn't
    publishing.
  - `make entry:renumber MOVES="15=16 16=15"`, on `drafts` only. It applies every move at
    once, so swaps work, and changes only marked files: their numbers, and each `connects`
    and `[](/N/)` that names a moved draft. It never renumbers a published entry, and never
    moves a draft onto a published number. A draft may move off one, as when an entry
    added on `main` took a number a draft had.
  - `make drafts:sync`, on `drafts` only. It merges `main` into `drafts`. A published
    entry's file takes `main`'s version only when the draft is unchanged since it was
    published; otherwise it stops and names the file. Any other conflict also stops the
    merge for a person to resolve.
- **The backup** is a private repository with Actions turned off. Its address goes in
  `drafts.backup`, and Matt pushes `drafts` to it. `make doctor` says whether `drafts.backup`
  is set, without failing when it isn't, since only a checkout with drafts needs it.
- **AGENTS.md** says where drafts live, what the marker does, what each command does, what
  the guard refuses, and where edits to published entries are made.
- **Done when:**
  - The build refuses a marked entry and a gap off `drafts` and under CI, and builds a
    marked entry on `drafts`.
  - Each command's tests pass, a swap among them. `entry:publish` refuses a gap by naming
    the waiting draft.
  - The hook's tests, against scratch remotes, refuse a marked file sent to the public
    remote:
    - from `drafts`;
    - from a branch made from `drafts`;
    - from `main` with `drafts` merged into it;
    - to an address rather than a remote's name;
    - by a tag pointing at a draft's commit;
    - with the marker in another case or quoting, after a comment, with CRLF line endings
      or after a byte-order mark;
    - and, while `drafts.backup` is unset, to the backup too.
  - They send it to the backup, still refusing a deny-list term or a fixup commit there.
  - `drafts:sync` merges `main` after a publish with nothing left to resolve by hand, and
    stops on an entry changed on `drafts` after it was published.
  - `entry:renumber` moves a draft off a number that an entry added on `main` took.
  - A real draft reaches the private backup.

## 2. The record and `release:prepare`

- **The record's shape.** `src/data/published.json` gains the releases and each entry's
  history. A time is held once, on its release; everything else names a version. In this
  example the second entry is made up, to show every field:

  ```json
  {
    "releases": [
      { "version": "1.0.0", "at": "2026-11-29T15:52:13Z" },
      { "version": "1.1.0", "at": "2026-12-15T00:08:09Z" }
    ],
    "entries": [
      {
        "number": 12,
        "id": "why-this-site-is-numbered",
        "published": "1.0.0",
        "confidence": [{ "version": "1.0.0", "word": "settled" }]
      },
      {
        "number": 20,
        "id": "an-example",
        "published": "1.6.0",
        "confidence": [
          { "version": "1.6.0", "word": "open" },
          { "version": "1.8.0", "word": "holding" }
        ],
        "revisions": [{ "version": "1.7.0", "text": "Adds the results of a second trial." }],
        "withdrawn": "1.9.0"
      }
    ],
    "addresses": ["/", "/1/", "/10/"]
  }
  ```

  - `confidence` holds the word an entry was published with, and each change after it.
  - `revisions` and `withdrawn` appear once there is one.
  - An entry the record doesn't hold has none of these, and shows no dates.
  - The build checks the record: every version it names is a release, and releases rise in
    both version and time. A revision or a change of word comes after publication and
    before any withdrawal, and a withdrawal after publication. No number, id or address is
    recorded twice. As now, nothing recorded is ever removed.
  - The build also refuses `revised` on an entry the record doesn't hold or on a withdrawn
    one, and an entry the record holds as withdrawn whose file no longer is.
  - The fixture site's record moves to the new shape in this step, so the tests pass
    throughout.

- **Filling it in.**
  - Each release from v1.0.0 to v1.2.1 is recorded at its tag's time, in UTC.
  - Entries 1 to 12 were published in 1.0.0, and 13 and 14 in 1.1.0.
  - Each confidence word is recorded as it was at publication. No word has changed since,
    and nothing has been revised or withdrawn.
  - The filled-in record is checked against the tags once, in this step. CI never reads
    tags.
- **`revised`.** A note may carry `revised`, one sentence saying what changed. Only the
  release moves it into the record. AGENTS.md says what counts as a revision, and what is
  a correction, which records nothing.
- **`make release:prepare VERSION=x.y.z`,** on `main`, with a clean tree. In order, it:
  1. Refuses a version that isn't the next patch, minor or major release after the last
     (x.y.z+1, x.y+1.0 or x+1.0.0). The last release is the last tag, or a later release
     commit already on origin without one. It also refuses a patch version when the
     release would record anything but itself.
  2. Sets `VERSION`, builds the site, and stamps the record with the moment it runs, in UTC:
     - the release itself;
     - new entries and addresses;
     - each `revised` sentence, which it then removes from its file;
     - each changed confidence word;
     - each new withdrawal.
  3. Runs `make check`, and commits `Release x.y.z`. If anything fails, or it is stopped,
     it puts back every file it changed: `VERSION`, the record and the notes it touched.
     Nothing is left for a rerun.
  4. Lists, last, each published note whose text changed since the previous release's tag
     without a `revised` sentence. The list is for a judgment, so it never refuses. A note
     whose only change is its withdrawal isn't listed, and neither is a project.
     Before writing anything, it also checks that each `revised` it removes leaves the
     note's front matter reading as before, without it.
- **Running it again.** The only rerun replaces the unpushed `Release x.y.z` commit at
  `HEAD`.
  - It starts from the record as committed before the release, at the commit before the
    release commit, not the last tag's: v1.2.1's record is in the older shape. It carries
    over the revisions the earlier run recorded, since it removed their sentences. A new
    `revised` sentence, amended into the release commit, replaces one.
  - Everything else is stamped afresh, with a new time.
  - A fix found after the release commit goes before it: the refusal gives the command
    that drops the release commit and keeps what follows it, which brings the `revised`
    sentences back.
  - Whether the release commit was pushed is asked of origin itself, as the pre-push hook
    asks. A pushed one is never dropped: tag it as it is with `make release`, or fix it
    forward with the next release.
  - Every refusal's advice works when followed as written, and the tests follow each.
  - A release the record holds that no tag has, and that isn't on origin, is tagged or
    dropped before the next is prepared. A tag origin has and the clone lacks is fetched
    first. The stamped record must hold everything the last tag's record held.
- **`make release`, and the release workflow's `--verify`,** read the build and the
  record at the tagged commit, never git history. They refuse:
  - a `HEAD` whose subject isn't `Release x.y.z`, the commit `release:prepare` made;
  - anything the build has that the record lacks, as now;
  - an entry that still carries `revised`;
  - an entry whose confidence word or withdrawal differs from the record's latest;
  - a `VERSION` that isn't the record's latest release;
  - a patch version at which any entry records something;
  - a confidence change unless one item of the notes holds both the entry's number, as a
    cross-reference gives it (`(12)`), and its new word. An item is a list item or a
    paragraph, as Markdown reads them, its wrapped lines joined: a heading, a rule or a code
    block is none, and only a bullet or a list starting at 1 interrupts a paragraph, so a
    wrapped line beginning "16. " stays in it. Code spans, link destinations and autolinks
    don't count. Case is ignored, and so are `_` or `*` around the word, but not a word
    joined to it by them, or a suffix. A change is a word recorded after the first; the
    first is the word an entry was published with.
- **What `--verify` can't see:** a new page that isn't an entry, added in a patch, since
  addresses carry no version. `release:prepare` refuses that before the release commit.
- **`make addresses:record` retires,** since `release:prepare` does its work. AGENTS.md's
  "To release" is rewritten around `release:prepare`.
- **Done when:**
  - The record holds the filled-in history, and the build checks it.
  - `release:prepare`'s tests, in scratch repositories, cover each case:
    - a new entry;
    - a revision;
    - a confidence change;
    - a withdrawal;
    - an unmarked change;
    - a refused patch;
    - a rerun that replaces its commit without losing or duplicating anything;
    - a failed check, a failed build, a write that fails and an interruption, each
      putting back every file;
    - each refusal's advice, followed.
  - One test prepares a release with the real build and `make check`, in a copy of the
    checkout, so the checks that read the record run on a stamped one.
  - `make release` and `--verify` each refuse every case in their list, and `--verify`
    gives the same results from a shallow clone of the tag.

## 3. Dates on pages (v1.3.0)

- **`docs/design.md` first:**
  - where a note's and a project's publication date sits;
  - how a note's history reads at its foot, in release order, and in what order a revision
    and a confidence change in one release appear;
  - whether a withdrawn entry's page shows dates.
- **Approval:** Matt approves the design notes from screenshots of the fixture site's pages,
  in both themes, before the code is written.
- **Revision sentences** are set with typographic punctuation, as other front matter is.
- **Notes** show when they were published. At a note's foot, each revision and confidence
  change follows with its month and year.
- **Projects** show only when they were published.
- **Unrecorded entries:** an entry the record doesn't hold shows no dates.
- **The fixture site** gets a record with every kind of event, and one entry left out of it.
- **Done when:**
  - The fixture site shows each case.
  - The real pages show their publication dates.
  - v1.3.0 is released with `release:prepare`, the first release made that way, and checked
    live.

## 4. The feed and the home page's notes (v1.4.0)

- **`docs/design.md` and AGENTS.md first:**
  - the feed's link in the head, the Writing index and the colophon;
  - the home page's notes;
  - where a figure's identifier sits.
- **The checks learn files:**
  - The record holds `/feed.xml`, and `release:prepare` records it. The record's rule for
    addresses, which today requires a closing `/`, accepts a file's address.
  - The address check resolves a file's address to the file itself.
  - The links check reads the feed, with its content unescaped, and treats its absolute
    links to the site as the site's own, fragments included.
  - The banned check reads the feed's text, unescaped.
  - The deny check already reads every built file.
- **The figure's identifier** moves from its caption to the figure, and the caption takes
  `figure-N-caption`, which the drawing's `aria-labelledby` then names.
- **The feed** at `/feed.xml`, as the phase document describes. A test parses it and checks
  it against Atom's required elements and the phase document's rules:
  - each entry's identifier is its full short address;
  - times are full times in UTC;
  - the author is a name only;
  - links are absolute;
  - code carries no colors;
  - entries are newest first;
  - a withdrawn entry carries only its sentence;
  - an unrecorded entry is left out;
  - a note's content holds its confidence line and reason, and a project's its links;
  - a diagram becomes its caption and a link to it, and margin labels become headings.
- **The home page** shows the five highest-numbered current notes, oldest first. Once there
  are more, the Writing index's link follows them, as the phase document says; the home
  page's groups today put their link under the heading, so the design notes settle where it
  sits. The fixture site gets at least six notes.
- **Done when:**
  - The fixture site's feed and the real one pass the test.
  - Every check reads the feed.
  - A link to a figure lands on the figure, and the drawing is still named by its caption.
  - The fixture home page shows five of its six or more notes, and the link.
  - v1.4.0 is released, and the live feed opens in a feed reader.

## 5. The skill

- **`write-a-note`** in `.agents/skills/`: outline, draft, review, publish and release, each
  stage naming its command, and pointing to AGENTS.md for the rules rather than repeating
  them.
- **Done when** every command it names works as it describes, and it states no rule that
  AGENTS.md doesn't.

## 6. The first notes (v1.5.0)

- **The notes:** "Owning a frozen fork" and "Skills that drift on purpose", from the phase
  document's table.
- **Writing:** each is written on `drafts` from step 1 on, starting from an outline. Each is
  reviewed against the content rules before it is published.
- **Publishing:** if the two refer to each other, they're published together with
  `entry:publish`, then `release:prepare`, the release notes and `make release`.
- **Done when** every Phase 2 exit criterion holds.

Phase 3 starts with its own planning session.
