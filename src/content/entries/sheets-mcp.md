---
kind: project
number: 2
title: sheets-mcp
summary: An unofficial MCP server, in Go, that gives AI clients read and write access to Google Sheets, answering in TOON, a compact format, to cut the tokens a model reads.
repository: https://github.com/mab-go/sheets-mcp
connects: [1, 3, 5, 8, 13]
---

## problem

When I looked for a Google Sheets server, the ones I found offered either too few tools to
be useful or so many that describing them alone took tens of thousands of tokens. A model reads every word of a tool's description in every conversation, and every word of every answer.

## approach

JSON in, TOON out. Most spreadsheet data is rows, and JSON names every field again on every
row. So tool arguments stay in JSON, as the protocol expects, but every successful answer is TOON: a few lines of metadata, then a header that names the fields once, then one line
per row. The same three rows, in each:

```json
{
  "rows": [
    { "item": "Bolts", "count": 120, "bin": "A4" },
    { "item": "Nuts", "count": 95, "bin": "A5" },
    { "item": "Washers", "count": 300, "bin": "B1" }
  ]
}
```

```text
rows[3]{item,count,bin}:
  Bolts,120,A4
  Nuts,95,A5
  Washers,300,B1
```

Counted with one model's tokenizer on sample sheets, TOON takes 30 to 46 percent fewer tokens than compact JSON.

To tell whether a range starts with a header row, the server looks at what kind of value
each cell holds, not at how the cells are formatted. If the first row is all text with no
gaps, and a later row holds a number or another value that isn't text, the first row is
taken as the header. Without one, columns are named by letter. Each tool's description is short and written for the model, because every word of it is
read in every conversation.

The server signs in to the user's own Google account with two permissions only: one for
spreadsheets, and a read-only one for finding them by name. It can be limited to a list of
spreadsheets, and it checks a range before any request goes out. By design it handles data
and nothing else: no formatting, no charts, and no adding or removing sheets.

## connects to

It logs through [](/8/), shares the shape of [](/1/) and [](/5/), and shares skills with
[](/3/). Its banner is drawn with [](/13/).
