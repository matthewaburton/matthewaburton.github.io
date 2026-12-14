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
disagree, it follows the table, calibrated against an existing open implementation, and every such choice is recorded with its reasons. In one place it
follows Bueno de Mesquita instead of the paper: what an actor expects from leaving a rival
alone comes from his own 1985 formula, which the paper quotes and then replaces.

## approach

The work is divided between the agent and the code. With the user, the agent sets the
question on a single scale with concrete ends, chooses how likely the status quo is to hold
and says why, names the actors with real leverage, and estimates each one's position,
capability and salience, with its reasoning shown, and a range for each estimate. The code
runs the rounds of bargaining, then runs them 200 times with every estimate drawn from its
range, and a set of scenarios tests how far the result moves when the estimates do. The
prediction is a range, not a point. Its confidence is the analyst's judgment, not a number
the model computes, but it starts from the share of the 200 runs that land inside the
range.

Beside the model's forecast, the report sets two benchmarks that skip the bargaining: the
starting median and the weighted mean. In a backtest on EU legislation, the bargaining
rounds did no better than the starting median, and when most of the runs never settle,
the report leads with it.

The result is a single-file report in five acts, from the situation to the prediction,
with every round, scenario and estimate on the page, so the prediction can be argued with
one estimate at a time. When the engine detects that a run has collapsed into a degenerate
result, it flags the run, and the report refuses to render it unless asked to.
