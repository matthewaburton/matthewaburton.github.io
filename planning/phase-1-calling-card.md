# Phase 1: Calling card (v1.0.0)

**Goal:** launch on mattburton.dev with the pages every reader needs, and the numbering
system already enforced.

## Pages

| Page                            | Address                             | Content                                                                                                                                  |
| ------------------------------- | ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Home                            | `/`                                 | The opening, current work, notes, projects, lab, an experience summary (a short list of roles from the export, not prose), the colophon. |
| Writing index                   | `/notes/`                           | Every numbered entry in writing order, filterable by kind; select one to highlight what it connects to.                                  |
| Note: why this site is numbered | `/notes/why-this-site-is-numbered/` | The credit to _A Pattern Language_, and what the site borrows and leaves alone. Ships with the launch.                                   |
| Project pages                   | `/projects/<slug>/`                 | One per project: problem, approach, a diagram where one helps, cross-references.                                                         |
| Experience                      | `/experience/`                      | Rendered from the résumé export: every role, with one line each.                                                                         |
| Current work                    | `/now/`                             | What is active, on hold and released. Also summarized on the home page.                                                                  |
| Lab                             | on the home page and index          | Private projects in development, described but never linked.                                                                             |

Labels follow the formal register: "Current work" and "Projects", not "What I'm on" or
"Things I've built".

### The home page opening (approved 2026-11-27, revised 2026-11-28)

It leads with what Matt has built and the teams he has led, never with a vendor (AGENTS.md,
content rule 11). Every fact in it comes from the résumé export; see "Experience data" for
what the `site` profile must carry first. Use it as written.

Any later edit to the experience paragraph (the fourth) keeps to the rules it was written
under:

- Lead with outcomes: what changed, not what Matt was in charge of.
- Group the work by kind, not employer by employer, and leave titles and dates to the
  Experience page.
- Close on Matt's current focus, not on a product.

> **I build teams, and I build with them.**
>
> _I design the systems, lead the engineers who build them, and write code beside them._
>
> Many of the problems I've taken on had no answer on the shelf that fit: flight tracking built
> for bandwidth-limited tactical networks in Iraq; street-level imaging for units in the field
> at under a fifth of the cost of the reference system; data pipelines for an annuity company's
> operations department, purpose-built where the alternative was an outsourced low-code
> customization.
>
> After serving as a non-commissioned officer in the U.S. Marine Corps, I went on to lead
> engineering for whole systems, not only their software. For retail in-store media, I ran
> engineering for everything behind the screens, from the hardware and apps to a
> media-management service and the back end, with atomic updates in the style of ChromeOS across
> thousands of kiosks. I also co-designed and co-built the application platform those apps ran
> on. For counter-drone sensor systems serving DHS and DoD, I headed an engineering organization
> that ran from software to mechanical, electrical and test engineering, and I led the effort
> that roughly tripled the number of simultaneous radar tracks the core product could handle. I
> directed the work that took a fleet of credit-application kiosks from more than 100 distinct
> software versions to over 95% running the current one. Today I lead the team that built an
> internal accelerator for generating deployable AI agent projects; I oversaw the project end to
> end and wrote its core engine, before the platform's vendor shipped a tool of its own. My
> focus now is helping teams build with AI, operationalize it, and use it well.
>
> When the tool I need doesn't exist, I build it, sometimes by an unusual route: my Google
> Sheets server answers AI clients in TOON, a compact format that names each field once instead
> of on every row, to cut what models pay to read the data. Two research projects, not yet
> public, go further: a way to structure services so that every outside need of a use case is
> one named function, and a way for an agent to learn a business by interviewing the people
> who build its software.

**Citations.** These are the `site` bullets the opening rests on, as `id@fingerprint` from the
wording Matt approved (see "Drift check" under "Experience data"). Phase 1 moves them into the
page's front matter.

- The third paragraph (the problems): `amti.aes-tactical@962a543b`,
  `aterrasys.street-view-darpa@277c8338`, `venerable.ops-pipelines@9840f148`.
- The fourth paragraph (experience): `usmc.service-summary@2c061640`,
  `vs-networks.system-scope@ea5fae24`, `vs-networks.app-platform@3f3829a2`,
  `syzygy.org-disciplines@458e7a31`, `syzygy.track-capacity@9ada0ebe`,
  `versatile-credit.version-consolidation-fleet@3f81e0ad`, `tgs.team@426561f9`,
  `tgs.wrote@24564c7f`, `tgs.engine@64264495`, `tgs.focus@fd8baa68`.

## Entries and numbering

- Every note, project and lab entry has a number, given in the order entries are written,
  permanent, and never reused. The launch set's order is set once, at launch, and recorded
  in the content.
- Cross-references render as the entry's title and number, "Critical Rhino (1)", and link to
  the entry's readable address.
- Notes and lab entries carry a confidence word (_settled_, _holding_, _open_). Projects do
  not.
- Optional short addresses (`/1`) forward to the readable one.

## Experience data

- A make target copies the résumé export into the repository: only the final
  `profile.json` for the `site` profile. It refuses a file marked `draft: true` or a
  `schemaVersion` it doesn't know.
- If that file is missing, the target fails loudly. It never falls back to an older copy,
  including the one already committed here. The résumé repository deletes its earlier file
  when an export is refused or fails, so a missing file means the latest export did not
  pass, and the release stops there.
- The copied file is committed, so the site builds without access to the private résumé
  repository. Each release shows a one-line provenance change.
- The committed file is public, so it holds only what the site renders. The import refuses
  any section the site doesn't render, rather than committing it unseen.
- The content rules cover the Experience page too, because it renders every bullet the
  export carries. Where a résumé bullet's wording doesn't suit the site, the `site` profile
  selects a site-only version, and the résumé keeps its own.
- **Drift check.** Copy that rests on employer work (the opening, project pages, notes) can
  outlive the bullet it cites: a bullet is reworded in the résumé, the export changes, and
  the copy still says the old thing. So each piece of such copy records the `site` bullets
  it cites as `id@fingerprint`, taken from the wording Matt approved it against. Notes and
  pages keep this in front matter; the opening's citations sit beside its text here until
  Phase 1 moves them into the page.
  - The fingerprint is the first 8 hex digits of SHA-256 over the UTF-8 bytes of the
    bullet's `text`, exactly as `profile.json` carries it (inline markup included, nothing
    trimmed or normalized). The résumé repository uses the same scheme, so a fingerprint
    means the same thing in both.
  - On import and on build, a cited ID that is missing (dropped or renamed), or whose
    fingerprint differs (reworded), fails the build. The message names the copy, the bullet
    and the new fingerprint.
  - A recorded fingerprint changes only after Matt re-reads the copy against the new
    wording.
  - Titles and dates may be cited too. An entry's fingerprint covers its organization, then
    one "title from to" line per position, joined by newlines.
- The export carries no summary paragraph. The home page opening is the site's summary, and
  the résumé's summary stays worded for résumé readers.
- The project pages cover open-source work, so Experience doesn't repeat it: the `site`
  profile drops the export's Open Source entries (Matt, 2026-11-28).
- Experience shows each role with one line, the bullet the `site` profile selects for it,
  and no skills section (Matt, 2026-11-28). Copy may still cite a bullet the page doesn't
  show: the export carries it in `citable` as its id and fingerprint, without its text, and
  the drift check treats it like any other.
- The JSON carries two inline forms (`` `code` `` and `[text](url)`); the renderer parses
  exactly those and nothing else.
- The export never contains contact details, and the site adds none.
- Matt approved the `site` profile and cleared its hold on 2026-11-27, so the export is
  real. Every bullet the opening's approved paragraphs cite is in it, shown or as a
  fingerprint, including the site-only engine bullet that keeps its timing ("before the
  platform's vendor shipped a tool of its own") and the fuller street-view bullet. The site
  renders the export's dates as given.

## Projects at launch

Matt chose the set on 2026-11-28: Critical Rhino, typograms, xmind-mcp, golem, sheets-mcp,
trello-mcp, logging, agent-skills and predictioneers-game-skill, each with its own page and a
link to its public repository. Private projects (Kerando, Mundology) appear in the lab,
described, without links. [The implementation plan](phase-1-implementation.md) gives the
build order.

## Launch checklist

1. Create `matthewaburton/matthewaburton.github.io` on GitHub (public). Before the first
   push, run the deny-list check across the whole history.
2. Enable Pages from GitHub Actions; allow `v*` tags in the `github-pages` environment.
3. Set the custom domain `mattburton.dev` in the Pages settings (the domain is already
   verified on the account). Point DNS at GitHub Pages: apex records plus a `www` record.
   Enforce HTTPS (required for `.dev`).
4. Verify `mattburton.dev` in Google Search Console as a Domain property (a DNS TXT record).
   It covers every path, Critical Rhino's included. Create the GoatCounter site; its script
   is served from this site, so the counter is the only outside address a page contacts.
5. Run `make addresses:record` and commit the record with the release. Turn on the deploy
   job, tag v1.0.0 with release notes, and push. Confirm that GoatCounter receives counts.
6. **Critical Rhino moves with it** to `mattburton.dev/critical-rhino/`; GitHub forwards the
   old address. At Critical Rhino's next release, update its four hard-coded addresses
   (`SITE_URL` in `scripts/rhino.py`, the README, and the VS Code extension's README and
   `package.json`). The Search Console domain property already covers its new address.
7. Trim the GitHub profile README (`matthewaburton/matthewaburton`) to point at the site.

## Exit criteria

- Every page above builds, passes `make check`, and reads well at phone width in both themes.
- The résumé export is approved and copied; no draft data ships.
- v1.0.0 is live on mattburton.dev over HTTPS, and Critical Rhino still resolves.
