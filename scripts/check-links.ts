// make links:check: the built site's links and references, checked without the network.
//
//   node scripts/check-links.ts [site]   the built site to check; dist/ by default
//
// - Every internal link, stylesheet, script, image and CSS url() exists, and so does any
//   #fragment it names. Internal links to pages end in a slash, like every address.
// - A forward is a page like any other, and its destination (its meta refresh) is checked
//   like a link, so a forward to nothing fails.
// - Nothing loads from another site: no font, stylesheet, script or image. A plain <a> link
//   to another site is fine; it is never fetched here.
// - The one outside address a page contacts is the visit counter's (src/lib/counter.ts). A
//   page names it in a data-goatcounter attribute, which the site's own copy of count.js
//   reports to, and names exactly it; any other address there fails, and so does loading
//   anything from the counter's site.
// - Another of the account's Pages sites shares this domain at its own path (RESERVED): a
//   link there is fine and isn't checked, loading from it counts as loading from another
//   site, and nothing may be built there.
// - No mailto: or tel: links (content rule 8), and no javascript: links.

import { existsSync, readFileSync, statSync } from "node:fs"
import { join, relative, resolve, sep } from "node:path"
import { decodeEntities, walk } from "./lib/html.ts"
import { COUNTER } from "../src/lib/counter.ts"

const ROOT = join(import.meta.dirname, "..")
const DIST = process.argv[2] ? resolve(process.argv[2]) : join(ROOT, "dist")
const SITE = "https://mattburton.dev"

/**
 * Paths on this domain that another of the account's GitHub Pages sites serves, and whose
 * site it is. A project site takes the account's custom domain at /<repository>/, and
 * GitHub doesn't say which site wins a path both claim.
 */
const RESERVED: [path: string, owner: string][] = [
  ["/critical-rhino/", "Critical Rhino's own site"],
]
const ownerOf = (pathname: string) => RESERVED.find(([path]) => pathname.startsWith(path))?.[1]

if (!existsSync(DIST)) {
  console.error(`links:check: ${relative(ROOT, DIST)}/ not found; run make build first`)
  process.exit(1)
}

const files = walk(DIST)
const pages = files.filter(file => file.endsWith(".html"))

/** The address a built file is served at: dist/notes/a/index.html is /notes/a/. */
function addressOf(file: string): string {
  const path = "/" + relative(DIST, file).split(sep).join("/")
  return path.endsWith("/index.html") ? path.slice(0, -"index.html".length) : path
}

/** The built file an address is served from, or null. */
function fileFor(pathname: string): string | null {
  const candidate = join(DIST, decodeURIComponent(pathname))
  if (pathname.endsWith("/"))
    return existsSync(join(candidate, "index.html")) ? join(candidate, "index.html") : null
  return existsSync(candidate) && statSync(candidate).isFile() ? candidate : null
}

const idsCache = new Map<string, Set<string>>()
function idsIn(file: string): Set<string> {
  let ids = idsCache.get(file)
  if (!ids) {
    const html = readFileSync(file, "utf8")
    ids = new Set(
      [...html.matchAll(/\s(?:id|name)\s*=\s*"([^"]*)"/g)].map(m => decodeEntities(m[1]!)),
    )
    idsCache.set(file, ids)
  }
  return ids
}

interface Reference {
  /** Where it was found: the built file and what holds it. */
  where: string
  url: string
  /** Whether merely viewing the page fetches it (true for everything but <a> links). */
  loads: boolean
  base: string
}

const references: Reference[] = []
const problems: string[] = []
/** The pages that count visits at the counter. */
let counted = 0

for (const file of files) {
  const owner = ownerOf(addressOf(file))
  if (owner) {
    problems.push(
      `${relative(ROOT, file)}: ${addressOf(file)} belongs to ${owner}; build nothing there`,
    )
  }
}

for (const page of pages) {
  const html = readFileSync(page, "utf8")
  const base = addressOf(page)
  const where = relative(ROOT, page)
  for (const tag of html.matchAll(/<([a-z][\w-]*)\b([^>]*)>/gi)) {
    const name = tag[1]!.toLowerCase()
    for (const attr of tag[2]!.matchAll(
      /\s(href|src|srcset|poster|action|xlink:href)\s*=\s*"([^"]*)"/gi,
    )) {
      const value = decodeEntities(attr[2]!.trim())
      const urls =
        attr[1]!.toLowerCase() === "srcset"
          ? value.split(",").map(part => part.trim().split(/\s+/)[0]!)
          : [value]
      for (const url of urls)
        references.push({ where: `${where} <${name} ${attr[1]}>`, url, loads: name !== "a", base })
    }
    for (const attr of tag[2]!.matchAll(/\sdata-goatcounter\s*=\s*"([^"]*)"/gi)) {
      const url = decodeEntities(attr[1]!.trim())
      if (url === COUNTER) counted++
      else {
        problems.push(
          `${where} <${name} data-goatcounter>: counts visits at ${url}; the counter is ${COUNTER} (src/lib/counter.ts)`,
        )
      }
    }
    if (name === "meta" && /\shttp-equiv\s*=\s*"refresh"/i.test(tag[2]!)) {
      const content = /\scontent\s*=\s*"([^"]*)"/i.exec(tag[2]!)?.[1] ?? ""
      const url = /^\s*\d+\s*;\s*url\s*=\s*(.+)$/i.exec(decodeEntities(content))?.[1]
      if (url === undefined) {
        references.push({ where: `${where} <meta refresh>`, url: "", loads: false, base })
        problems.push(`${where}: a meta refresh without a destination; a forward names one`)
      } else {
        references.push({ where: `${where} <meta refresh>`, url: url.trim(), loads: false, base })
      }
    }
    for (const style of tag[2]!.matchAll(/\sstyle\s*=\s*"([^"]*)"/gi)) {
      for (const url of cssUrls(decodeEntities(style[1]!))) {
        references.push({ where: `${where} <${name} style>`, url, loads: true, base })
      }
    }
  }
  for (const style of html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
    for (const url of cssUrls(style[1]!))
      references.push({ where: `${where} <style>`, url, loads: true, base })
  }
}
for (const sheet of files.filter(file => file.endsWith(".css"))) {
  for (const url of cssUrls(readFileSync(sheet, "utf8"))) {
    references.push({ where: relative(ROOT, sheet), url, loads: true, base: addressOf(sheet) })
  }
}

function cssUrls(css: string): string[] {
  return [
    ...[...css.matchAll(/url\(\s*(["']?)([^"')]+)\1\s*\)/g)].map(m => m[2]!),
    ...[...css.matchAll(/@import\s+(["'])([^"']+)\1/g)].map(m => m[2]!),
  ]
}

for (const ref of references) {
  const { url, where } = ref
  if (url === "" || url.startsWith("data:")) continue
  if (/^(mailto|tel):/i.test(url)) {
    problems.push(`${where}: ${url.split(":")[0]} link; contact is LinkedIn and GitHub only`)
    continue
  }
  if (/^javascript:/i.test(url)) {
    problems.push(`${where}: javascript: link; use a button`)
    continue
  }
  const resolved = new URL(url, SITE + ref.base)
  if (resolved.origin !== SITE) {
    if (ref.loads) problems.push(`${where}: loads ${url} from another site; serve it from this one`)
    continue
  }
  const owner = ownerOf(resolved.pathname)
  if (owner) {
    if (ref.loads) problems.push(`${where}: loads ${url} from ${owner}; serve it from this one`)
    continue
  }
  const target = fileFor(resolved.pathname)
  if (!target) {
    const hint =
      !resolved.pathname.endsWith("/") && fileFor(resolved.pathname + "/")
        ? "; addresses end in a slash"
        : ""
    problems.push(`${where}: ${url} doesn't exist in the built site${hint}`)
    continue
  }
  const fragment = decodeURIComponent(resolved.hash.slice(1))
  if (fragment && target.endsWith(".html") && !idsIn(target).has(fragment)) {
    problems.push(
      `${where}: ${url} names #${fragment}, which ${relative(ROOT, target)} doesn't have`,
    )
  }
}

if (problems.length > 0) {
  console.error(problems.map(problem => `  ${problem}`).join("\n"))
  console.error(`links:check: ${problems.length} problem(s)`)
  process.exit(1)
}
const counter = counted > 0 ? `; ${counted} page(s) count visits, all at ${COUNTER}` : ""
console.log(
  `links:check: ${references.length} references in ${pages.length} page(s) resolve, and nothing loads from another site${counter}`,
)
