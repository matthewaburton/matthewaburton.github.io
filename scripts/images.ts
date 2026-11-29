// make images: render the link-preview card and the icons (src/lib/card.ts) into public/,
// with a local Chrome, headless. The card is the home page's opening, laid out as the page
// lays it out; the icon is a cream M on a tile of the accent color (docs/design.md,
// Layout). Colors come from the tokens and type from the site's own fonts, so the images
// follow the design. The images are committed: building the site never needs this script.
//
//   node scripts/images.ts      make images (CHROME names the browser if it isn't found)

import { spawnSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { CARD, ICONS } from "../src/lib/card.ts"
import { color } from "../src/styles/tokens.ts"
import { tokensCss } from "../src/styles/tokens-css.ts"

const ROOT = join(import.meta.dirname, "..")
const PUBLIC = join(ROOT, "public")

const chrome =
  process.env.CHROME ??
  ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser"].find(
    name => spawnSync("which", [name]).status === 0,
  )
if (!chrome) {
  console.error("images: no Chrome found; set CHROME to the browser's path")
  process.exit(1)
}

// The site's fonts, from public/fonts/, by file address.
const fonts = readFileSync(join(ROOT, "src", "styles", "fonts.css"), "utf8").replaceAll(
  'url("/fonts/',
  `url("file://${PUBLIC}/fonts/`,
)

const field = (name: string) => {
  const home = readFileSync(join(ROOT, "src", "content", "home.md"), "utf8")
  const value = new RegExp(`^${name}: (.+)$`, "m").exec(home)?.[1]
  if (!value) throw new Error(`src/content/home.md has no ${name}`)
  return value.replace(/^"(.*)"$/, "$1")
}

const escape = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")

const page = (css: string, body: string) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><style>
${tokensCss()}
${fonts}
html, body { margin: 0; background: transparent; color: var(--color-ink); font-family: var(--font-serif); }
${css}
</style></head><body>${body}</body></html>`

const dir = mkdtempSync(join(tmpdir(), "images-"))

/** Render one page at a size into a PNG, and return its bytes. */
function render(name: string, html: string, width: number, height: number): Buffer {
  const source = join(dir, `${name}.html`)
  const out = join(dir, `${name}.png`)
  writeFileSync(source, html)
  const result = spawnSync(chrome!, [
    "--headless=new",
    "--disable-gpu",
    "--hide-scrollbars",
    "--force-device-scale-factor=1",
    "--default-background-color=00000000",
    "--virtual-time-budget=5000",
    `--window-size=${width},${height}`,
    `--screenshot=${out}`,
    `file://${source}`,
  ])
  if (result.status !== 0) throw new Error(`images: Chrome failed on ${name}: ${result.stderr}`)
  return readFileSync(out)
}

// The card: the name and the address, a hairline, then the opening at the ruled margin.
const card = page(
  `
.card { width: ${CARD.width}px; height: ${CARD.height}px; box-sizing: border-box; padding: 56px 72px 0;
  display: flex; flex-direction: column; background: var(--color-paper); }
header { padding-bottom: 30px; border-bottom: 2px solid var(--color-rule); }
.name { font-size: 50px; font-weight: var(--weight-medium); letter-spacing: var(--tracking-title); line-height: 1.1; }
.domain { margin-top: 8px; font-family: var(--font-mono); font-size: 21px; color: var(--color-ink2); }
.row { flex: 1; display: flex; }
.margin { width: 190px; box-sizing: border-box; padding: 54px 34px 0 0; text-align: right; }
.label { font-variant-caps: all-small-caps; letter-spacing: var(--tracking-label); font-size: 30px; color: var(--color-accent); }
.main { padding: 40px 0 0 46px; border-left: 3px solid var(--color-margin); }
h1 { margin: 0; max-width: 820px; font-size: 84px; font-weight: var(--weight-medium); line-height: 1.08;
  letter-spacing: var(--tracking-title); text-wrap: balance; }
.lede { margin: 26px 0 0; max-width: 780px; font-style: italic; font-size: 34px; line-height: 1.35; color: var(--color-ink2); }`,
  `<div class="card">
  <header><div class="name">Matt Burton</div><div class="domain">mattburton.dev</div></header>
  <div class="row"><div class="margin"><span class="label">about</span></div>
  <div class="main"><h1>${escape(field("title"))}</h1><p class="lede">${escape(field("lede"))}</p></div></div>
</div>`,
)

// The icon: a cream M on an accent tile, rounded unless the phone rounds it itself.
const icon = (size: number, rounded: boolean) =>
  page(
    `
.tile { width: ${size}px; height: ${size}px; box-sizing: border-box; padding-top: ${size * 0.04}px;
  display: flex; align-items: center; justify-content: center; border-radius: ${rounded ? Math.round(size * 0.14) : 0}px;
  background: ${color.accent.light}; color: ${color.paper.light};
  font-size: ${size * 0.78}px; font-weight: var(--weight-medium); line-height: 1; }`,
    `<div class="tile">M</div>`,
  )

/** An .ico file holding one PNG, as every browser reads it. */
function ico(png: Buffer, size: number): Buffer {
  const header = Buffer.alloc(22)
  header.writeUInt16LE(0, 0) // reserved
  header.writeUInt16LE(1, 2) // an icon
  header.writeUInt16LE(1, 4) // one image
  header.writeUInt8(size, 6)
  header.writeUInt8(size, 7)
  header.writeUInt16LE(1, 10) // color planes
  header.writeUInt16LE(32, 12) // bits per pixel
  header.writeUInt32LE(png.length, 14)
  header.writeUInt32LE(22, 18) // where the image starts
  return Buffer.concat([header, png])
}

try {
  const written = [
    [CARD.path, render("card", card, CARD.width, CARD.height)],
    [
      ICONS.icon.path,
      render("icon", icon(ICONS.icon.size, true), ICONS.icon.size, ICONS.icon.size),
    ],
    [
      ICONS.touch.path,
      render("touch", icon(ICONS.touch.size, false), ICONS.touch.size, ICONS.touch.size),
    ],
    [
      ICONS.favicon.path,
      ico(
        render("favicon", icon(ICONS.favicon.size, true), ICONS.favicon.size, ICONS.favicon.size),
        ICONS.favicon.size,
      ),
    ],
  ] as const
  for (const [path, bytes] of written) {
    writeFileSync(join(PUBLIC, path), bytes)
    console.log(`images: public${path} (${bytes.length} bytes)`)
  }
} finally {
  rmSync(dir, { recursive: true, force: true })
}
