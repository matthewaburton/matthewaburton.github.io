// Typographic punctuation for text that doesn't pass through Markdown: front matter, current
// work and the résumé export as pages print them (docs/design.md, Type). It sets them as
// Astro's Markdown processor (satteri, with its smart punctuation) sets the body: a run of
// hyphens becomes en and em dashes, three dots an ellipsis, and each straight quote a curly
// one, opening or closing by what stands on either side of it and paired with its partner.
// tests/typography.test.ts holds the processor's own output for the cases, and the fixture
// site sets the same sentence both ways. The source keeps its plain ' and "; pages apply this
// as they read or print the text (src/lib/collection.ts, src/lib/experience.ts), never to
// what is stored.

const WHITESPACE = /\s/u
const PUNCTUATION = /[\p{P}\p{S}]/u

// The start and the end of the text count as whitespace, as they do in CommonMark.
const isSpace = (c: string | undefined) => c === undefined || WHITESPACE.test(c)
const isPunctuation = (c: string | undefined) => c !== undefined && PUNCTUATION.test(c)

/** A run of two or more hyphens: em dashes where the run divides by three, else en dashes. */
function dashes(run: number): string {
  if (run % 3 === 0) return "—".repeat(run / 3)
  if (run % 2 === 0) return "–".repeat(run / 2)
  if (run % 3 === 2) return "—".repeat((run - 2) / 3) + "–"
  return "—".repeat((run - 4) / 3) + "––"
}

type Quote = "'" | '"'

// What a quote becomes: paired, the opening or the closing mark; alone, an apostrophe for a
// single quote and an opening mark for a double one, unless it could only close.
const CURLY = {
  "'": { open: "‘", close: "’", alone: "’" },
  '"': { open: "“", close: "”", alone: "“" },
} as const

const DIGIT = /\p{Nd}/u

// Whether a quote can open or close a pair, as the Markdown processor decides it.
//
// A double quote follows CommonMark's rules for *: it opens where it is left-flanking and
// closes where it is right-flanking, so one inside a word can do both. It never opens right
// after a digit, which makes 11" an inch mark.
//
// A single quote is stricter, so that one inside a word, as in "it's", does neither and stays
// an apostrophe. It opens only before something other than whitespace, and only at the start
// or after whitespace or punctuation, though never right after ] or ). It closes only after
// something other than whitespace, and only before the end, whitespace or punctuation.
function roles(quote: Quote, before: string | undefined, after: string | undefined) {
  if (quote === '"') {
    return {
      open:
        !isSpace(after) &&
        !(before !== undefined && DIGIT.test(before)) &&
        (!isPunctuation(after) || isSpace(before) || isPunctuation(before)),
      close: !isSpace(before) && (!isPunctuation(before) || isSpace(after) || isPunctuation(after)),
    }
  }
  return {
    open:
      !isSpace(after) &&
      (isSpace(before) || (isPunctuation(before) && before !== "]" && before !== ")")),
    close: !isSpace(before) && (isSpace(after) || isPunctuation(after)),
  }
}

/**
 * The text with its dashes, ellipses and quotes set as typographic marks. For a piece of a
 * longer line, `before` gives what precedes it, as it is printed, so its first quote is set
 * in context: `smartPunctuation("'s team", "x")` is "’s team".
 */
export function smartPunctuation(text: string, before = ""): string {
  const context = [...before].slice(-1)
  const set = text.replace(/-{2,}/g, run => dashes(run.length)).replaceAll("...", "…")
  const chars = [...context, ...set]
  // Opening quotes still waiting for a partner keep their straight mark until they find one.
  let openers: number[] = []
  for (const [i, c] of chars.entries()) {
    if (i < context.length || (c !== "'" && c !== '"')) continue
    const can = roles(c, chars[i - 1], chars[i + 1])
    const waiting = openers.filter(o => chars[o] === c)
    if (can.close && waiting.length > 0) {
      // A closing quote takes the nearest opening quote of its kind. Quotes of one kind don't
      // nest, so the earlier ones of that kind still waiting are left without a partner.
      for (const o of waiting) chars[o] = CURLY[c].alone
      chars[waiting.at(-1)!] = CURLY[c].open
      chars[i] = CURLY[c].close
      openers = openers.filter(o => !waiting.includes(o))
      continue
    }
    if (can.open) openers.push(i)
    else chars[i] = can.close ? CURLY[c].close : CURLY[c].alone
  }
  for (const o of openers) chars[o] = CURLY[chars[o] as Quote].alone
  return chars.slice(context.length).join("")
}
