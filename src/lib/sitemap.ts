// The sitemap that search engines read (robots.txt names it): every page the build wrote,
// at its full address, except a short address's forward, which asks not to be indexed. It
// is written once the build is done, from the pages themselves.

import type { AstroIntegration } from "astro"
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

const NOINDEX = /<meta name="robots" content="noindex">/

export function sitemap(): AstroIntegration {
  let site = ""
  return {
    name: "sitemap",
    hooks: {
      "astro:config:done": ({ config }) => {
        if (!config.site)
          throw new Error("the sitemap needs the site's address (site in astro.config)")
        site = config.site.replace(/\/$/, "")
      },
      "astro:build:done": ({ dir, pages }) => {
        const out = fileURLToPath(dir)
        const urls = pages
          .map(page => join(out, page.pathname, "index.html"))
          .filter(file => existsSync(file) && !NOINDEX.test(readFileSync(file, "utf8")))
          .map(
            file =>
              `${site}/${file
                .slice(out.length)
                .replace(/^\//, "")
                .replace(/index\.html$/, "")}`,
          )
          .sort()
        const xml = [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
          ...urls.map(url => `  <url><loc>${url}</loc></url>`),
          "</urlset>",
          "",
        ].join("\n")
        writeFileSync(join(out, "sitemap.xml"), xml)
      },
    },
  }
}
