// The fixture site: the entries in tests/fixtures/entries/ and the current work in
// tests/fixtures/now.md, built as the real site is built (SITE_FIXTURES=1; see
// src/content.config.ts), then read back. Between them the fixtures hold every kind of
// entry, cross-references in each place they appear, a withdrawn entry, the index, the
// short addresses and every section of the home page. make fixtures:preview serves the
// same site.

import assert from "node:assert/strict"
import { execFileSync, spawnSync } from "node:child_process"
import { createHash } from "node:crypto"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, relative, sep } from "node:path"
import { before, test } from "node:test"
import { decodeEntities, pageText, walk } from "../scripts/lib/html.ts"
import { CARD, cardOpening, ICONS } from "../src/lib/card.ts"
import { COUNTER } from "../src/lib/counter.ts"
import { smartPunctuation } from "../src/lib/typography.ts"
import { narrowRowContainer, widerThanPhoneMedia } from "../src/styles/tokens-css.ts"
import { color } from "../src/styles/tokens.ts"

const ROOT = join(import.meta.dirname, "..")
const SITE = join(ROOT, "build", "fixtures", "dist")
const RECORD = join(ROOT, "tests", "fixtures", "published.json")
const OPENING = readFileSync(join(ROOT, "tests", "fixtures", "home.md"), "utf8")
const EXPORT = JSON.parse(readFileSync(join(ROOT, "src", "data", "experience.json"), "utf8")) as {
  headerLinks: { url: string }[]
  sections: { entries: { organization: string; positions: { title: string }[] }[] }[]
}

before(() => {
  execFileSync("npx", ["astro", "build"], {
    cwd: ROOT,
    env: { ...process.env, SITE_FIXTURES: "1" },
    stdio: "pipe",
  })
})

const page = (address: string) => readFileSync(join(SITE, address, "index.html"), "utf8")

// A page is long, so a failure names the pattern rather than printing the page.
const has = (html: string, pattern: RegExp) =>
  assert.ok(pattern.test(html), `the page has no match for ${pattern}`)
const lacks = (html: string, pattern: RegExp) =>
  assert.ok(!pattern.test(html), `the page matches ${pattern}`)
const exists = (address: string) => existsSync(join(SITE, address, "index.html"))

function check(script: string, ...args: string[]) {
  const result = spawnSync("node", [join(ROOT, "scripts", script), ...args], { encoding: "utf8" })
  return { status: result.status, output: result.stdout + result.stderr }
}

test("every note and project has a page at its readable address; a lab entry has none", () => {
  for (const address of [
    "/projects/a-project/",
    "/notes/a-note/",
    "/notes/a-withdrawn-note/",
    "/notes/a-note-under-test/",
  ]) {
    assert.ok(exists(address), `${address} has no page`)
  }
  has(page("/notes/a-note/"), /<h1 class="title"[^>]*>A note that states a rule<\/h1>/)
  assert.ok(!exists("/notes/a-lab-entry/") && !exists("/projects/a-lab-entry/"))
})

// make release:prepare and make release read this list (scripts/lib/built.ts).
test("the build lists every entry it loaded, field by field, for the release commands", () => {
  const list: unknown = JSON.parse(
    readFileSync(join(ROOT, "build", "fixtures", "entries.json"), "utf8"),
  )
  assert.deepEqual(list, [
    { number: 1, id: "a-project", kind: "project", withdrawn: false },
    {
      number: 2,
      id: "a-note",
      kind: "note",
      confidence: "settled",
      withdrawn: false,
      revised: "A pending revision, which the next release moves into the record.",
    },
    { number: 3, id: "a-lab-entry", kind: "lab", confidence: "open", withdrawn: false },
    { number: 4, id: "a-withdrawn-note", kind: "note", confidence: "holding", withdrawn: true },
    { number: 5, id: "a-note-under-test", kind: "note", confidence: "holding", withdrawn: false },
  ])
})

test("a note shows its confidence and its reason; a project its repository, and no confidence", () => {
  has(
    page("/notes/a-note/"),
    /Confidence:<\/span>\s*<span class="label settled"[^>]*>settled<\/span>\. The fixtures are built/,
  )
  const project = page("/projects/a-project/")
  has(project, /href="https:\/\/github\.com\/matthewaburton\/matthewaburton\.github\.io"/)
  lacks(project, /Confidence:/)
})

test("a project's aside links its repository, site and documentation, then where it installs from", () => {
  const aside = page("/projects/a-project/").match(/<aside class="col-aside"[\s\S]*?<\/aside>/)![0]
  const blocks = [...aside.matchAll(/<p class="aside-block"[^>]*>([\s\S]*?)<\/p>/g)].map(m => m[1]!)
  const labels = blocks.map(
    block => block.match(/<span class="label aside-label"[^>]*>([^<]+)<\/span>/)![1],
  )
  assert.deepEqual(labels, ["source", "site", "documentation", "install from", "connects to"])
  // Addresses are shown without their scheme or a closing slash, in the mono face.
  has(
    blocks[1]!,
    /<a class="mono address"[^>]*href="https:\/\/example\.com\/a-project\/"[^>]*>example\.com\/<wbr \/>a-project<\/a>/,
  )
  has(
    blocks[2]!,
    /href="https:\/\/example\.com\/a-project\/docs\/"[^>]*>example\.com\/<wbr \/>a-project\/<wbr \/>docs<\/a>/,
  )
  // Each place to install from is named, its punctuation set as the title's is.
  const places = [...blocks[3]!.matchAll(/<a href="([^"]+)"[^>]*>([^<]+)<\/a>/g)].map(m => [
    m[1],
    m[2],
  ])
  assert.deepEqual(places, [
    ["https://example.com/marketplace/a-project", "A “marketplace”"],
    ["https://example.org/a-project", "Another place"],
  ])
  // A note's aside has what it connects to, and no links.
  const noteAside = page("/notes/a-note/").match(/<aside class="col-aside"[\s\S]*?<\/aside>/)![0]
  has(noteAside, />connects to</)
  lacks(noteAside, />(source|site|documentation|install from)</)
})

test("the text is set in rows: each ## heading labels one, and a note's statements are larger", () => {
  const note = page("/notes/a-note/")
  const row = (label: string, statement: boolean) =>
    new RegExp(
      `<div class="row baseline text${statement ? " statement" : ""}"[^>]*>\\s*<h2 class="col-margin label" id="${label}"`,
    )
  has(note, row("problem", true))
  has(note, row("therefore", true))
  has(note, row("connects-to", false))
  has(page("/projects/a-project/"), row("problem", false))
})

test("cross-references read as the title and number, linked to the readable address", () => {
  const note = page("/notes/a-note/")
  // In the text: an empty link to a short address, filled in.
  has(
    note,
    /to <a class="xref" href="\/notes\/a-note-under-test\/">A note that’s “still under test” \(5\)<\/a>/,
  )
  // A lab entry has no page, so its cross-reference lands on its row in the index.
  has(note, /<a class="xref" href="\/notes\/#3">A lab entry \(3\)<\/a>/)
  // In the aside, under "connects to".
  has(note, /<a class="xref" href="\/projects\/a-project\/">A project \(1\)<\/a>/)
  lacks(note, /<a href="\/\d+\/"><\/a>/)
})

test("the built pages keep the rule for a row too narrow for its aside", () => {
  // The build minifies the stylesheet, so the comparison ignores whitespace.
  const squeezed = (text: string) => text.replace(/\s+/g, "")
  const html = squeezed(page("/projects/a-project/"))
  assert.ok(html.includes("container:row/inline-size"), "rows aren't containers")
  // The minifier also writes the phone width's max-width as a range.
  const wider = widerThanPhoneMedia.replace(/\(max-width:\s*([^)]+)\)/, "(width<=$1)")
  assert.ok(
    html.includes(`@media${squeezed(wider)}{@container${squeezed(narrowRowContainer)}{`),
    `${widerThanPhoneMedia} around ${narrowRowContainer}`,
  )
})

test("code is colored with the code tokens, and nothing else", () => {
  const note = page("/notes/a-note/")
  for (const token of ["text", "comment", "type", "string", "number"]) {
    has(note, new RegExp(`<span style="color:var\\(--color-code-${token}\\)">`))
  }
  has(note, /<pre class="astro-code[^"]*" style="background-color:var\(--color-code-bg\)/)
  lacks(note, /<pre[^>]*style="[^"]*#[0-9a-f]{3,8}/i)
  lacks(note, /<span style="color:#/i)
})

test("a code line marks its indentation, so a line that wraps hangs past it", () => {
  const note = page("/notes/a-note/")
  has(
    note,
    /<span class="line" style="--indent: 2"><span style="color:var\(--color-code-string\)">/,
  )
  has(note, /<span class="line"><span style="color:var\(--color-code-comment\)"># A code block/)
})

test("every page has one h1 and no skipped heading, its landmarks, and a name for each image", () => {
  for (const address of [
    "/",
    "/now/",
    "/notes/",
    "/experience/",
    "/notes/a-note/",
    "/projects/a-project/",
  ]) {
    const html = page(address)
    const levels = [...html.matchAll(/<h([1-6])\b/g)].map(m => Number(m[1]))
    assert.equal(levels.filter(level => level === 1).length, 1, `${address} has one h1`)
    levels.forEach((level, i) => {
      if (i > 0)
        assert.ok(
          level <= levels[i - 1]! + 1,
          `${address}: an h${level} follows an h${levels[i - 1]}`,
        )
    })
    assert.equal(html.match(/<main\b/g)?.length, 1, `${address} has one main`)
    assert.equal(html.match(/<footer\b/g)?.length, 1, `${address} has one footer`)
    assert.ok(html.indexOf('class="wrap site-header"') < html.indexOf("<main"), address)
    has(html, /<nav aria-label="Main"/)
    lacks(html, /<img\b(?![^>]*\salt=)[^>]*>/)
    lacks(html, /\stabindex="[1-9]/)
    lacks(html, /<svg role="img"(?![^>]*\saria-label)/)
    for (const [, id] of html.matchAll(/<svg role="img" aria-labelledby="([^"]+)"/g)) {
      has(html, new RegExp(`<figcaption id="${id}">`))
    }
  }
})

test("a page names its address, and describes itself only with a sentence already on it", () => {
  const summary = (file: string) =>
    smartPunctuation(
      readFileSync(join(ROOT, "tests", "fixtures", "entries", file), "utf8").match(
        /^summary: (.+)$/m,
      )![1]!,
    )
  const described: [string, string | null][] = [
    ["/", smartPunctuation(OPENING.match(/^lede: (.+)$/m)![1]!)],
    [
      "/notes/",
      "Every note, project and lab entry keeps the number it was given when it was written, and the entries point to one another.",
    ],
    ["/notes/a-note/", summary("a-note.md")],
    ["/projects/a-project/", summary("a-project.md")],
    ["/notes/a-withdrawn-note/", null],
    ["/experience/", null],
    ["/now/", null],
  ]
  for (const [address, text] of described) {
    const html = page(address)
    const url = `https://mattburton.dev${address}`
    assert.ok(html.includes(`<link rel="canonical" href="${url}">`), `${address} names its address`)
    assert.ok(html.includes(`<meta property="og:url" content="${url}">`), address)
    if (text === null) {
      lacks(html, /<meta (name="description"|property="og:description")/)
    } else {
      const content = text.replaceAll("&", "&amp;").replaceAll('"', "&quot;")
      assert.ok(
        html.includes(`<meta name="description" content="${content}">`),
        `${address}: ${text}`,
      )
      assert.ok(html.includes(`<meta property="og:description" content="${content}">`), address)
    }
  }
})

test("the sitemap lists every page but the forwards, and robots.txt names it", () => {
  const xml = readFileSync(join(SITE, "sitemap.xml"), "utf8")
  const listed = [...xml.matchAll(/<loc>https:\/\/mattburton\.dev(\/[^<]*)<\/loc>/g)].map(
    m => m[1]!,
  )
  const pages = walk(SITE)
    .filter(file => file.endsWith(`${sep}index.html`))
    .filter(file => !readFileSync(file, "utf8").includes('<meta name="robots" content="noindex">'))
    .map(
      file =>
        "/" +
        relative(SITE, file)
          .split(sep)
          .slice(0, -1)
          .map(part => `${part}/`)
          .join(""),
    )
  assert.deepEqual(listed, [...pages].sort())
  assert.ok(listed.includes("/") && listed.includes("/notes/a-note/") && !listed.includes("/1/"))
  has(
    readFileSync(join(SITE, "robots.txt"), "utf8"),
    /^Sitemap: https:\/\/mattburton\.dev\/sitemap\.xml$/m,
  )
})

test("the home page says who the site is, for search engines, with the profiles it links", () => {
  const block = page("/").match(/<script type="application\/ld\+json">([^<]*)<\/script>/)
  assert.ok(block, "the home page has structured data")
  const graph = JSON.parse(block[1]!)["@graph"] as {
    "@type": string
    name: string
    url: string
    sameAs?: string[]
  }[]
  const person = graph.find(node => node["@type"] === "Person")!
  assert.equal(person.name, "Matt Burton")
  assert.equal(person.url, "https://mattburton.dev/")
  assert.deepEqual(
    person.sameAs,
    EXPORT.headerLinks.map(link => link.url),
  )
  assert.ok(
    graph.some(node => node["@type"] === "WebSite" && node.url === "https://mattburton.dev/"),
  )
  lacks(page("/notes/"), /application\/ld\+json/)
})

test("a phone's browser bars take the paper of each theme", () => {
  const html = page("/notes/")
  for (const scheme of ["light", "dark"] as const) {
    has(
      html,
      new RegExp(
        `<meta name="theme-color" media="\\(prefers-color-scheme: ${scheme}\\)" content="${color.paper[scheme]}"`,
      ),
    )
  }
})

test("every page shows the card in a link preview, and the icons in a tab or on a home screen", () => {
  // A PNG's width and height, from its header.
  const size = (bytes: Buffer) => [bytes.readUInt32BE(16), bytes.readUInt32BE(20)]
  const built = (path: string) => readFileSync(join(SITE, path))
  assert.deepEqual(size(built(CARD.path)), [CARD.width, CARD.height])
  assert.deepEqual(size(built(ICONS.icon.path)), [ICONS.icon.size, ICONS.icon.size])
  assert.deepEqual(size(built(ICONS.touch.path)), [ICONS.touch.size, ICONS.touch.size])
  // The .ico holds one PNG of its size, after its 22-byte header.
  const ico = built(ICONS.favicon.path)
  assert.deepEqual([ico.readUInt16LE(2), ico.readUInt16LE(4), ico[6]], [1, 1, ICONS.favicon.size])
  assert.deepEqual(size(ico.subarray(22)), [ICONS.favicon.size, ICONS.favicon.size])
  // The card's text, as make images sets it, is the page's.
  const { title } = cardOpening(OPENING)
  for (const address of ["/", "/notes/", "/projects/a-project/"]) {
    const html = page(address)
    has(
      html,
      new RegExp(
        `<meta property="og:image" content="https://mattburton\\.dev${escaped(CARD.path)}">`,
      ),
    )
    has(html, new RegExp(`<meta property="og:image:width" content="${CARD.width}">`))
    has(html, new RegExp(`<meta property="og:image:height" content="${CARD.height}">`))
    has(
      html,
      new RegExp(
        `<meta property="og:image:alt" content="Matt Burton, mattburton\\.dev\\. ${escaped(title)} `,
      ),
    )
    has(html, /<meta name="twitter:card" content="summary_large_image">/)
    has(html, new RegExp(`<link rel="icon" href="${escaped(ICONS.favicon.path)}" sizes="32x32">`))
    has(
      html,
      new RegExp(
        `<link rel="icon" href="${escaped(ICONS.icon.path)}" type="image/png" sizes="192x192">`,
      ),
    )
    has(html, new RegExp(`<link rel="apple-touch-icon" href="${escaped(ICONS.touch.path)}">`))
  }
})

test("an address the site doesn't hold gets a page of its own, which no search engine indexes", () => {
  const html = readFileSync(join(SITE, "404.html"), "utf8")
  has(html, /<meta name="robots" content="noindex">/)
  lacks(html, /<link rel="canonical"|<meta property="og:url"/)
  assert.equal(html.match(/<h1\b/g)?.length, 1)
  has(html, /<h1 class="title"[^>]*>No page at this address<\/h1>/)
  has(html, /<a href="\/notes\/"[^>]*>Writing index<\/a>/)
  has(html, /data-goatcounter=/)
})

test("a typogram is drawn as a figure in the theme's ink, with its caption", () => {
  const project = page("/projects/a-project/")
  has(project, /<figure class="typogram"><svg role="img" aria-labelledby="figure-1"[^>]*viewBox=/)
  has(project, /<figcaption id="figure-1">A typogram is drawn at build time/)
  lacks(project, /data-language="typogram"|stroke: black|class="debug"/)
})

test("a withdrawn entry keeps its address, and its page says only why", () => {
  const withdrawn = page("/notes/a-withdrawn-note/")
  has(withdrawn, /note · withdrawn/)
  has(withdrawn, /the entry’s page says why in one sentence\./)
  lacks(withdrawn, /Its text stays in the repository/)
  lacks(withdrawn, /Confidence:/)
})

test("front matter is set with the punctuation the Markdown gets", () => {
  const source = readFileSync(
    join(ROOT, "tests", "fixtures", "entries", "a-note-under-test.md"),
    "utf8",
  )
  const field = (name: string) => source.match(new RegExp(`^${name}: (.+)$`, "m"))![1]!
  const note = page("/notes/a-note-under-test/")
  has(note, /<h1 class="title"[^>]*>A note that’s “still under test”<\/h1>/)
  has(note, /the three confidence words, ‘holding’\./)
  // The summary repeats the text's first paragraph, written the same way, so the two must
  // print alike: the Markdown sets the one and src/lib/typography.ts the other.
  const lede = note.match(/<p class="lede"[^>]*>([^<]+)<\/p>/)![1]!
  assert.equal(
    lede,
    "A note that doesn’t state a rule reads as “plain prose” – nothing in its margin, and so on…",
  )
  assert.equal(lede, smartPunctuation(field("summary")))
  has(note, new RegExp(`<p>${lede}</p>`))
})

test("no page shows a straight quote outside code", () => {
  for (const file of walk(SITE).filter(file => file.endsWith(".html"))) {
    const html = readFileSync(file, "utf8")
      .replace(/<pre\b[\s\S]*?<\/pre>/g, "")
      .replace(/<code\b[\s\S]*?<\/code>/g, "")
    const straight = pageText(html).match(/.{0,30}['"].{0,30}/)
    assert.equal(straight, null, `${relative(SITE, file)}: ${straight?.[0]}`)
    // Nor in what a link preview or a search engine reads.
    for (const [, content] of html.matchAll(/<meta [^>]*\bcontent="([^"]*)"/g)) {
      assert.doesNotMatch(decodeEntities(content!), /['"]/, `${relative(SITE, file)}: ${content}`)
    }
    for (const [, data] of html.matchAll(/<script type="application\/ld\+json">([^<]*)</g)) {
      assert.doesNotMatch(data!, /'|\\"/, `${relative(SITE, file)}: structured data`)
    }
  }
  // The fixture site shows the real export, whose bullets are written with straight marks.
  has(page("/experience/"), /Pennsylvania’s/)
})

test("every short address forwards to the readable one, or to a lab entry's row", () => {
  const expected: Record<string, string> = {
    1: "/projects/a-project/",
    2: "/notes/a-note/",
    3: "/notes/#3",
    4: "/notes/a-withdrawn-note/",
    5: "/notes/a-note-under-test/",
  }
  for (const [number, to] of Object.entries(expected)) {
    const forward = page(`/${number}/`)
    assert.ok(forward.includes(`<meta http-equiv="refresh" content="0; url=${to}">`), number)
    assert.ok(forward.includes(`<a href="${to}"`), number)
    has(forward, /<meta name="robots" content="noindex">/)
  }
})

test("the index lists every entry in writing order, complete without JavaScript", () => {
  const index = page("/notes/")
  const rows = [...index.matchAll(/<article class="row section entry"[^>]*\sid="(\d+)"/g)]
  assert.deepEqual(
    rows.map(m => m[1]),
    ["1", "2", "3", "4", "5"],
  )
  // Nothing in the list waits for the script; only the controls do.
  lacks(index, /<article[^>]*\shidden/)
  has(index, /<div[^>]*data-index-controls[^>]*\shidden/)
  // A lab entry is described, not linked; the others link to their pages.
  has(index, /<h2 class="entry-title" data-title[^>]*>\s*A lab entry\s*<\/h2>/)
  has(index, /<h2 class="entry-title"[^>]*>\s*<a href="\/notes\/a-note\/"/)
  // What each entry connects to, for the highlighting; a withdrawn entry connects to nothing.
  has(index, /id="2" data-entry="2" data-kind="note" data-connects="1 3 5"/)
  has(index, /id="4" data-entry="4" data-kind="note" data-connects(?!=)/)
  has(index, /<em[^>]*>A Pattern Language<\/em>/)
})

/** The part of a page from the element with the given id to the next section or footer. */
function part(html: string, id: string): string {
  const start = html.indexOf(` id="${id}"`)
  assert.ok(start >= 0, `the page has no #${id}`)
  const rest = html.slice(start + 1)
  const end = rest.search(/<section|<footer/)
  return end < 0 ? rest : rest.slice(0, end)
}

/** Text as the built page carries it, and as a pattern that matches exactly that. */
const html = (text: string) => text.replaceAll("&", "&amp;")
const escaped = (text: string) => html(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

test("the home page opens with the opening as written, and the profiles it points to", () => {
  const home = page("/")
  const field = (name: string) =>
    smartPunctuation(OPENING.match(new RegExp(`^${name}: (.+)$`, "m"))![1]!)
  has(home, /who the site’s about\./)
  has(home, /what they do, “in brief”\./)
  has(
    home,
    new RegExp(`<h1 class="title" id="opening"[^>]*>\\s*${escaped(field("title"))}\\s*</h1>`),
  )
  has(home, new RegExp(`<p class="lede"[^>]*>${escaped(field("lede"))}</p>`))
  // The body follows, as the fixture opening writes it.
  has(home, /<p>The opening.s paragraphs follow/)
  for (const { url } of EXPORT.headerLinks)
    has(part(home, "opening"), new RegExp(`href="${escaped(url)}"`))
  lacks(home, /specimen/i)
})

test("every page ends with the profiles, in a row of their own above the colophon", () => {
  for (const address of ["/", "/now/", "/notes/", "/experience/", "/notes/a-note/"]) {
    const html = page(address)
    const footer = html.slice(html.indexOf("<footer"))
    const split = footer.indexOf('class="row section colophon"')
    const elsewhere = footer.slice(0, split)
    has(elsewhere, />elsewhere</)
    for (const { url } of EXPORT.headerLinks) has(elsewhere, new RegExp(`href="${escaped(url)}"`))
    has(elsewhere, />LinkedIn<\/a>\s*·\s*<a [^>]*>GitHub<\/a>/)
    lacks(footer.slice(split), /linkedin\.com/)
  }
})

test("every page counts visits once, at the counter, with the site's own script; the colophon says so", () => {
  assert.match(COUNTER, /^https:\/\/[a-z0-9-]+\.goatcounter\.com\/count$/)
  for (const address of ["/", "/now/", "/notes/", "/experience/", "/notes/a-note/"]) {
    const html = page(address)
    const scripts = [...html.matchAll(/<script\b[^>]*\sdata-goatcounter="([^"]*)"[^>]*>/g)]
    assert.equal(scripts.length, 1, `${address} counts visits ${scripts.length} times`)
    const [tag, counter] = scripts[0]!
    assert.equal(counter, COUNTER)
    has(tag, /\ssrc="\/goatcounter\/count\.js"/)
    has(tag, /\sasync[\s>]/)
    has(
      html.slice(html.indexOf('class="row section colophon"')),
      /Visits are\s+counted by <a href="https:\/\/www\.goatcounter\.com\/"[^>]*>GoatCounter<\/a>, without cookies\./,
    )
  }
  // A forward doesn't count, so a visit through a short address counts once, where it lands.
  lacks(page("/1/"), /data-goatcounter/)
})

test("count.js is GoatCounter's, byte for byte, as make counter pins it, beside its license", () => {
  const script = readFileSync(join(ROOT, "scripts", "counter.sh"), "utf8")
  const pinned = /^SHA256=([0-9a-f]{64})$/m.exec(script)?.[1]
  const copy = readFileSync(join(ROOT, "public", "goatcounter", "count.js"))
  assert.equal(createHash("sha256").update(copy).digest("hex"), pinned)
  assert.match(
    copy.toString("utf8"),
    /^\/\/ GoatCounter: .*\n\/\/ This file is released under the ISC license/,
  )
  for (const file of ["count.js", "ISC.txt"]) {
    assert.ok(
      existsSync(join(SITE, "goatcounter", file)),
      `the built site has no goatcounter/${file}`,
    )
  }
})

test("current work: the home page shows what is active, and /now/ shows every line", () => {
  const home = part(page("/"), "now")
  has(home, /Nov 2026/)
  has(home, /<span class="tag active"[^>]*>active<\/span> Current work lists/)
  lacks(home, /on hold|released/)
  has(home, /<a href="\/now\/"[^>]*>Current work, in full →<\/a>/)
  const now = page("/now/")
  has(now, /<h1 class="title"[^>]*>Current work<\/h1>/)
  has(now, /Nov 2026/)
  has(now, /<span class="tag active"[^>]*>active<\/span>/)
  has(now, /<span class="tag on-hold"[^>]*>on hold<\/span>/)
  has(now, /<span class="tag released"[^>]*>released<\/span>/)
})

test("Selected work leads, in the order chosen; every entry follows by kind, without the withdrawn", () => {
  const home = page("/")
  const order = ["selected", "now", "notes", "projects", "lab", "experience"].map(id =>
    home.indexOf(` id="${id}"`),
  )
  assert.deepEqual(
    [...order].sort((a, b) => a - b),
    order,
  )
  const numbers = (id: string) =>
    [...part(home, id).matchAll(/<span class="number"[^>]*>(\d+)</g)].map(m => m[1])
  // The fixture opening selects 5, then 3; each also stays in its usual group.
  assert.deepEqual(numbers("selected"), ["5", "3"])
  assert.deepEqual(numbers("notes"), ["2", "5"])
  assert.deepEqual(numbers("projects"), ["1"])
  assert.deepEqual(numbers("lab"), ["3"])
  lacks(home, /A withdrawn note/)
  // Confidence is explained once, beside the first group that shows it; projects carry none.
  has(part(home, "selected"), /<span class="label confidence holding"[^>]*>holding</)
  has(part(home, "selected"), /tested, stated without reservation/)
  lacks(part(home, "notes"), /tested, stated without reservation/)
  lacks(part(home, "projects"), /confidence/)
  // A lab entry is described, not linked; cross-references read as in the index.
  has(part(home, "selected"), /<h3 class="entry-title"[^>]*>\s*A lab entry\s*<\/h3>/)
  has(part(home, "projects"), /<a href="\/projects\/a-project\/"[^>]*>A project<\/a>/)
  has(part(home, "notes"), /<a class="xref" href="\/notes\/#3"[^>]*>A lab entry \(3\)<\/a>/)
  has(part(home, "selected"), /<a href="\/notes\/"[^>]*>All entries →<\/a>/)
})

test("the home page lists the most recent roles from the export, and links to them all", () => {
  const work = part(page("/"), "experience")
  const roles = EXPORT.sections[0]!.entries
  const shown = [
    ...work.matchAll(/<li[^>]*>\s*([^<]+?) <span class="organization"[^>]*>· ([^<]+)<\/span>/g),
  ]
  assert.deepEqual(
    shown.map(m => [m[1], m[2]]),
    roles
      .slice(0, 4)
      .map(r => [
        html(smartPunctuation(r.positions[0]!.title)),
        html(smartPunctuation(r.organization)),
      ]),
  )
  has(work, /<a href="\/experience\/"[^>]*>Experience, in full →<\/a>/)
})

test("every page has the same navigation, to what exists, with the current page marked", () => {
  const links = (html: string) =>
    [...html.matchAll(/<nav aria-label="Main"[\s\S]*?<\/nav>/g)][0]![0].match(
      /<a [^>]*>[^<]*<\/a>/g,
    )!
  const expected = ["/now/ Now", "/notes/ Writing", "/#projects Projects", "/experience/ Work"]
  for (const address of ["/", "/now/", "/notes/", "/experience/", "/notes/a-note/"]) {
    const nav = links(page(address))
    assert.deepEqual(
      nav.map(a => `${a.match(/href="([^"]+)"/)![1]} ${a.match(/>([^<]*)</)![1]}`),
      expected,
      address,
    )
    const current = nav
      .filter(a => a.includes('aria-current="page"'))
      .map(a => a.match(/href="([^"]+)"/)![1])
    assert.deepEqual(
      current,
      ["/now/", "/notes/", "/experience/"].includes(address) ? [address] : [],
      address,
    )
  }
})

test("the link and address checks pass on the fixture site, forwards included", () => {
  const links = check("check-links.ts", SITE)
  assert.equal(links.status, 0, links.output)
  // The record holds two short addresses, which resolve to forwards.
  const addresses = check("check-addresses.ts", SITE, RECORD)
  assert.equal(addresses.status, 0, addresses.output)
  assert.match(addresses.output, /all 4 published addresses resolve/)
})

test("a forward to nothing, or with no destination, fails the link check", () => {
  const dir = mkdtempSync(join(tmpdir(), "site-test-"))
  for (const [number, content] of [
    ["7", "0; url=/notes/gone/"],
    ["8", "0"],
  ]) {
    mkdirSync(join(dir, number!))
    writeFileSync(
      join(dir, number!, "index.html"),
      `<!doctype html><meta http-equiv="refresh" content="${content}"><title>A forward</title>\n`,
    )
  }
  const result = check("check-links.ts", dir)
  assert.equal(result.status, 1)
  assert.match(result.output, /7\/index\.html <meta refresh>: \/notes\/gone\/ doesn't exist/)
  assert.match(result.output, /8\/index\.html: a meta refresh without a destination/)
})

test("Critical Rhino's path takes links, but no load and no page of this site's", () => {
  const dir = mkdtempSync(join(tmpdir(), "site-test-"))
  writeFileSync(
    join(dir, "index.html"),
    `<!doctype html><title>Home</title><a href="https://mattburton.dev/critical-rhino/">its site</a>\n`,
  )
  const links = check("check-links.ts", dir)
  assert.equal(links.status, 0, links.output)
  writeFileSync(
    join(dir, "logo.html"),
    `<!doctype html><title>Logo</title><img src="/critical-rhino/logo.svg" alt="">\n`,
  )
  mkdirSync(join(dir, "critical-rhino"))
  writeFileSync(join(dir, "critical-rhino", "index.html"), `<!doctype html><title>Clash</title>\n`)
  const result = check("check-links.ts", dir)
  assert.equal(result.status, 1)
  assert.match(
    result.output,
    /logo\.html <img src>: loads \/critical-rhino\/logo\.svg from Critical Rhino's/,
  )
  assert.match(
    result.output,
    /critical-rhino\/index\.html: \/critical-rhino\/ belongs to Critical Rhino's/,
  )
})

test("the counter is the one outside address a page contacts, and only to count visits", () => {
  const dir = mkdtempSync(join(tmpdir(), "site-test-"))
  mkdirSync(join(dir, "goatcounter"))
  writeFileSync(join(dir, "goatcounter", "count.js"), "")
  const counting = (counter: string) =>
    `<!doctype html><title>A page</title><script async src="/goatcounter/count.js" data-goatcounter="${counter}"></script>\n`
  writeFileSync(join(dir, "index.html"), counting(COUNTER))
  const links = check("check-links.ts", dir)
  assert.equal(links.status, 0, links.output)
  assert.match(links.output, /1 page\(s\) count visits, all at https:\/\//)
  writeFileSync(join(dir, "elsewhere.html"), counting("https://elsewhere.goatcounter.com/count"))
  writeFileSync(
    join(dir, "pixel.html"),
    `<!doctype html><title>A pixel</title><img src="${COUNTER}" alt="">\n`,
  )
  const result = check("check-links.ts", dir)
  assert.equal(result.status, 1)
  assert.match(
    result.output,
    /elsewhere\.html <script data-goatcounter>: counts visits at https:\/\/elsewhere\.goatcounter\.com\/count; the counter is /,
  )
  assert.match(result.output, /pixel\.html <img src>: loads https:\/\/\S+ from another site/)
})
