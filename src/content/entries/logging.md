---
kind: project
number: 8
title: mab-go/logging
summary: Structured logging for Go on the standard library's slog, with typed events that give each kind of record a stable name to filter on, and no dependencies.
repository: https://github.com/mab-go/logging
documentation: https://pkg.go.dev/github.com/mab-go/logging
connects: [1, 2, 4, 5]
---

## problem

Written as a sentence, a record such as "cycle 7 failed: connection refused" reads well and
searches badly: its values are buried in the wording, and finding every failed cycle means
guessing how each message was phrased. Structured logging writes each value to a named field
of its own, so a program can find every record about cycle 7, or every refused connection,
without parsing a sentence.

A log message that nobody had to name is easy to write and hard to use. Giving each record a
named event makes the developer decide what the system should report; if a message has no
event worth naming, it shouldn't be logged. A named event also stays the same when the
message is reworded, so records can be filtered and counted by it, and a test can check that
an important one was logged.

## approach

The library is built on the standard library's slog, with no other dependencies. Each
package declares its events as constants. An event passed first is lifted into a
structured `event` field, and on its own it serves as the message:

```go
const eventWake logging.Event = "agent.wake"

log.Info(eventWake)
// msg=agent.wake event=agent.wake

log.Info(eventWake, "cycle %d", 7)
// msg="cycle 7" event=agent.wake

log.WithField("cycle", 7).Info(eventWake)
// msg=agent.wake cycle=7 event=agent.wake
```

The second call buries the cycle number in the message; the third gives it a field of its
own, which a program can filter on. A logger given a field writes it on every record, and a
logger carried in a context takes its fields, such as a request ID, deep into the call stack.

Calls keep the familiar shape of logrus, with Fatal and Panic added to slog as levels of their own, but a nil error adds nothing rather than `error=<nil>`. Output is `key=value` text or JSON, or
goes to any slog handler. A subpackage writes the formats AWS Lambda reads, and takes the
format and level from Lambda's own settings, so changing them needs no code.

The core package's tests cover every statement, and Fatal and Panic are tested without
ending the test run. The oldest Go release it supports is tested in CI, not only declared.

## connects to

[](/1/), [](/2/), [](/4/) and [](/5/) log through it, each in place of a copy of its own, and
its README takes its example from golem's events.
