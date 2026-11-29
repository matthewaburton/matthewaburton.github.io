// Code that wraps rather than scrolls. A line too long for the column wraps at its edge,
// and the rest of it hangs two characters past where the line itself begins, so it never
// reads as a new line (Entry.astro styles it). The highlighter marks each indented line
// with its indentation, which the style needs; a typogram is left alone, since it becomes
// a drawing.

import type { ShikiConfig } from "astro"

type Transformer = NonNullable<ShikiConfig["transformers"]>[number]
type Node = { type: string; value?: string; children?: Node[] }

const textOf = (node: Node): string =>
  node.type === "text" ? (node.value ?? "") : (node.children ?? []).map(textOf).join("")

export const indentedLines: Transformer = {
  name: "indented-lines",
  line(node) {
    if (this.options.lang === "typogram") return
    const indent = /^ */.exec(textOf(node))![0].length
    if (indent > 0) node.properties.style = `--indent: ${indent}`
  },
}
