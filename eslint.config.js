// ESLint reports correctness problems in the TypeScript, the scripts and the Astro
// components. Prettier owns formatting, so eslint-config-prettier turns off style rules.

import js from "@eslint/js"
import prettier from "eslint-config-prettier"
import astro from "eslint-plugin-astro"
import { defineConfig } from "eslint/config"
import globals from "globals"
import tseslint from "typescript-eslint"

export default defineConfig(
  // Build output, vendored code, and what no clone holds: the private folder and the
  // worktrees under .claude/, each of which lints itself.
  {
    ignores: [
      "dist/",
      "build/",
      ".astro/",
      ".agents/",
      ".claude/",
      ".private/",
      "public/goatcounter/",
    ],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  astro.configs.recommended,
  {
    // The scripts, tests and configuration run in Node.
    languageOptions: { globals: globals.node },
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", ignoreRestSiblings: true },
      ],
    },
  },
  {
    // Components' scripts run in the browser.
    files: ["**/*.astro", "**/*.astro/*.ts", "**/*.astro/*.js"],
    languageOptions: { globals: globals.browser },
  },
  prettier,
)
