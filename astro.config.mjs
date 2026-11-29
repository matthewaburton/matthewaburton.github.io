// @ts-check
import { defineConfig } from "astro/config"
import { codeTheme } from "./src/styles/code-theme.ts"
import { typogramLanguage } from "./src/lib/typograms.ts"
import { indentedLines } from "./src/lib/code-wrap.ts"
import { sitemap } from "./src/lib/sitemap.ts"

// SITE_FIXTURES=1 builds the site from the test fixtures (src/content.config.ts) into a
// directory of its own, with its own cache, so it never mixes with the real site in dist/.
const fixtures = process.env.SITE_FIXTURES === "1"

export default defineConfig({
  site: "https://mattburton.dev",
  output: "static",
  // Every page is a directory, so each address ends in a slash: /notes/, /experience/.
  trailingSlash: "always",
  // Astro's compression deletes whitespace that holds a newline next to a tag, so a source
  // line ending in a word and the next starting with a link would lose the space between
  // them. Browsers collapse the whitespace correctly on their own.
  compressHTML: false,
  // Code is colored with the code tokens, through a theme of their own, and wraps rather
  // than scrolls (src/lib/code-wrap.ts).
  markdown: {
    shikiConfig: { theme: codeTheme, langs: [typogramLanguage], transformers: [indentedLines] },
  },
  // The sitemap that robots.txt names (src/lib/sitemap.ts).
  integrations: [sitemap()],
  ...(fixtures && { outDir: "./build/fixtures/dist", cacheDir: "./build/fixtures/cache" }),
})
