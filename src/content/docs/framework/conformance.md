---
title: "Conformance"
description: "Why the Java and Go frameworks are held to shared test files, what that lets a team do (move a service between languages, run mixed replicas), and how the files are written and compared."
sources:
  - "fw:conformance/README.md"
  - "fw:go/internal/conformance"
  - "fw:go/internal/conformance/shared-files.txt"
  - "fw:go/Makefile (go-sync-shared)"
---

The framework has two implementations, Java and Go, and they are meant to be **interchangeable**: a
Go service can take over a Java service's database, and the platform cannot tell which language wrote
a row. Two codebases written from one prose specification do not stay that way on their own. Each
author reads a sentence a little differently, a column ends up `NULL` in one and an empty string in
the other, a SQL statement gains a space, and the difference is found months later by a consumer of an
event, or by two replicas that both think they hold a lock.

So the framework does not rely on prose alone. **Conformance vectors** are shared test files: each
holds inputs and the exact output expected for them, and the tests of both implementations read the
same files. "The same rows, the same ids, the same configuration rules" is then a test that fails,
not a promise. This page explains what that guarantees for you and how the files work.

## What it means for a team using the framework

- **You can move a service from Java to Go (or back) without a data migration.** The outbox rows, the
  migration history in `fw_schema_history`, the lock tables, the ids and the per-client settings rows
  are checked to be the same, so the new implementation reads and writes the old one's database as it
  is.
- **You can run a Java replica and a Go replica side by side during the move.** They send the same lock
  statements to PostgreSQL and the same scripts to Redis, so they exclude each other correctly. They
  verify the platform's signed deliveries by the same rules, so a delivery accepted by one is accepted
  by the other.
- **The rest of the system does not notice.** The platform and the consumers of your events see the
  same outbox rows; API clients see the same error envelopes and, for the applications that check it,
  the same OpenAPI document; operators set the same environment variables, because configuration names
  and parsing are part of the vectors.
- **Where it does not apply.** A capability that exists in one language only has nothing to compare
  against yet ([Framework status](/framework/status/) lists them). Where the wording of an error message
  is not part of the contract, the vector records Java's text but does not compare it, so messages may
  be worded differently.

## Who writes them

A vector is an input and an expected output, kept in the `conformance/` directory at the root of the
framework repository. Both implementations read the same files.

The Java framework is the reference. Each Java module has a vector test that runs the Java code on
every input in its files and compares the result with the committed expected output. Run with
`-Dconformance.update=true`, the same test writes the file instead:

```
./mvnw -q verify -Dconformance.update=true     # rewrite every vector
git diff conformance/                          # review the change, then commit
```

The Go tests only compare. From the `go/` directory, `go test ./internal/conformance/` runs the
shared runner; other packages (for example `httpfw/spa`, `push`, `ui/i18n`) read their own vectors.
A Go mismatch therefore means Go is wrong, or the vector exposes a Java bug, which is fixed in Java
first.

Only one side writes, so that a fix in one language cannot quietly redefine the contract and leave the
other side tested against itself. A few vectors are exceptions and say so in the repository's
`conformance/README.md`: some are written by hand (push, partitions, the circuit breaker, feature-flag
evaluation) and the field-worker token cases are copied from the platform. Those are only compared,
by each implementation that has the capability.

```mermaid
flowchart LR
  J[Java module test] -- "-Dconformance.update=true" --> V[(conformance/*.json, sql, lua)]
  V -- compares --> JT[Java tests in CI]
  V -- compares --> GT[Go tests in CI]
```

The diagram shows the flow: a Java module's test in update mode writes the vector files, and from
then on the Java tests and the Go tests in CI both compare their output with those files.

Go cannot embed a file from outside its own module, so the SQL statements, Lua scripts and migrations
it sends are kept as copies inside the Go packages. The list is `go/internal/conformance/shared-files.txt`;
`make -C go go-sync-shared` refreshes the copies, and a test compares each copy with the shared file.

## Comparison rules

- JSON values (payloads, rows) are compared as parsed values. Key order and whitespace are free;
  values are exact. A JSON document carried inside a string (an event's `data`, an audit row's
  `operationData`) is parsed and compared the same way.
- Text files under `sql/` and `lua/` are compared as **exact bytes**, character for character
  including whitespace: they are the statements and scripts both implementations send to the server.
  They have no trailing newline.
- OpenAPI documents under `openapi/` are compared as exact bytes too, so a client generated from one
  implementation's document matches the other's.
- Generated values are pinned: vectors use fixed clocks and fixed ids. Where a value cannot be
  pinned, the vector says how it is checked.
- Newer vectors open with `description` (the setup and how to read each `expect`) and `howToRun`
  (what a runner in another language does with a case). Where Java's wording of an error is not part
  of the contract it is recorded as `messageJava` and is not compared.
- An allowed difference is recorded in the vector with a reason, so every difference between the
  implementations is deliberate and visible.

## What the vectors cover

| Directory | Covers |
|---|---|
| `tsid/` | TSID decoding, canonical encoding, prefixes, the millisecond layout |
| `config/` | environment names, value parsing, whole scenarios (sources in order, every problem, collisions) |
| `sql/locks/`, `lua/locks/`, `migrations/` | the lock statements and scripts, and the `fw_schema_history` rows a migration set writes |
| `sql/outbox/`, `outbox/` | the outbox `INSERT` and the rows stored for events, dispatch jobs, audit entries and `PUSH` rows |
| `usecase/` | runner scenarios: phase trace, result, events, audits, rows, conflicts and joined runs |
| `settings/` | per-client settings |
| `flags/` | feature-flag key rules and evaluation (written by hand; both languages run every case) |
| `partitions/` | partition names and bounds per interval and key, and the advisory lock key (written by hand for Go) |
| `ratelimit/` | GCRA decisions and the rate-limit middleware (the `429` envelope and headers) |
| `httpclient/` | the HTTP client's circuit breaker (written by hand) |
| `receivers/`, `flowcatalyst/` | the receiver signature gate, dispatch and scheduled-job endpoints, the context a handler receives, the `targetUrl` the sync sends |
| `http/`, `openapi/` | the SPA fallback; OpenAPI documents |
| `auth/`, `field/` | sign-in failure navigation; field access tokens and DPoP proofs |
| `admin/` | navigation, configuration and platform-read sections of the admin shell |
| `push/` | topics, tickets, the stream's exact bytes, replay and reset (written by hand for Go) |
| `i18n/` | catalog lookup, plurals, locale resolution |
| `objectstore/` | key rules |
| `measure/` | the ISO 4217 and unit tables, decimal arithmetic, every rounding mode, money allocation, unit conversions, packaging, pricing, error codes |

## Adding a vector

You need this only when you change the framework itself; an application built on it does not write
vectors.

1. Add the input to the file, or a new file, with a Java test that fills it.
2. Run the Java module's tests in update mode, review the output, and commit both.
3. Make the Go test pass. If the vector shows Go is wrong, fix Go; if it shows a Java bug, fix Java
   first and rewrite the vector.

Because the vectors are the shared truth, a behaviour change in the reference has to arrive as a
vector change in the same commit. That is how the two implementations stay interchangeable rather
than merely similar.

## Common mistakes

- **Editing an expected output by hand to make a test pass.** The output is what the Java code
  produces; change the code and rerun update mode, then read the diff before committing it.
- **Committing an update-mode run without reading `git diff conformance/`.** Update mode writes
  whatever Java now produces, including a bug. The review is the check.
- **Fixing a Go mismatch in Go when the vector is wrong.** If the vector records a Java bug, fix Java
  first and rewrite the vector; otherwise Go is tested against the bug.
- **Editing a Go copy of a shared SQL statement or script.** The copy is refreshed from the shared
  file and compared with it; change the shared file instead.

The normative description of each area is its [specification](/framework/specs/core/). The list of
vector files is also in the [conformance vectors reference](/reference/conformance-vectors/), and the
reasoning is recorded in the decision [Conformance vectors: Java writes, others
compare](/decisions/0049-conformance-java-writes-others-compare/).
