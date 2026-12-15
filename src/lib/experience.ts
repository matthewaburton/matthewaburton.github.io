// The résumé export: the `site` profile's profile.json from the résumé repository, which
// make experience:import copies to src/data/experience.json. The committed copy is public,
// so it may hold only what the site renders: `readExperience` accepts exactly that and
// refuses everything else, and the build runs it again on the committed copy.
//
// Copy that rests on the export cites the bullets it uses as id@fingerprint, and
// `checkCitations` (the drift check) fails when a cited bullet is gone or reworded. A bullet
// the copy cites but the page doesn't show travels as its id and fingerprint alone.

import { createHash } from "node:crypto"
import { z } from "astro/zod"
import { smartPunctuation } from "./typography.ts"

/** The export format this site knows. A new one is taught here before it is imported. */
export const SCHEMA_VERSION = 2

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "an id is lowercase-kebab-case")
export const month = z.string().regex(/^\d{4}-(?:0[1-9]|1[0-2])$/, "a month is YYYY-MM")
const until = z.union([month, z.literal("present")])
const words = z.string().min(1)
const bulletId = z.string().regex(/^[a-z0-9-]+\.[a-z0-9-]+$/, "a bullet id is entry.bullet")

const bullet = z.strictObject({ id: bulletId, text: words })

/**
 * A citation of the export, in copy that rests on it: a bullet's id, or an entry's for its
 * titles and dates, then the fingerprint of the wording the copy was written against.
 */
export const citation = z
  .string()
  .regex(
    /^[a-z0-9-]+(?:\.[a-z0-9-]+)?@[0-9a-f]{8}$/,
    "a citation is id@fingerprint: org.bullet@0123abcd for a bullet, org@0123abcd for an entry's titles and dates",
  )

const position = z.strictObject({ title: words, from: month, to: until })

const role = z.strictObject({
  id: slug,
  kind: z.literal("role"),
  organization: words,
  from: month,
  to: until,
  positions: z.array(position).min(1),
  display: z.enum(["full", "oneline", "brief"]),
  bullets: z.array(bullet),
})

const roles = z.strictObject({
  type: z.literal("entries"),
  title: words,
  entries: z.array(role).min(1),
})

// Contact is LinkedIn and GitHub only (content rule 8).
const headerLink = z.strictObject({
  id: slug,
  title: words,
  url: z
    .string()
    .regex(
      /^https:\/\/(?:www\.linkedin\.com|github\.com)\/[^\s]+$/,
      "a header link goes to LinkedIn or GitHub, nowhere else",
    ),
  icon: z.string(),
})

// A bullet the copy cites but the page doesn't show: its id and fingerprint, never its text.
const citable = z.strictObject({
  id: bulletId,
  fingerprint: z.string().regex(/^[0-9a-f]{8}$/, "a fingerprint is 8 hex digits"),
})

export const experienceSchema = z.strictObject({
  schemaVersion: z.literal(SCHEMA_VERSION),
  profile: z.literal("site"),
  draft: z.literal(false),
  source: z.strictObject({
    repository: z.literal("mattb-cv"),
    commit: z.string().regex(/^[0-9a-f]{40}$/, "a commit is 40 hex digits"),
    dirty: z.literal(false),
  }),
  person: z.strictObject({ name: words }),
  headerLinks: z.array(headerLink),
  sections: z.array(roles),
  citable: z.array(citable),
})

export type Experience = z.infer<typeof experienceSchema>
export type Role = z.infer<typeof role>
type Roles = z.infer<typeof roles>

/** The export's single section of roles. */
export const rolesOf = (experience: Experience): Roles => experience.sections[0]!

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/** Every string in a JSON value, with its path. */
function strings(value: unknown, path = ""): [string, string][] {
  if (typeof value === "string") return [[path, value]]
  if (Array.isArray(value)) return value.flatMap((v, i) => strings(v, `${path}[${i}]`))
  if (isRecord(value))
    return Object.entries(value).flatMap(([k, v]) => strings(v, path ? `${path}.${k}` : k))
  return []
}

// The export never carries contact details (content rule 8). The résumé repository checks
// this too; the site checks again rather than trust it.
const CONTACT = [
  { what: "an email address", pattern: /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/ },
  { what: "a mailto:, tel: or sms: link", pattern: /\b(?:mailto|tel|sms):/i },
  { what: "a phone number", pattern: /(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/ },
]

/**
 * Read an export: the export if it may be committed and rendered, and one line per reason
 * if it may not. The early checks give a plain reason for the refusals that matter most;
 * the schema refuses anything else the site doesn't render.
 */
export function readExperience(raw: unknown): { experience?: Experience; problems: string[] } {
  if (!isRecord(raw)) return { problems: ["it isn't a profile export (not a JSON object)"] }
  if (raw.draft !== false) {
    return {
      problems: [
        `it is a draft (draft: ${JSON.stringify(raw.draft)}); drafts never ship. Run make export PROFILE=site in the résumé repository`,
      ],
    }
  }
  if (raw.schemaVersion !== SCHEMA_VERSION) {
    return {
      problems: [
        `its schemaVersion is ${JSON.stringify(raw.schemaVersion)}, and the site knows only ${SCHEMA_VERSION}; teach src/lib/experience.ts the new format first`,
      ],
    }
  }

  const problems: string[] = []
  const sections = Array.isArray(raw.sections) ? raw.sections : []
  sections.forEach((section, i) => {
    const s = isRecord(section) ? section : {}
    const name = typeof s.title === "string" ? `${s.type} "${s.title}"` : String(s.type)
    if (s.type !== "entries") {
      problems.push(
        `section ${i + 1} (${name}) isn't rendered by the site; drop it from the site profile in the résumé repository`,
      )
    } else if (s.type === "entries" && Array.isArray(s.entries)) {
      const others = s.entries.filter(e => !isRecord(e) || e.kind !== "role")
      if (others.length > 0) {
        const ids = others.map(e => (isRecord(e) ? `${e.id} (${e.kind})` : "?")).join(", ")
        problems.push(
          `section ${i + 1} (${name}) holds entries the site doesn't render: ${ids}. The site renders roles only; drop the rest from the site profile in the résumé repository`,
        )
      }
    }
  })
  if (problems.length > 0) return { problems }
  const count = (type: string) => sections.filter(s => isRecord(s) && s.type === type).length
  if (count("entries") !== 1) {
    return {
      problems: [`it has ${count("entries")} sections of roles; the site renders exactly one`],
    }
  }

  const parsed = experienceSchema.safeParse(raw)
  if (!parsed.success) {
    return {
      problems: parsed.error.issues.map(issue => {
        const path = issue.path.map(p => (typeof p === "number" ? `[${p}]` : `.${String(p)}`))
        return `${path.join("").replace(/^\./, "") || "(top level)"}: ${issue.message}`
      }),
    }
  }

  for (const [path, text] of strings(raw)) {
    for (const { what, pattern } of CONTACT) {
      if (pattern.test(text)) problems.push(`${path}: holds ${what}; the export carries none`)
    }
  }
  const shown = rolesOf(parsed.data).entries.flatMap(r => r.bullets)
  for (const b of shown) {
    if (parseInline(b.text).some(part => part.kind === "text" && part.text.includes("`")))
      problems.push(`${b.id}: has a backtick outside a \`code\` span; the renderer can't parse it`)
  }
  const shownIds = new Set(shown.map(b => b.id))
  const listed = new Set<string>()
  for (const { id } of parsed.data.citable) {
    if (shownIds.has(id)) problems.push(`citable ${id}: is shown too; a bullet is one or the other`)
    if (listed.has(id)) problems.push(`citable ${id}: is listed twice`)
    listed.add(id)
  }
  return problems.length > 0 ? { problems } : { experience: parsed.data, problems }
}

/** Read an export the build depends on, or throw with every reason it can't be used. */
export function loadExperience(raw: unknown, source = "src/data/experience.json"): Experience {
  const { experience, problems } = readExperience(raw)
  if (!experience) {
    throw new Error(
      `${source} can't be used:\n${problems.map(p => `  ${p}`).join("\n")}\n` +
        "Run make experience:import to copy a passing export.",
    )
  }
  return experience
}

// ---- Fingerprints and the drift check -------------------------------------------------

/**
 * The first 8 hex digits of the SHA-256 of the text's UTF-8 bytes. The résumé repository
 * uses the same scheme, so a fingerprint means the same thing in both.
 */
export const fingerprint = (text: string): string =>
  createHash("sha256").update(text, "utf8").digest("hex").slice(0, 8)

/** What an entry's own citation covers: its organization, then "title from to" per position. */
export const entryText = (r: Role): string =>
  [r.organization, ...r.positions.map(p => `${p.title} ${p.from} ${p.to}`)].join("\n")

/** A piece of copy and the citations it records, as "id@fingerprint". */
export interface Citing {
  /** Names the copy in a message, such as "entry 3 (typograms)". */
  copy: string
  cites: string[]
}

/**
 * The drift check: one line per citation that no longer matches the export, naming the
 * copy, the bullet (or entry) and its new fingerprint.
 */
export function checkCitations(experience: Experience, citing: Citing[]): string[] {
  // Every fingerprint the export vouches for: computed from what the page shows, or carried
  // alone for a bullet it doesn't show.
  const fingerprints = new Map<string, string>()
  for (const r of rolesOf(experience).entries) {
    fingerprints.set(r.id, fingerprint(entryText(r)))
    for (const b of r.bullets) fingerprints.set(b.id, fingerprint(b.text))
  }
  for (const c of experience.citable) fingerprints.set(c.id, c.fingerprint)
  return citing.flatMap(({ copy, cites }) =>
    cites.flatMap(cite => {
      const [id = "", recorded] = cite.split("@")
      const now = fingerprints.get(id)
      if (now === undefined) {
        return [
          `${copy} cites ${id}, which the export no longer carries (dropped or renamed); rewrite the copy against the export and cite what it rests on now`,
        ]
      }
      if (now === recorded) return []
      return [
        `${copy} cites ${cite}, and that wording has changed (now ${id}@${now}); re-read the copy against the new wording before recording the new fingerprint`,
      ]
    }),
  )
}

// ---- Rendering ------------------------------------------------------------------------

/** A run of a text: plain, a `code` span, or a [text](url) link. */
export type Inline =
  | { kind: "text"; text: string }
  | { kind: "code"; text: string }
  | { kind: "link"; text: string; href: string }

// The export's only two inline forms. Everything else is literal text.
const INLINE = /`([^`]+)`|\[([^[\]]+)\]\((https?:\/\/[^\s()]+)\)/g

/** Split a text into its runs, parsing the export's two inline forms and nothing else. */
export function parseInline(text: string): Inline[] {
  const parts: Inline[] = []
  let last = 0
  for (const match of text.matchAll(INLINE)) {
    if (match.index > last) parts.push({ kind: "text", text: text.slice(last, match.index) })
    if (match[1] !== undefined) parts.push({ kind: "code", text: match[1] })
    else parts.push({ kind: "link", text: match[2]!, href: match[3]! })
    last = match.index + match[0].length
  }
  if (last < text.length) parts.push({ kind: "text", text: text.slice(last) })
  return parts
}

/**
 * A text from the export as a page prints it: its runs, with the punctuation of the text and
 * of each link's text set as typographic marks (src/lib/typography.ts). Each run is set in
 * the context of the one before it, and a code span counts as a word, so `id`'s prints as
 * id’s. Code and addresses print as they are. The export itself is never changed: its
 * fingerprints and checks read the text as written.
 */
export function displayInline(text: string): Inline[] {
  let before = ""
  return parseInline(text).map(part => {
    if (part.kind === "code") {
      before = "a"
      return part
    }
    const set = { ...part, text: smartPunctuation(part.text, before) }
    before = [...set.text].at(-1) ?? before
    return set
  })
}

/**
 * The roles as a page prints them: the section's title, each organization and each position
 * with their punctuation set. Bullets are left as written, for displayInline to set as it
 * prints them, so a quote in a code span stays as it is.
 */
export const displayRoles = (roles: Roles): Roles => ({
  ...roles,
  title: smartPunctuation(roles.title),
  entries: roles.entries.map(role => ({
    ...role,
    organization: smartPunctuation(role.organization),
    positions: role.positions.map(p => ({ ...p, title: smartPunctuation(p.title) })),
  })),
})

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

/** "2024-05" as "May 2024", and "present" as "Present", as the résumé shows them. */
export function formatMonth(value: string): string {
  if (value === "present") return "Present"
  const [year, m] = value.split("-")
  return `${MONTHS[Number(m) - 1]} ${year}`
}

/** "May 2024 – Present", with an en dash, as the résumé shows a range. */
export const formatRange = (from: string, to: string): string =>
  `${formatMonth(from)} – ${formatMonth(to)}`
