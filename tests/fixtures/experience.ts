// An invented résumé export that keeps every rule, for the tests to break one rule at a
// time (tests/experience.test.ts, tests/import.test.ts).

// The tests break the export on purpose, into shapes no type allows, so it is loosely typed.
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- see above
export type Loose = Record<string, any>

/** The fingerprint of the citable bullet's text, "Wrote the engine." */
export const WROTE = "44ea8a4e"

/** A fresh export that keeps every rule; each test breaks one. */
export function exported(): Loose {
  return {
    schemaVersion: 2,
    profile: "site",
    draft: false,
    source: { repository: "mattb-cv", commit: "0".repeat(40), dirty: false },
    person: { name: "A. Person" },
    headerLinks: [
      { id: "linkedin", title: "LinkedIn", url: "https://www.linkedin.com/in/someone", icon: "x" },
      { id: "github", title: "GitHub", url: "https://github.com/someone", icon: "x" },
    ],
    sections: [
      {
        type: "entries",
        title: "Experience",
        entries: [
          {
            id: "acme",
            kind: "role",
            organization: "Acme",
            from: "2020-01",
            to: "present",
            positions: [{ title: "Engineer", from: "2020-01", to: "present" }],
            display: "full",
            bullets: [
              {
                id: "acme.built",
                text: "Built the `widget` service; see [the notes](https://example.com/n).",
              },
              { id: "acme.led", text: "Led the team." },
            ],
          },
          {
            id: "initech",
            kind: "role",
            organization: "Initech",
            from: "2018-03",
            to: "2019-12",
            positions: [{ title: "Developer", from: "2018-03", to: "2019-12" }],
            display: "brief",
            bullets: [],
          },
        ],
      },
    ],
    // "Wrote the engine.", cited but not shown.
    citable: [{ id: "acme.wrote", fingerprint: WROTE }],
  }
}

/** The export's roles, to break one. */
export const roles = (raw: Loose) => raw.sections[0].entries
