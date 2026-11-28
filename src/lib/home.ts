// The home page's copy, apart from the entries and the roles it summarizes.
//
// The opening is src/content/home.md: its title and lede in front matter, with the résumé
// export bullets it rests on (the drift check reads them), and its paragraphs in the body.
//
// Current work is src/content/now.md: the month it was brought up to date, then what is
// active, on hold and released, one line each. Until it is written, the home page leaves
// the section out.

import { z } from "astro/zod"
import { citation, month } from "./experience.ts"

// Strict objects refuse unknown keys, so a misspelt field fails instead of vanishing.
export const openingSchema = z.strictObject({
  title: z.string().min(1),
  lede: z.string().min(1),
  cites: z.array(citation).min(1),
})

export const STATES = ["active", "on hold", "released"] as const
export type State = (typeof STATES)[number]

export const nowSchema = z.strictObject({
  updated: month,
  items: z.array(z.strictObject({ state: z.enum(STATES), text: z.string().min(1) })).min(1),
})
