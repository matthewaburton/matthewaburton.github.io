---
kind: project
number: 3
title: agent-skills
summary: Reusable skills for AI coding agents, copied into each project and adapted there, with a skill of its own that brings the good changes back.
repository: https://github.com/matthewaburton/agent-skills
connects: [1, 2, 4, 5, 6, 11]
---

## problem

A skill copied into a project soon changes to fit it. That is the point of copying, but an
improvement made in one project should still be able to reach the others.

## approach

Each skill is a folder holding a `SKILL.md`: a name and a description, then the procedure.
An agent sees only the name and description when it decides whether a skill applies, so
the description carries the phrases that should trigger it and the cases where it
shouldn't. Constraints are written as instructions, "Never…" or "Run…", because soft
phrasing reads as optional.

Skills are deployed by copying, not packaging: a project gets its own copy and owns it
from then on. Every so often, a maintenance skill finds the copies, infers which version
each began from, shows what each project changed, and sorts every change: an improvement
any project would want, something that fits only that project, a pattern worth
generalizing, a regression, or something already covered. Improvements come back rewritten from scratch, so nothing
specific to a project enters the shared versions. The first harvest was done by hand; the skill came after it.

```typogram
          +-------------------+
          |   shared skills   |
          +---+-----------+---+
              |           |
         copy v           ^ harvest, rewritten
              |           |
+-------------+-----------+--------------+
|  a copy in each project, adapted to it |
+----------------------------------------+
```

_Copies are expected to change; the harvest brings back the ideas, rewritten from scratch,
never the text._

The skills ask questions before work starts, write commit messages in Chris Beams' style,
explore a codebase before changing it, break work into a task list, review a plan before
it is carried out, and verify a change before calling it done.

## connects to

Copies of its skills live in [](/1/), [](/2/), [](/4/), [](/5/) and [](/11/). Its diagram is
drawn with [](/6/).
