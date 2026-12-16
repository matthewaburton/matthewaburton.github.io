// Entry files as the drafts commands read and change them (make entry:new, entry:publish,
// entry:renumber and drafts:sync): an entry's number, its connections and its
// cross-references, in the working tree or on a branch. The build's own rules are in
// src/lib/entries.ts; these only read and rewrite text, leaving every other byte as written.

import { spawnSync } from "node:child_process"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { isDraft } from "./drafts.ts"

/** Where entries live, from the checkout's root. */
export const ENTRIES = "src/content/entries"

/** What entry:new writes in a field still to be written; entry:publish refuses it. */
export const PLACEHOLDER = "(to write)"
export const PLACEHOLDER_URL = "https://github.com/(to-write)"
const PLACEHOLDERS = /\(to[ -]write\)/

/** An entry's file: its name (the address), its text, and what the commands read in it. */
export interface EntryFile {
  name: string
  text: string
  number: number
  /** The numbers in its front matter's connects. */
  connects: number[]
  /** The numbers its text refers to, as [](/N/). */
  refs: number[]
  draft: boolean
}

/** Stop with the command's problems; nothing has been changed. */
export function fail(command: string, problems: string[]): never {
  console.error(problems.map(problem => `  ${problem}`).join("\n"))
  console.error(`${command}: refused; nothing was changed`)
  process.exit(1)
}

/** Run git in `cwd`: whether it passed, its output as written, and its errors. */
export function git(cwd: string, ...args: string[]): { ok: boolean; out: string; err: string } {
  const result = spawnSync("git", args, { cwd, encoding: "utf8", maxBuffer: 1024 * 1024 * 1024 })
  return { ok: result.status === 0, out: result.stdout, err: result.stderr }
}

/** The root of the checkout the command runs in. */
export function repoRoot(cwd = process.cwd()): string {
  const result = git(cwd, "rev-parse", "--show-toplevel")
  if (!result.ok) throw new Error("not inside a git checkout")
  return result.out.trim()
}

export const branchExists = (root: string, branch: string): boolean =>
  git(root, "rev-parse", "--verify", "--quiet", `refs/heads/${branch}`).ok

/** Front matter as the entries write it: between `---` lines at the top. */
const FRONT = /^---\n([\s\S]*?)\n---(\n|$)/
const REF = /\[\]\(\/(\d+)\/\)/g

/** Read an entry file's number, connections and cross-references. */
export function parseEntry(name: string, text: string): EntryFile {
  const front = FRONT.exec(text)
  if (!front) throw new Error(`${name} has no front matter`)
  const matter = front[1]!
  const number = /^number:[ \t]*(\d+)[ \t]*$/m.exec(matter)
  if (!number) throw new Error(`${name} has no number`)
  const connectsLine = /^connects:(.*)$/m.exec(matter)
  let connects: number[] = []
  if (connectsLine) {
    const list = /^[ \t]*\[([\d,\s]*)\][ \t]*$/.exec(connectsLine[1]!)
    if (!list) throw new Error(`${name}: write its connects on one line, as [1, 2]`)
    connects = (list[1]!.match(/\d+/g) ?? []).map(Number)
  }
  const refs = [...text.slice(front[0].length).matchAll(REF)].map(match => Number(match[1]))
  return { name, text, number: Number(number[1]), connects, refs, draft: isDraft(text) }
}

/** Every entry file in the working tree. */
export function entriesInTree(root: string): EntryFile[] {
  const dir = join(root, ENTRIES)
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter(file => file.endsWith(".md"))
    .sort()
    .map(file => parseEntry(file.slice(0, -3), readFileSync(join(dir, file), "utf8")))
}

/** Every entry file on a branch, as committed there. */
export function entriesOn(root: string, branch: string): EntryFile[] {
  if (!branchExists(root, branch)) throw new Error(`there is no ${branch} branch`)
  return git(root, "ls-tree", "--name-only", `refs/heads/${branch}`, `${ENTRIES}/`)
    .out.split("\n")
    .filter(path => path.endsWith(".md"))
    .map(path => {
      const name = path.slice(ENTRIES.length + 1, -3)
      return parseEntry(name, git(root, "show", `refs/heads/${branch}:${path}`).out)
    })
}

/**
 * The text with its numbers moved: its own number, its connects and its [](/N/)
 * cross-references, all at once, so a swap works. Every other byte stays as written.
 */
export function renumbered(text: string, moves: Map<number, number>): string {
  const front = FRONT.exec(text)
  if (!front) return text
  const move = (digits: string) => String(moves.get(Number(digits)) ?? digits)
  const matter = front[1]!
    .replace(/^(number:[ \t]*)(\d+)/m, (_, key: string, digits: string) => key + move(digits))
    .replace(
      /^(connects:[ \t]*\[)([\d,\s]*)\]/m,
      (_, key: string, list: string) => `${key}${list.replace(/\d+/g, move)}]`,
    )
  const body = text
    .slice(front[0].length)
    .replace(REF, (_, digits: string) => `[](/${move(digits)}/)`)
  return `---\n${matter}\n---${front[2]}${body}`
}

/** The text without its draft marker: the front matter's draft lines removed. */
export function withoutMarker(name: string, text: string): string {
  const front = FRONT.exec(text)
  if (!front) throw new Error(`${name} has no front matter`)
  const kept = front[1]!.split("\n").filter(line => !/^[ \t]*["']?draft["']?[ \t]*:/i.test(line))
  const published = `---\n${kept.join("\n")}\n---${front[2]}${text.slice(front[0].length)}`
  if (isDraft(published)) {
    throw new Error(`${name}: its draft marker isn't on a line of its own; remove it by hand`)
  }
  return published
}

/**
 * The text without some keys of its front matter, each with the lines its value continues
 * on: indented lines, and blank lines between them, as a folded or quoted value runs on.
 * Every other byte stays as written. make release:prepare checks the result reads as the
 * text did without the keys, so a value written another way is refused, never misread.
 */
export function withoutKeys(text: string, keys: string[]): string {
  const front = FRONT.exec(text)
  if (!front) return text
  const key = new RegExp(`^(?:${keys.join("|")})[ \t]*:`)
  const lines = front[1]!.split("\n")
  const kept: string[] = []
  for (let i = 0; i < lines.length; i++) {
    if (!key.test(lines[i]!)) {
      kept.push(lines[i]!)
      continue
    }
    let end = i + 1
    for (let j = i + 1; j < lines.length; j++) {
      if (/^[ \t]/.test(lines[j]!)) end = j + 1
      else if (lines[j]!.trim() !== "") break
    }
    i = end - 1
  }
  return `---\n${kept.join("\n")}\n---${front[2]}${text.slice(front[0].length)}`
}

export const hasPlaceholder = (text: string): boolean => PLACEHOLDERS.test(text)

/** A file name from a title: lowercase words joined by hyphens, apostrophes dropped. */
export function nameFrom(title: string): string {
  return title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['\u2018\u2019]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

/** A YAML value for a line of front matter: plain where that reads safely, else quoted. */
export function yamlValue(text: string): string {
  const plain = /^[A-Za-z0-9(]/.test(text) && !/: | #|:$/.test(text)
  return plain ? text : JSON.stringify(text)
}
