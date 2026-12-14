---
kind: project
number: 5
title: trello-mcp
summary: An unofficial MCP server, in Go, that gives AI clients access to Trello boards, lists and cards, so that an agent can keep a board up to date.
repository: https://github.com/mab-go/trello-mcp
connects: [1, 2, 3, 8, 13]
---

## problem

I couldn't find a Trello server with the features and the reliability I wanted. A board is
only useful while it is current, and an agent can keep it current if it can read and
change the board as a person would.

## approach

The design came first: the first commit held the specification and no code. The tools
followed in three tiers: the core card operations, then checklists and labels, then workflow, such as a
summary of a board, with its cards per list and what is overdue or due soon, in one call.

Every tool follows the same rules. A board named in the call is used, then the configured
default, and otherwise the error says so. The server can be limited to a list of boards,
which every tool respects. List and label names match regardless of case,
and a name that matches nothing brings back the names that exist. Moving a card is a tool
of its own, because a move to another board sets the board and the list together. Errors
say how to fix the call.

It uses no third-party Trello client: a thin layer over Go's own HTTP client asks for just
the fields each tool needs, and answers are plain JSON. The tools are tested
against a stand-in for Trello, and an agent-run smoke test exercises every one against real
boards.

## connects to

It logs through [](/8/), shares the shape of [](/1/) and [](/2/), and shares skills with
[](/3/). Its banner is drawn with [](/13/).
