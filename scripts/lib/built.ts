// What a build has, as make release:prepare and make release compare it with the record
// (src/lib/record.ts): the entries it loaded, from build/entries.json, which every build
// writes (src/content.config.ts), and the address of every page in dist/.

import { existsSync, readFileSync } from "node:fs"
import { join, relative, sep } from "node:path"
import type { Built, BuiltEntry } from "../../src/lib/record.ts"
import { walk } from "./html.ts"

/** What the build in `root` has; throws when there is no build. */
export function readBuilt(root: string): Built {
  const dist = join(root, "dist")
  const list = join(root, "build", "entries.json")
  if (!existsSync(dist) || !existsSync(list))
    throw new Error("no build found; run make build first")
  // Every page, as an address: dist/notes/a/index.html is /notes/a/.
  const addresses = walk(dist)
    .map(path => relative(dist, path).split(sep).join("/"))
    .filter(path => path === "index.html" || path.endsWith("/index.html"))
    .map(path => `/${path.slice(0, -"index.html".length)}`)
    .sort()
  return { entries: JSON.parse(readFileSync(list, "utf8")) as BuiltEntry[], addresses }
}
