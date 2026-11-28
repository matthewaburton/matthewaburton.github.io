# Phase 3: Workbench (v1.x)

**Goal:** live demonstrations that show what the projects do, built as reusable figure
components that follow the site's rules for media.

## The rules for figures

From [`AGENTS.md`](../AGENTS.md), and the test every figure must pass:

- Every figure has a caption that says what to notice. If the caption can't be written, cut
  the figure.
- If a sentence would do the same job, use the sentence.
- Motion only explains a change. Nothing animates on load, and reduced-motion settings are
  respected.
- Every figure works without JavaScript, at least as a static image with its caption.
- Every color in a figure passes the same contrast checks as the page.

## Candidates

| Demonstration                       | Project                   | Notes                                                                                                                            |
| ----------------------------------- | ------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| The contrast figure, as a component | Critical Rhino            | Already prototyped. Pick a role and a surface; see the ratio and the verdict.                                                    |
| A typograms playground              | typograms                 | Type plain text, see the diagram. Pin a built release artifact, as the typograms roadmap prescribes for downstream use.          |
| A sample forecast report            | predictioneers-game-skill | Embed a rendered example report.                                                                                                 |
| A golem session, replayed           | golem                     | A journal excerpt with its terminal view; needs a recorded session first.                                                        |
| Every pair, at a glance             | Critical Rhino            | The full role-by-surface matrix from the mockups.                                                                                |
| A timeline figure                   | the site                  | Matt likes the timeline figure from the mockups. It suits data where duration is the point, such as a project's release history. |

## Exit criteria

- At least two demonstrations shipped, each on its project's page, each passing the figure
  rules and the contrast check.
- Figure components documented in `docs/design.md`.
