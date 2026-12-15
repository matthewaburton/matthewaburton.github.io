// Fixtures for the résumé export's rules (src/lib/experience.ts): what the import and the
// build accept, the drift check, and the inline renderer. The export here is invented.

import assert from "node:assert/strict"
import { test } from "node:test"
import {
  checkCitations,
  displayInline,
  displayRoles,
  entryText,
  fingerprint,
  formatRange,
  loadExperience,
  parseInline,
  readExperience,
  rolesOf,
} from "../src/lib/experience.ts"
import { exported, roles, WROTE } from "./fixtures/experience.ts"

const problemsOf = (raw: unknown) => readExperience(raw).problems

test("an export that keeps every rule is accepted", () => {
  const { experience, problems } = readExperience(exported())
  assert.deepEqual(problems, [])
  assert.equal(rolesOf(experience!).entries.length, 2)
})

test("a draft is refused, whatever else it holds", () => {
  const raw = { ...exported(), draft: true }
  const problems = problemsOf(raw)
  assert.equal(problems.length, 1)
  assert.match(problems[0]!, /is a draft/)
})

test("an unknown schemaVersion is refused", () => {
  for (const schemaVersion of [1, 3]) {
    const problems = problemsOf({ ...exported(), schemaVersion })
    assert.equal(problems.length, 1)
    assert.match(
      problems[0]!,
      new RegExp(`schemaVersion is ${schemaVersion}, and the site knows only 2`),
    )
  }
})

test("a section the site doesn't render is refused, by name", () => {
  const raw = exported()
  raw.sections.push({ type: "summary", points: ["A summary."] })
  assert.match(problemsOf(raw).join("\n"), /section 2 \(summary\) isn't rendered by the site/)
})

test("a section of projects is refused, naming each one", () => {
  const raw = exported()
  raw.sections.push({
    type: "entries",
    title: "Open Source",
    entries: [
      {
        id: "tools",
        kind: "project",
        name: "tools",
        url: "https://example.com",
        display: "full",
        bullets: [],
      },
    ],
  })
  const problems = problemsOf(raw)
  assert.equal(problems.length, 1)
  assert.match(
    problems[0]!,
    /section 2 \(entries "Open Source"\) holds entries the site doesn't render: tools \(project\)/,
  )
})

test("the export has exactly one section of roles, and no skills section", () => {
  const none = exported()
  none.sections.pop()
  assert.match(problemsOf(none).join("\n"), /0 sections of roles/)
  const two = exported()
  two.sections.push(structuredClone(two.sections[0]))
  assert.match(problemsOf(two).join("\n"), /2 sections of roles/)
  const skills = exported()
  skills.sections.unshift({ type: "skills", groups: [], certifications: [] })
  assert.match(problemsOf(skills).join("\n"), /section 1 \(skills\) isn't rendered by the site/)
})

test("anything else the site doesn't render is refused, with its path", () => {
  const worded = exported()
  worded.citable[0].text = "Wrote the engine."
  assert.match(problemsOf(worded).join("\n"), /citable\[0\]/)
  const extra = exported()
  extra.location = "Somewhere"
  assert.notDeepEqual(problemsOf(extra), [])
  const dirty = exported()
  dirty.source.dirty = true
  assert.match(problemsOf(dirty).join("\n"), /source\.dirty/)
  const date = exported()
  roles(date)[0].from = "2020-13"
  assert.match(problemsOf(date).join("\n"), /a month is YYYY-MM/)
})

test("a citable bullet carries an id and a fingerprint, once, and is never also shown", () => {
  const shown = exported()
  shown.citable.push({ id: "acme.led", fingerprint: fingerprint("Led the team.") })
  assert.match(problemsOf(shown).join("\n"), /citable acme\.led: is shown too/)
  const twice = exported()
  twice.citable.push(structuredClone(twice.citable[0]))
  assert.match(problemsOf(twice).join("\n"), /citable acme\.wrote: is listed twice/)
  const short = exported()
  short.citable[0].fingerprint = "44ea8a4"
  assert.match(problemsOf(short).join("\n"), /a fingerprint is 8 hex digits/)
})

test("a header link that goes anywhere but LinkedIn or GitHub is refused", () => {
  const raw = exported()
  raw.headerLinks.push({ id: "site", title: "Site", url: "https://example.com", icon: "x" })
  assert.match(
    problemsOf(raw).join("\n"),
    /headerLinks\[2\]\.url: a header link goes to LinkedIn or GitHub/,
  )
})

test("contact details anywhere in the export are refused", () => {
  for (const text of [
    "Write to someone@example.com.",
    "Call [now](tel:5551234567).",
    "Call 555-123-4567.",
    "Call (555) 123 4567.",
  ]) {
    const raw = exported()
    roles(raw)[0].bullets[1].text = text
    assert.match(problemsOf(raw).join("\n"), /holds (an email|a mailto|a phone)/, text)
  }
})

test("a backtick outside a code span is refused", () => {
  const raw = exported()
  roles(raw)[0].bullets[1].text = "Led the `team."
  assert.match(problemsOf(raw).join("\n"), /acme\.led: has a backtick outside/)
})

test("loadExperience throws every reason at once", () => {
  const raw = exported()
  roles(raw)[0].from = "soon"
  roles(raw)[1].to = "later"
  assert.throws(
    () => loadExperience(raw),
    (error: Error) => {
      assert.match(error.message, /src\/data\/experience\.json can't be used/)
      assert.equal(error.message.match(/a month is YYYY-MM/g)?.length, 2)
      return true
    },
  )
})

test("a fingerprint is the first 8 hex digits of the SHA-256 of the exact text", () => {
  assert.equal(fingerprint(""), "e3b0c442")
  assert.equal(fingerprint("abc"), "ba7816bf")
  assert.notEqual(fingerprint("Led the team."), fingerprint("Led the team. "))
})

test("an entry's own text is its organization, then one line per position", () => {
  const experience = loadExperience(exported())
  assert.equal(entryText(rolesOf(experience).entries[0]!), "Acme\nEngineer 2020-01 present")
})

test("the drift check passes citations that match the export", () => {
  const experience = loadExperience(exported())
  const cites = [
    `acme.led@${fingerprint("Led the team.")}`,
    `acme@${fingerprint("Acme\nEngineer 2020-01 present")}`,
  ]
  assert.deepEqual(checkCitations(experience, [{ copy: "entry 1 (a)", cites }]), [])
})

test("the drift check fails a renamed bullet, naming the copy and the bullet", () => {
  const cite = `acme.led@${fingerprint("Led the team.")}`
  const raw = exported()
  roles(raw)[0].bullets[1].id = "acme.leads"
  const problems = checkCitations(loadExperience(raw), [{ copy: "entry 1 (a)", cites: [cite] }])
  assert.equal(problems.length, 1)
  assert.match(problems[0]!, /^entry 1 \(a\) cites acme\.led, which the export no longer carries/)
})

test("the drift check fails a reworded bullet, giving the new fingerprint", () => {
  const cite = `acme.led@${fingerprint("Led the team.")}`
  const raw = exported()
  roles(raw)[0].bullets[1].text = "Led the whole team."
  const problems = checkCitations(loadExperience(raw), [{ copy: "entry 1 (a)", cites: [cite] }])
  assert.equal(problems.length, 1)
  assert.ok(problems[0]!.startsWith(`entry 1 (a) cites ${cite}, and that wording has changed`))
  assert.ok(problems[0]!.includes(`now acme.led@${fingerprint("Led the whole team.")}`))
})

test("the drift check fails an entry citation when a title or date changes", () => {
  const cite = `acme@${fingerprint("Acme\nEngineer 2020-01 present")}`
  const raw = exported()
  roles(raw)[0].positions[0].title = "Senior Engineer"
  assert.equal(checkCitations(loadExperience(raw), [{ copy: "x", cites: [cite] }]).length, 1)
})

test("the drift check holds a citable bullet to its carried fingerprint", () => {
  const cite = `acme.wrote@${WROTE}`
  assert.equal(WROTE, fingerprint("Wrote the engine."))
  assert.deepEqual(checkCitations(loadExperience(exported()), [{ copy: "x", cites: [cite] }]), [])
  const reworded = exported()
  reworded.citable[0].fingerprint = "0123abcd"
  const problems = checkCitations(loadExperience(reworded), [{ copy: "x", cites: [cite] }])
  assert.deepEqual(problems.length, 1)
  assert.ok(problems[0]!.includes("now acme.wrote@0123abcd"))
  const dropped = exported()
  dropped.citable = []
  assert.match(
    checkCitations(loadExperience(dropped), [{ copy: "x", cites: [cite] }]).join("\n"),
    /cites acme\.wrote, which the export no longer carries/,
  )
})

test("the renderer parses code spans and links, and nothing else", () => {
  assert.deepEqual(
    parseInline("Built the `widget` service; see [the notes](https://example.com/n)."),
    [
      { kind: "text", text: "Built the " },
      { kind: "code", text: "widget" },
      { kind: "text", text: " service; see " },
      { kind: "link", text: "the notes", href: "https://example.com/n" },
      { kind: "text", text: "." },
    ],
  )
  for (const literal of [
    "*not emphasis*",
    "<b>not HTML</b>",
    "[no link](ftp://x)",
    "[a] (b)",
    "``",
  ]) {
    assert.deepEqual(parseInline(literal), [{ kind: "text", text: literal }], literal)
  }
})

test("the page sets the export's punctuation as it prints it, and never in code", () => {
  assert.deepEqual(
    displayInline(`The team's "core" -- see [Matt's notes](https://example.com/it's).`),
    [
      { kind: "text", text: "The team’s “core” – see " },
      { kind: "link", text: "Matt’s notes", href: "https://example.com/it's" },
      { kind: "text", text: "." },
    ],
  )
  // A code span counts as a word, so what follows it is set in its context; its own text,
  // like an address, is printed as written.
  assert.deepEqual(displayInline("The `id`'s `'raw'` form"), [
    { kind: "text", text: "The " },
    { kind: "code", text: "id" },
    { kind: "text", text: "’s " },
    { kind: "code", text: "'raw'" },
    { kind: "text", text: " form" },
  ])
})

test("the roles are set as a page prints them, and the export is left as written", () => {
  const raw = exported()
  raw.sections[0].title = "Matt's experience"
  roles(raw)[0].organization = "Acme's lab"
  roles(raw)[0].positions[0].title = 'Engineer -- "core"'
  roles(raw)[0].bullets[1].text = "Led the team's work."
  const experience = loadExperience(raw)
  const before = JSON.stringify(experience)
  const shown = displayRoles(rolesOf(experience))
  assert.equal(shown.title, "Matt’s experience")
  assert.equal(shown.entries[0]!.organization, "Acme’s lab")
  assert.equal(shown.entries[0]!.positions[0]!.title, "Engineer – “core”")
  // Bullets are set as they print (displayInline), so a quote in code is never touched.
  assert.equal(shown.entries[0]!.bullets[1]!.text, "Led the team's work.")
  assert.equal(JSON.stringify(experience), before)
  assert.equal(
    entryText(rolesOf(experience).entries[0]!),
    'Acme\'s lab\nEngineer -- "core" 2020-01 present',
  )
})

test("dates read as the résumé shows them", () => {
  assert.equal(formatRange("2024-05", "present"), "May 2024 – Present")
  assert.equal(formatRange("2002-08", "2006-08"), "Aug 2002 – Aug 2006")
})
