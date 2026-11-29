---
kind: project
number: 7
title: The Predictioneer's Game skill
summary: An agent skill that runs a published reconstruction of Bruce Bueno de Mesquita's expected utility model on a strategic question with several actors, and renders a report in which every estimate is visible and open to challenge.
repository: https://github.com/matthewaburton/predictioneers-game-skill
---

## the model

The Predictioneer's Game skill implements the expected utility model Bruce Bueno de
Mesquita describes in _The Predictioneer's Game_ (2009). Each actor in a dispute has a
position on a single scale, a capability and a salience, and the model plays out rounds of
offers between them to predict where the issue settles. His own implementation isn't
public, so the skill follows the reconstruction Scholz, Calbert and Smith published in 2011. Its engine reproduces the trajectory in that paper's table of results to within a
few tenths of a point on a hundred-point scale. Where the paper's text and its table
disagree, it follows the table, calibrated against an existing open implementation, and every such choice is recorded with its reasons.

## approach

The work is divided between the agent and the code. With the user, the agent sets the
question on a single scale with concrete ends, chooses how likely the status quo is to hold
and says why, names the actors with real leverage, and estimates each one's position,
capability and salience, with its reasoning shown. The code runs the rounds of bargaining,
and a set of scenarios tests how far the result moves when the estimates do. The
prediction is a range, not a point, and its confidence is the analyst's judgment, not a
number the model computes.

The result is a single-file report in five acts, from the situation to the prediction,
with every round, scenario and estimate on the page, so the prediction can be argued with
one estimate at a time. When the engine detects that a run has collapsed into a degenerate
result, it flags the run, and the report refuses to render it unless asked to.
