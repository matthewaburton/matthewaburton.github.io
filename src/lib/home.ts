// The home page's copy, apart from the entries and the roles it summarizes.
//
// The opening is src/content/home.md: its title and lede in front matter, with the résumé
// export bullets it rests on (the drift check reads them), and its paragraphs in the body.
// Its `selected` names the entries the home page leads with, in order (Selected work).
//
// Current work is src/content/now.md: the month it was brought up to date, then what is
// active, on hold and released, one line each, and any prose in its body. /now/ shows it
// all; the home page shows what is active. Until it is written, both leave it out.

import { z } from "astro/zod"
import type { Entry } from "./entries.ts"
import { citation, month } from "./experience.ts"

// Strict objects refuse unknown keys, so a misspelt field fails instead of vanishing.
export const openingSchema = z.strictObject({
  title: z.string().min(1),
  lede: z.string().min(1),
  cites: z.array(citation).min(1),
  selected: z.array(z.number().int().positive()).default([]),
})

/** One line per selected number that isn't an entry, is withdrawn, or is selected twice. */
export function checkSelected(selected: number[], entries: Entry[]): string[] {
  const byNumber = new Map(entries.map(e => [e.number, e]))
  return selected.flatMap((number, i) => {
    const entry = byNumber.get(number)
    const where = `src/content/home.md selects entry ${number}`
    if (selected.indexOf(number) !== i) return [`${where} twice`]
    if (!entry) return [`${where}, which doesn't exist`]
    if (entry.withdrawn) return [`${where}, which is withdrawn`]
    return []
  })
}

export const STATES = ["active", "on hold", "released"] as const
export type State = (typeof STATES)[number]

export const nowSchema = z.strictObject({
  updated: month,
  items: z.array(z.strictObject({ state: z.enum(STATES), text: z.string().min(1) })).min(1),
})
