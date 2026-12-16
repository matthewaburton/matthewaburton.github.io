// A scratch site for the release commands' tests (tests/release-prepare.test.ts and
// tests/release.test.ts): a repository with a record, its entries, and a tag for each
// release. A stub make, first on the PATH, stands in for the build and the checks:
// `make build` writes the entry list and a page for each line of pages.txt, as the real
// build would, or fails when STUB_BUILD is "fail"; `make check` builds and then passes,
// fails when STUB_CHECK is "fail", or, when it is "hang", writes the file STUB_MARK names
// and waits to be stopped. The release notes are checked against a made-up deny list.

import { execFileSync, spawnSync } from "node:child_process"
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { Published } from "../src/lib/record.ts"

export const SCRIPTS = join(import.meta.dirname, "..", "scripts")
export const ENTRIES = "src/content/entries"
export const RECORD = "src/data/published.json"

const STUB_MAKE = String.raw`#!/usr/bin/env node
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
const target = process.argv[2]
// A front matter field, a plain value or one folded over indented lines, where a blank
// line between them is a line break, as YAML folds it.
function field(lines, key) {
  const i = lines.findIndex(line => line.startsWith(key + ":"))
  if (i < 0) return undefined
  const value = lines[i].slice(key.length + 1).trim()
  if (value !== ">-") return value
  const folded = []
  for (let j = i + 1; j < lines.length; j++) {
    if (/^[ \t]/.test(lines[j])) folded.push(lines[j].trim())
    else if (lines[j] === "" && /^[ \t]/.test(lines.slice(j).find(l => l !== "") ?? "")) folded.push("\n")
    else break
  }
  return folded.join(" ").replaceAll(" \n ", "\n")
}
function build() {
  const dir = "src/content/entries"
  const entries = readdirSync(dir).filter(f => f.endsWith(".md")).sort().map(file => {
    const text = readFileSync(join(dir, file), "utf8")
    const lines = /^---\n([\s\S]*?)\n---/.exec(text)[1].split("\n")
    const entry = { number: Number(field(lines, "number")), id: file.slice(0, -3), kind: field(lines, "kind") }
    if (field(lines, "confidence")) entry.confidence = field(lines, "confidence")
    entry.withdrawn = field(lines, "withdrawn") !== undefined
    if (field(lines, "revised") !== undefined) entry.revised = field(lines, "revised")
    return entry
  }).sort((a, b) => a.number - b.number)
  mkdirSync("build", { recursive: true })
  writeFileSync("build/entries.json", JSON.stringify(entries, null, 2) + "\n")
  for (const page of readFileSync("pages.txt", "utf8").split("\n").filter(Boolean)) {
    mkdirSync(join("dist", page), { recursive: true })
    writeFileSync(join("dist", page, "index.html"), "<p>page</p>")
  }
}
if (target === "build") {
  if (process.env.STUB_BUILD === "fail") { console.error("stub build: failed"); process.exit(1) }
  build()
} else if (target === "check") {
  build()
  if (process.env.STUB_CHECK === "fail") { console.error("stub check: failed"); process.exit(1) }
  if (process.env.STUB_CHECK === "hang") { writeFileSync(process.env.STUB_MARK, "checking"); setTimeout(() => {}, 30000) }
} else { console.error("stub make: unknown target " + target); process.exit(2) }
`

/** An entry file as the site writes one. */
export function entry(kind: string, number: number, extra: string[] = []) {
  return [
    "---",
    `kind: ${kind}`,
    `number: ${number}`,
    `title: Entry ${number}`,
    "summary: A summary.",
    ...(kind === "project" ? ["repository: https://example.com/repo"] : []),
    ...(kind === "note" ? ["confidence: holding", "reason: A reason."] : []),
    ...extra,
    "---",
    "",
    "Text.",
    "",
  ].join("\n")
}

/** The record a scratch site starts with: release 1.0.0, a project and a note. */
export const START: Published = {
  releases: [{ version: "1.0.0", at: "2026-01-15T12:00:00Z" }],
  entries: [
    { number: 1, id: "one", published: "1.0.0" },
    {
      number: 2,
      id: "two",
      published: "1.0.0",
      confidence: [{ version: "1.0.0", word: "holding" }],
    },
  ],
  addresses: ["/", "/notes/two/", "/projects/one/"],
}

/** A scratch site at release 1.0.0, tagged, with a stub make on the PATH. */
export function site() {
  const dir = mkdtempSync(join(tmpdir(), "release-site-"))
  const repo = join(dir, "repo")
  const bin = join(dir, "bin")
  mkdirSync(join(repo, ENTRIES), { recursive: true })
  mkdirSync(join(repo, "src", "data"), { recursive: true })
  mkdirSync(bin)
  writeFileSync(join(bin, "make"), STUB_MAKE)
  chmodSync(join(bin, "make"), 0o755)
  // A made-up deny list, for the checks of the release notes.
  writeFileSync(join(dir, "terms.txt"), "# made-up terms\nzebra\n")
  const env = {
    ...process.env,
    PATH: `${bin}:${process.env.PATH}`,
    DENYLIST: join(dir, "terms.txt"),
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_AUTHOR_NAME: "Test",
    GIT_AUTHOR_EMAIL: "test@example.com",
    GIT_COMMITTER_NAME: "Test",
    GIT_COMMITTER_EMAIL: "test@example.com",
  }
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: repo, env, encoding: "utf8", stdio: "pipe" }).trim()
  const write = (path: string, text: string) => writeFileSync(join(repo, path), text)
  const read = (path: string) => readFileSync(join(repo, path), "utf8")
  const s = {
    repo,
    git,
    write,
    read,
    record: () => JSON.parse(read(RECORD)) as Published,
    /** Write files and commit them. */
    commit(message: string, files: Record<string, string>) {
      for (const [path, text] of Object.entries(files)) write(path, text)
      git("add", "-A")
      git("commit", "-q", "-m", message)
    },
    env,
    /** Run a script in `cwd`, the scratch checkout by default. */
    run(script: string, args: string[], extra: Record<string, string> = {}, cwd = repo) {
      const result = spawnSync("node", [join(SCRIPTS, script), ...args], {
        cwd,
        env: { ...env, ...extra },
        encoding: "utf8",
      })
      return { status: result.status, out: result.stdout, err: result.stderr }
    },
    /** make release:prepare VERSION=<version>. */
    prepare(version: string, extra: Record<string, string> = {}) {
      return s.run("release-prepare.ts", [version], extra)
    },
    /** make release VERSION=<version>, with these notes, written outside the checkout. */
    release(version: string, notes: string) {
      const file = join(dir, "notes.md")
      writeFileSync(file, notes)
      return s.run("release.ts", [version, file])
    },
    clean: () => git("status", "--porcelain", "--untracked-files=all") === "",
    subjects: () => git("log", "--format=%s").split("\n"),
    head: () => git("rev-parse", "HEAD"),
    /** A bare repository as origin, with main and every tag pushed to it. */
    origin() {
      const remote = join(dir, "origin.git")
      execFileSync("git", ["init", "-q", "--bare", remote], { env })
      git("remote", "add", "origin", remote)
      git("push", "-q", "origin", "main", "--tags")
      return remote
    },
    dir,
    done: () => rmSync(dir, { recursive: true, force: true }),
  }
  git("init", "-q", "-b", "main")
  s.commit("Release 1.0.0", {
    ".gitignore": "dist/\nbuild/\n",
    VERSION: "1.0.0\n",
    "pages.txt": "/\n/notes/two/\n/projects/one/\n",
    [RECORD]: `${JSON.stringify(START, null, 2)}\n`,
    [`${ENTRIES}/one.md`]: entry("project", 1),
    [`${ENTRIES}/two.md`]: entry("note", 2),
  })
  git("tag", "-a", "v1.0.0", "-m", "1.0.0")
  return s
}
