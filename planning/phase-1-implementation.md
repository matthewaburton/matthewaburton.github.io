# Phase 1: implementation plan

The build order for [Phase 1](phase-1-calling-card.md), agreed on 2026-11-28. The phase document
says what and why; this one says in what order, and what "done" means for each step. Each
step lands as local commits that Matt reviews and pushes. A fix found before the push folds
into the commit it fixes; pushed history is never rewritten. Nothing deploys until step 7.

## Copy

- Every fact comes from a source: a repository's README, the résumé export or the design
  notes. Content rule 10 covers a fact that is missing or unclear.
- Copy that rests on employer work cites the `site` bullets it uses (`id@fingerprint`), and
  the drift check holds it to them.
- Changes to the résumé export are made in the résumé repository, never from here.

## 1. Experience data

- `make experience:import` copies the export's final `profile.json` for the `site` profile
  into `src/data/`. The résumé checkout's location comes from a variable, never from a path
  in a tracked file. It refuses a file marked `draft: true`, an unknown `schemaVersion`, or
  a section the site doesn't render, and fails loudly when the file is missing, never
  falling back to the committed copy.
- Every section the export carries is rendered, or the `site` profile drops it: the project
  pages cover open-source work, so the profile drops its Open Source section, and Experience
  shows no skills. The profile selects one line per role; a bullet the copy cites but the
  page doesn't show travels as its fingerprint alone (`citable`).
- The drift check: on import and on every build, a cited ID that is missing, or whose
  fingerprint differs, fails the build, naming the copy, the bullet and the new fingerprint.
  Titles and dates can be cited too, as the phase document describes.
- `/experience/` renders every role in the export with its one line, in the site's design. The
  renderer parses the export's two inline forms, `` `code` `` and `[text](url)`, and
  nothing else.
- **Done when** each refusal, and a planted drift (a renamed bullet and a reworded one),
  fails with a clear message, the Experience page renders the real export, and `make check`
  passes.

## 2. Entries

- A page layout for each kind with a page: notes at `/notes/<slug>/`, projects at
  `/projects/<slug>/`. Lab entries appear on the home page and the Writing index,
  described, with no link out.
- Cross-references render as the entry's title and number, "Critical Rhino (1)", and link
  to its readable address.
- The Writing index at `/notes/`: every entry in writing order, filterable by kind;
  selecting one highlights what it connects to. Without JavaScript it is a complete,
  readable list.
- Short addresses (`/1`) forward to the readable one. The link and address checks treat a
  forward as a page.
- **Done when** fixture entries of every kind render, every cross-reference resolves, the
  index works with and without JavaScript, and the forwards resolve.

## 3. The home page

- The opening exactly as approved in the phase document, its citations moved into the
  page's front matter, where the drift check reads them.
- Current work, notes, projects and the lab in summary; a short list of roles from the
  export; the colophon.
- The token specimen page retires. Every token is still used by a real page, or it leaves
  the tokens file and the design notes together (`make tokens:check`).
- **Done when** the home page renders the real opening with the drift check passing, and the
  specimen is gone.

## 4. Content

- **The launch set** (Matt, 2026-11-28): project pages for Critical Rhino, typograms,
  xmind-mcp, golem, sheets-mcp, trello-mcp, logging, agent-skills and
  predictioneers-game-skill, each with the problem, the approach, a diagram where one
  helps, and cross-references; Kerando and Mundology in the lab; and the note "Why this site
  is numbered". The set's order, and so its numbers, is fixed once, before launch.
- **The launch order** (Matt, 2026-11-28): the order in which the work each entry describes
  began, by its repository's history, and the note last, since it is written for the launch.
  Critical Rhino's colors are older than its repository; its number follows the measured
  scheme its page describes. 1 xmind-mcp, 2 sheets-mcp, 3 agent-skills, 4 golem, 5
  trello-mcp, 6 typograms, 7 The Predictioneer's Game skill, 8 mab-go/logging, 9 Kerando,
  10 Mundology, 11 Critical Rhino, 12 "Why this site is numbered".
- Each page describes exactly what Matt did. Where a project continues work begun
  elsewhere, as typograms does, the page says what he added (content rule 1).
- `/now/`: what is active, on hold and released.
- **Selected work** (Matt, 2026-11-28): the home page opens its summaries with a short list
  of entries chosen in the home page's front matter, in the order given, so it can lead with
  any entry whatever its number. Each selected entry also stays in its usual group, so
  every group, and the navigation's link to the projects, is complete.
- **Done when** every page's copy is final, keeps the content rules, and passes `make check`.

## 5. Visit counts

- GoatCounter's `count.js` is served from the site, with its licence beside it. The counter
  it reports to is the only outside address the site contacts, and the link check allows
  exactly that address. No cookies and no consent banner.
- **Done when** the built site loads nothing from another site and the script is configured
  for the counter. The first counted visit is confirmed at launch.

## 6. Fit and finish

- Every page at phone width in both themes; headings, landmarks, focus order and alt text;
  every page works without JavaScript; figures follow the design notes.
- **Done when** every page has been checked in screenshots, in both themes at desktop and
  phone widths, and `make check` passes.

## 7. Launch

- The phase document's launch checklist, in order: the custom domain, DNS and HTTPS; Search
  Console and GoatCounter; `make addresses:record`, committed with the release; the
  `github-pages` environment allowing `v*` tags; `DEPLOY_PAGES` set to `true`; v1.0.0,
  tagged with `make release` and pushed by Matt; Critical Rhino's move; the profile README.
- **Done when** every Phase 1 exit criterion holds.

Phase 2 starts with its own planning session.
