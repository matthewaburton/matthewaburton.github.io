---
kind: project
number: 1
title: xmind-mcp
summary: An unofficial MCP server, in Go, that lets AI clients read and edit XMind mind maps on disk. It writes back properties it doesn't recognize, and refuses a save it can't make safely.
repository: https://github.com/mab-go/xmind-mcp
connects: [2, 3, 5, 6, 8, 13]
---

## problem

When I built it, there was no MCP server for XMind files; XMind has since published one of
its own. An XMind file is a zip archive around a JSON document, and it is easy to write one that
XMind opens without complaint but that is quietly broken: a summary recorded in only one
of the two places it belongs, a note without its formatted copy, a property the writer didn't
recognize and dropped. A server that lets an AI client edit maps has to get those details
right on every save.

## approach

Every write takes the same path. The server locks the file against its own other writes, reads the map into memory,
makes the change, and writes the result to a temporary file beside the original before
swapping it in, so a write that fails partway leaves the original untouched. Everything in
the archive other than the map itself is copied across byte for byte.

```typogram
+-------------+     +-------------+     +-------------+
|  lock file  +---->|  read map   +---->| change map  |
+-------------+     +-------------+     +------+------+
                                               |
                                               v
+-------------+     +-------------+     +-------------+
|   unlock    |<----+   swap in   |<----+ write copy  |
+-------------+     +-------------+     +-------------+
```

_Until the swap, the original file is untouched, so a write that fails partway changes
nothing._

The map is read through a codec that keeps properties it doesn't recognize and writes them back unchanged. Where a field it must understand holds something unexpected, the server
refuses to save rather than risk losing data. The rules of XMind's format, such as writing
a summary in both places, are encoded once and tested against a map that uses every
feature the server supports.

## for the client

The server runs locally: the client starts it and talks to it over standard input and
output, and a change is on disk when the tool returns. It offers 27 tools, in four groups:
files and sheets, finding topics, changing topics, and utilities. Each tool declares
whether it only reads, whether it can destroy, and whether repeating it changes anything,
so a client can approve reads without asking and ask before a destructive edit. A map that
is open in XMind is best left alone, since the app may overwrite the change when it saves.

## connects to

It logs through [](/8/) and shares skills with [](/3/), adapted to it. [](/2/) and
[](/5/) share its shape: a local server in Go, one handler per tool, and errors the model can act on. Its diagram is drawn with [](/6/),
and its banner with [](/13/).
