// The theme Astro's highlighter (Shiki) colors code blocks with. Its colors are the code
// tokens themselves, so code follows the light and dark themes and nothing outside
// tokens.ts sets a color (docs/design.md, Color). Comments, types, strings and numbers take
// their tokens; everything else, keywords included, is set in code-text.

export const codeTheme = {
  name: "site-code",
  // Shiki wants a kind; the colors follow whichever theme the reader has.
  type: "light" as const,
  colors: {
    "editor.background": "var(--color-code-bg)",
    "editor.foreground": "var(--color-code-text)",
  },
  settings: [
    { settings: { foreground: "var(--color-code-text)", background: "var(--color-code-bg)" } },
    {
      scope: ["comment", "punctuation.definition.comment"],
      settings: { foreground: "var(--color-code-comment)" },
    },
    {
      scope: [
        "entity.name.type",
        "support.type",
        "entity.other.inherited-class",
        "entity.name.section",
      ],
      settings: { foreground: "var(--color-code-type)" },
    },
    {
      scope: ["string", "punctuation.definition.string"],
      settings: { foreground: "var(--color-code-string)" },
    },
    { scope: ["constant.numeric"], settings: { foreground: "var(--color-code-number)" } },
  ],
}
