---
kind: project
number: 4
title: golem
summary: "An experiment in which an AI plays Minecraft as a co-op survival partner: a Go agent that perceives, thinks, acts and remembers, and plays through a bot in the game."
repository: https://github.com/mab-go/golem
connects: [1, 2, 3, 8]
---

## question

A program that plays Minecraft is usually a controller built for a task. golem asks what
happens when an AI is given a lasting identity in a world it can explore, reason about,
change and remember, and plays alongside a person rather than for them.

## approach

Two processes, with a hard line between them. A Go agent runs the loop of perceiving,
thinking, acting and remembering, and is the only part that talks to Claude. A Node
sidecar drives a bot in the game through Mineflayer and knows nothing of the AI; the two
share only a gRPC contract.

The AI perceives the world as a text adventure. Each turn it reads a recap of its memory,
a description of what is around it, and what has happened since its last turn, and it can
take a screenshot to see what it is looking at. It acts through tools in tiers: single
moves; the verbs a player would use, such as crafting a wooden pickaxe; long tasks, such
as gathering a stack of stone, that run in the background and report progress, so they
don't hold its attention; and read-only questions about its surroundings, for planning.

Different work goes to different models. A fast, inexpensive model reads the game's
events every few seconds and decides whether anything warrants waking the main one, which
keeps the cost down while nothing is happening, and a deeper model is on call for
strategy. Between sessions, its journal, its goals, and what it has learned about the
world and the people in it stay on disk. A terminal console shows its chat, its log and
what it is thinking.

## status

golem is an experiment, built to try an idea rather than to become a product, and it is set
aside for now. Its own instructions to Claude say it has bugs and cast Claude as
co-developer and tester as well as partner. It is an independent, unofficial project: not
an official Minecraft product, and not approved by or associated with Mojang or Microsoft.

## connects to

It follows the conventions of [](/1/) and [](/2/), shares skills with [](/3/), and logs
through [](/8/), whose README takes its example from golem's events.
