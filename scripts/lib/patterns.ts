// How the checks find words in text: the deny list's terms (scripts/lib/deny-list.ts) and the
// banned phrases (scripts/check-banned.ts). Both match whole words, ignoring case, and treat a
// quote in any form as the same mark: the site prints its apostrophes and quotation marks
// curly (src/lib/typography.ts), so a term written with a straight one must still find them,
// and one written with a curly one must find what is still straight in a source file.

// Not a letter, digit or underscore on either side: a word, not part of one.
const BEFORE = "(?<![\\p{L}\\p{N}_])"
const AFTER = "(?![\\p{L}\\p{N}_])"

/** A word as a pattern: special characters escaped, and each quote matching any of its forms. */
export function wordPattern(word: string): string {
  return word
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    .replace(/['‘’]/g, "['‘’]")
    .replace(/["“”]/g, '["“”]')
}

const wholeWords = (words: string[], between: string) =>
  new RegExp(`${BEFORE}${words.map(wordPattern).join(between)}${AFTER}`, "giu")

/** A deny-list term as a pattern: a space in the term matches any whitespace, across lines. */
export const termPattern = (term: string): RegExp => wholeWords(term.split(/\s+/), "\\s+")

/** A banned phrase as a pattern: a space or hyphen in it matches any run of either. */
export const phrasePattern = (phrase: string): RegExp =>
  wholeWords(phrase.split(/[\s-]+/), "[\\s-]+")
