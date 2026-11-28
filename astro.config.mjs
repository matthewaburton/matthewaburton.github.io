// @ts-check
import { defineConfig } from "astro/config"

export default defineConfig({
  site: "https://mattburton.dev",
  output: "static",
  // Every page is a directory, so each address ends in a slash: /notes/, /experience/.
  trailingSlash: "always",
  // Astro's compression deletes whitespace that holds a newline next to a tag, so a source
  // line ending in a word and the next starting with a link would lose the space between
  // them. Browsers collapse the whitespace correctly on their own.
  compressHTML: false,
})
