---
title: "What the framework is"
description: "Build multi-tenant Go, Java, and Rust services that share one clean structure, one set of contracts, and one UI kit."
sources:
  - "fw:CLAUDE.md"
  - "fw:docs/framework-plumbing.md"
  - "fw:docs/implementation-plan.md"
  - "fw:docs/laravel-capability-inventory.md"
  - "fw:docs/contracts/"
  - "fw:docs/contracts/core.md"
  - "fw:docs/contracts/write-path.md"
  - "fw:conformance/README.md"
  - "fw:docs/handover.md (2026-11-06 ruling)"
  - "fw:go/go.mod (direct requirements at go/v0.8.0)"
  - "fw:go/httpfw/routes.go, router.go, serve.go"
  - "fw:go/metrics/expose.go"
  - "fw:go/auth (imports)"
  - "fw:go/config/load.go, sections.go"
  - "fw:conformance/config/config.json"
---

## Build services that feel like one system from day one

A growing business rarely runs one app — it runs orders, warehousing, invoicing, field operations,
and more, often built by different teams. The FlowCatalyst platform gives them shared sign-in,
permissions, event routing, and operations. The **application framework** is the matching half
inside each service: atomic use cases with transactional outbox and audit trails, tenant-scoped
`Context`, compile-time checked SQL, typed OpenAPI and MCP endpoints, signed webhook receivers,
distributed locks, background jobs, and a shared UI kit — implemented identically in **Go, Java 25,
and Rust**.

Instead of spending weeks rebuilding plumbing (and chasing subtle drift between services), every
new service starts with security, multi-tenancy, durability, and observability already wired —
freeing your team to focus on your domain.

### Best fit

The framework shines when you are building:

- **Business services running alongside FlowCatalyst** — publishing events, handling webhooks and
  scheduled jobs, and signing users in through the platform.
- **Domain-rich multi-tenant apps** — where every write needs business validation, an audit trail,
  and events other services can react to.
- **Teams pairing engineers with coding agents** — because every service shares the same small,
  predictable set of patterns.

Because the framework is purpose-built for FlowCatalyst services on PostgreSQL, every request
carries a customer context, every change goes through a use case, and configuration loads once at
startup. If you are building a standalone app that will never connect to FlowCatalyst, a
general-purpose framework is a better match.

### Designed for clarity — for humans and coding agents alike

A clean, predictable structure lets both engineers and coding agents move fast with confidence:

- **One way to do each thing.** Every data change is a **use case**, and static queries live in
  build-time [checked SQL](/framework/core/checked-sql/) `.sql` files. No ORM magic and no second
  way to save a record means one clear pattern to learn and review.
- **Explicit wiring.** Services declare their capabilities and wire dependencies linearly in plain
  code (`Declare -> Build` in Go, Java, and Rust). No reflection, no classpath scanning, and no
  hidden DI container.
- **Expected outcomes are values.** Use cases return sealed results (`Committed` or `Failed`), and
  locks return `Completed`, `NotAcquired`, or `Lost` — exhaustively checked at compile time.
- **Fast, clear startup checks.** Every configuration or wiring problem is reported together at
  startup, naming the module, key, and fix before the service accepts traffic.
- **Spec-first and conformance-tested.** Shared language-neutral
  [specifications](/framework/specs/core/) and [conformance tests](/framework/conformance/) keep
  Go, Java, and Rust behaving identically, with an injected clock for repeatable tests.

Run [`fw new`](/framework/new-service/) to scaffold a new Go, Java, or Rust service complete with
`AGENTS.md`, `CLAUDE.md`, and the framework's [coding-agent skills](/framework/coding-agents/).

## The ideas every page builds on

**Use cases and the outbox.** A use case is one business operation, such as "place an order". It
validates the command, checks that the caller may do it, loads what it needs, applies the rules and
returns a **plan**: the records to write and the events to publish. The framework then writes the
records, the events and an audit row in **one database transaction**. The events go into an
`outbox_messages` table in the application's own database, and the platform's outbox processor
delivers them from there. Because the event is committed with the change, a committed change always
has its event and a rolled-back one never leaks one. See [the write path](/framework/core/write-path/)
and [the transactional outbox](/concepts/outbox/).

**The `Context`.** Every request, job and use case runs with a `Context`: a plain value that says which
**client** (the tenant, the customer whose data this is) the work is for, which **principal** (the
person or service) is acting, with which permissions, and a correlation id that follows the work into
logs and events. It is passed as an argument, never read from a thread-local or a global, and it always
has a client. Repositories filter every query by that client, which is how one customer's data stays
invisible to another's. See [Context](/framework/core/context/).

**Configuration or code.** One test decides where a setting lives: could an application want several of
these, with different values? If yes, it is code: lock stores, secret stores, HTTP clients, rate
limiters and background loops are named and built in code, so the application has the same shape in
every environment. If it is one setting of the service or of a connection (a database URL, a pool
size, a drain time), it is configuration, declared with a default and checked at start-up, and every
value can be overridden by an environment variable. See [Configuration](/framework/core/config/).

**Platform or framework.** The platform takes only what must be shared or controlled centrally; the
rest belongs to the application, and the framework makes it direct to write. The section
[Platform or framework](#platform-or-framework-where-a-capability-lives) below has the full table.

## Conventions you will see in every service

These follow from the rules above, and you will meet them on every page:

- **Values are records** (Java) or plain structs passed by value (Go). No Lombok, no mutable beans.
- **Expected outcomes are sealed result types**, handled with an exhaustive `switch`. Exceptions (Java)
  and panics (Go) are for programming errors and infrastructure failure, not for "the order was already
  shipped".
- **No reflection, no annotation scanning and no classpath scanning** for wiring.
- **Blocking code.** Java runs it on virtual threads and has no reactive APIs; Go uses goroutines and
  `context.Context` for deadlines and cancellation.
- **Time comes from an injected clock** (`InstantSource` in Java, `fw.Clock` in Go), never
  `Instant.now()` or `time.Now()` in library code, so tests can set and move time.
- **Logging goes through SLF4J** in Java and `log/slog` in Go. The Java libraries bring no logging
  backend: your application chooses one (the [getting started](/framework/getting-started/) example
  uses `slf4j-simple`).
- **Nullness is checked at build time in the framework itself**: Java with JSpecify `@NullMarked`,
  Error Prone, NullAway and `framework-errorprone` (configured automatically by
  `framework-app-parent`), Go with `fwvet` and NilAway, and Rust through `Option<T>` and the compiler.
  See [Getting started](/framework/getting-started/#compile-time-nullness-and-guardrails-in-java).

## Three peer implementations of one set of contracts

No language is "the reference framework". **The written [specifications](/framework/specs/core/) and
the shared [conformance vectors](/framework/conformance/) are the authority**, and Go, Java and Rust
are equal, interchangeable peer implementations held to them.

| Implementation | Status & notes | Language and build |
|---|---|---|
| **Go** | Full implementation of the framework contracts; currently has the most internal use. Standard library first, linear Declare -> Build wiring, `fwvet` guardrails. | Go 1.27, modules under `github.com/flowcatalyst/framework/go` (`go/v0.8.0`) |
| **Java** | Full peer implementation of the same contracts. Linear `App.create` -> `Boot` wiring, Vert.x 5 on virtual threads, `framework-errorprone` guardrails, zero-Docker embedded PG 18. | Java 25, 12 consolidated Maven modules + `framework-bom` / `framework-app-parent` (`v0.7.0`) |
| **Rust** | Full peer implementation of the same contracts across 30 workspace crates (foundation, data, HTTP/OpenAPI, auth & field workers, platform integration, partitioned push, server-rendered UI & themes, tracing, data protection, MCP, long-running operations, client lifecycle). | Rust 1.98 (edition 2024), workspace crates `rust/crates/fw-*` (not yet published to crates.io) |
| TypeScript | **Parked.** Design only; nothing built. | — |

All three implementations are kept honest by the [conformance vectors](/framework/conformance/):
shared files of inputs and expected outputs that Go, Java and Rust test suites compare against. A
mismatch between any implementation and the committed vector fails CI until the implementation or the
contract is resolved.

Capability pages use synced **Go**, **Java**, and (for built Rust crates) **Rust** tabs. The choice
carries over between pages, and between this section and the platform SDK pages.

## Choosing Go, Java or Rust

All three languages are first-class peers governed by the same contracts. Choose the language that
best fits your team and service:

- **Go** currently has the most use internally, matches the language of `fc-server` and `fcdev`, and
  has the smallest dependency graph (`net/http`, `log/slog`, `encoding/json/v2`).
- **Java** is a full peer when your team and tooling are on the JVM, offering Java 25 virtual threads
  on Vert.x 5, `framework-app-parent` with Error Prone / NullAway / `framework-errorprone`, and
  zero-Docker embedded PostgreSQL 18 for tests and checked SQL.
- **Rust** is a full peer for teams building on Tokio, Axum, and `sqlx`, with compile-time typestate
  guardrails (`Valid`, `Authorized`, `Committed`), `#![deny(unsafe_code)]`, strict Clippy lints, and
  all 30 workspace crates passing the shared conformance vectors.

See [Framework status](/framework/status/) for the capability-by-capability matrix.

The choice is not permanent. Because Go, Java and Rust write the same rows, ids and framework tables,
a service in one language can take over another's database without a data migration, and replicas in
different languages share locks safely while you move.

## In Go, the standard library is most of the framework

The Go implementation is thin on purpose. Go's standard library already has an HTTP server and
client, structured logging, JSON, cryptography, cancellation and a test runner, and they are good.
The framework uses them directly. It does not put a web framework, a dependency-injection
container or its own abstractions in front of them, so most of the code in a service is ordinary Go
that any Go developer can already read.

| You write against | Which is | What the framework did not add |
|---|---|---|
| HTTP handlers | `net/http`. The server is `http.Server`. A raw handler is `func(w http.ResponseWriter, r *http.Request) error`, the standard signature with an error return; a [typed operation](/framework/web/typed-operations-and-openapi/) is a plain function over `context.Context` on top of it | A web framework or a third-party router. Routing is a small path trie inside the framework |
| Outbound HTTP | `net/http` | A client library |
| Logging | `log/slog` | A logging library |
| JSON | `encoding/json/v2` | A serialisation library |
| Sessions, token verification, DPoP proofs | `crypto/rsa`, `crypto/ecdsa`, `crypto/hmac`, `crypto/sha256`, `crypto/hkdf`, `crypto/aes` | A JOSE or OIDC library |
| Metrics | The Prometheus text format, written by the framework | A metrics client library |
| Deadlines and cancellation | `context` | |
| Migrations and static assets | `embed` and `io/fs` | |
| Tests | `testing`, against a real PostgreSQL | A test framework or a mocking library |

What is left over is a short list of drivers, each confined to the package that needs it. At
`go/v0.8.0` the core module has twelve direct requirements:

- **`pgx`**, the PostgreSQL driver. This is the one every service uses.
- **`go-redis`**, only in the Redis drivers (`redisfw`, `authredis`, `redislock`, `redisrl`, and
  push's Redis log).
- **The AWS SDK**, only in the S3 object store (`s3store`).
- **A YAML parser** for configuration, **`golang.org/x/sync`** for bounded concurrency, and **go-jet** for optional dynamic list queries (static checked SQL uses `sqlc`).
- Build and test tooling: an **embedded PostgreSQL** for tests, `lib/pq` for the SQL generator and
  `golang.org/x/tools` for the framework's static checks.

A service links only the packages it imports, so one that uses PostgreSQL for everything never
compiles the Redis or S3 code into its binary. The optional server-rendered UI is a separate
module (`go/ui`), which adds `templ`.

So what does the framework add? The parts the standard library has no opinion on: the start-up
lifecycle and module wiring, typed configuration, the use-case write path and the outbox, tenancy
in `Context`, typed operations that emit OpenAPI, sessions and login against the platform, locks,
partitioned tables and push. The standard library supplies the mechanisms. The framework supplies
the rules, and the [conformance vectors](/framework/conformance/) hold those rules equal across
Go, Java and Rust.

This has three practical effects:

- **There is little to learn.** A handler, a logger call and a test look like the ones in any Go
  program. The framework-specific surface is the write path and the wiring.
- **There is little to audit and upgrade.** Fewer dependencies means a smaller supply chain, and
  Go's compatibility promise covers most of what a service stands on.
- **Nothing is locked away.** Handlers work with `net/http/httptest` and with any middleware written
  for `net/http`.

## What it gives you

| Area | What you get | Pages |
|---|---|---|
| Foundation | Modules and a start-up lifecycle, typed configuration, secrets, a request-independent `Context` (client, principal, correlation id), health checks, background loops, metrics | [Core](/framework/core/modules-and-lifecycle/) |
| Data | PostgreSQL with migrations, Redis, leader and service locks with fencing tokens, object stores, partitioned tables, per-client settings, money and units of measure | [Database and Redis](/framework/core/database-and-redis/), [Locks](/framework/core/locks/), [Partitioned tables](/framework/core/partitions/) |
| Write path | One business operation is one use case: validate, authorise, execute, then state, events and audit rows are applied in one transaction, with the events going to the transactional outbox. Checked SQL keeps queries in `.sql` files and verified at build time | [Write path](/framework/core/write-path/), [Checked SQL](/framework/core/checked-sql/) |
| Web | An HTTP server, typed operations that produce an OpenAPI document, sessions and login against the platform, an admin shell, rate limiting, an HTTP client, push to browsers and devices | [Web](/framework/web/http/) |
| Platform integration | The application's own service account, sync of its definitions (event types, roles, subscriptions, scheduled jobs) and receivers for dispatch jobs and firings | [FlowCatalyst module](/framework/flowcatalyst/module/) |
| UI | Server-rendered pages (templ on Go, JTE on Java, `fw-ui` on Rust, all with Datastar) as the default, and a shared Nuxt UI package as the second option | [UI](/framework/ui/overview/) |

The platform's own `/ui` console is built on the framework's `go/ui` module (the platform requires `github.com/flowcatalyst/framework/go/ui` v0.10.0).

The platform side of these ideas is explained in [The transactional outbox](/concepts/outbox/),
[The write path](/concepts/write-path/) and [Dispatch jobs](/concepts/dispatch-jobs/). The framework
is the application-side implementation of them.

## Platform or framework: where a capability lives

One rule decides it: **the platform takes only what is genuinely shared or needs central control.**
That means a count every replica of every service must share, a credential or a reputation held once,
a public endpoint an outside provider calls, or a switch an operator needs in one place. Everything
else belongs to the application, and the framework's job is to make it direct to write.

Apply the rule before you ask for a platform feature or build a private one. A mail provider's
credentials and a sender's reputation are held once, so sending mail belongs to the platform, and an
application does not add its own SMTP client or provider SDK. A deadline on one of your records is
yours, so it is a dispatch job that your own use case writes with the change that needs it, not a
workflow engine.

| Capability | The platform does | The framework and the application do |
|---|---|---|
| Events, subscriptions, dispatch jobs, scheduled jobs | Ingest, fan-out, pools, rate limits, retries, ordering, the operator's actions | Write outbox rows in the use case's transaction; receive deliveries and firings |
| Timers | Hold a dispatch job until `scheduledFor`, expire it at `expiresAt` | Write the job with the change that needs it; decide what to do when it fires |
| Identity | Sign-in, tokens, roles, clients, field workers | Sessions, permission checks, the `Context` |
| Configuration and secrets | Per-client properties and secrets, encrypted, with an audited reveal | Declared settings, the `platform` secrets driver, per-client settings the application owns |
| Feature flags | The flag store and the operator's switches | Flags declared in code, evaluated from an explicit `Context` |
| Push to screens and devices | The gateway that holds the streams (optional) | Topics, rules and tickets; the push written with the change |
| Phone app updates | The Expo Updates server, signing, rollout and rollback | The app's update configuration and restart policy |
| Files | Nothing for applications | Object stores (memory, folder, S3) with signed URLs, streaming, listing and multipart uploads |
| Outbound mail (framework built; platform pending next release) | Providers and their credentials, sender identities, limits, repeat and loop protection, the suppression list, provider callbacks, the record of what was sent | Which mails exist, their wording and rendering, who receives one and when; a mail is an outbox row |
| Metering (framework built; platform pending next release) | The usage ledger, shared counters, quotas, usage statements | Meters declared in code; usage recorded with the change that caused it |

### Recent additions and remaining work

These capabilities were approved with their specifications written before code. The framework sides
are now built across Go (`go/v0.8.0`, `go/ui/v0.10.0`), Java (`v0.6.0`–`v0.7.0`) and Rust (workspace
crates); items that also require shared platform services note what is still pending on the platform
side. Where a capability is still pending, do not build a private substitute for it in an application.

| Capability | In short | State |
|---|---|---|
| Durable timers | `scheduledFor` and `expiresAt` on a dispatch job | Built in Go, Java and Rust |
| Tracing and logging | W3C trace context through HTTP, the database, the outbox, the platform and receivers; the framework's own OTLP exporter; failed and slow work and a share of the rest kept, and everything for a client an operator switches capturing on for; a log level setting, and the trace id and the context's fields on every log line. The platform is to pass the trace context through; it does not yet | Built in Go, Java and Rust: the tracing core (ids, wire format, the keep rule, the OTLP exporter), spans across framework modules, the trace context on outbox rows, the capture switch as a feature flag, and the trace id and context fields on log lines. Go only: guarded profiling endpoints, the log level and format settings. Not built: the platform's pass-through (so a delivery starts a new trace today). See [Tracing and logging](/framework/core/tracing-and-logging/) |
| [MCP tools for agents](/framework/web/mcp-tools/) | A typed operation named as a tool is served to an agent through the same validation, permission check, use case and audit record as an HTTP call; the agent signs in through the platform with a bearer token, as a service account of its own or for a person | Built in Go, Java and Rust. Tokens for one application's endpoint and self-registration of agent applications need platform work |
| [Long-running operations](/framework/core/long-running-operations/) | One standard, low-resource way to run multi-minute work (exports, imports, bulk updates) outside an HTTP request as short, checkpointed steps driven by dispatch jobs — with `202` + read/list/cancel routes, live SSE progress UI, durable deadlines, and a terminal `ended` event | Built in Go (`go/v0.8.0`, `go/ui/v0.10.0`), Java (`v0.7.0`), and Rust (`fw-longrun`, `fw-ui`), including server-rendered and Vue progress UI components |
| [Object stores](/framework/core/object-stores/): signed URLs and multipart uploads | Signed read and write URLs, multipart upload, streaming, listing | Built in Go, Java and Rust |
| Metering and billing | See the table above. The platform stops at the usage statement: no prices, no invoices | Built in Go (`go/v0.8.0`), Java (`v0.7.0`), and Rust (`fw-metering`); platform half built, pending next platform release |
| Outbound mail | See the table above. The local driver only writes a log line, for development and tests | Built in Go (`go/v0.8.0`), Java (`v0.7.0`), and Rust (`fw-mail`); platform half built, pending next platform release |
| [Client lifecycle](/framework/core/client-lifecycle/) | The clients an application serves as a registry; a gate for a client that is not served; hooks for onboarding, suspension and offboarding; the export, the purge and its proof | Built in Go (`go/v0.8.0`), Java (`v0.7.0`), and Rust (`fw-client-lifecycle`) |
| [Data protection](/framework/core/data-protection/) | A protected field is stored as ciphertext only its client's key opens; the plaintext lives in a type that cannot be printed, logged or serialised; a keyed hash finds a row by a protected value; destroying a client's key erases its values everywhere, backups included | Built in Go (`go/v0.8.0`), Java (`v0.7.0`), and Rust (`fw-protect`) |
| Application template (`fw new`) | A new Go, Java or Rust service wired the direct way, with instructions and skills for coding agents | Built for Go, Java and Rust (see [`fw new`](/framework/new-service/)); React Native app type not started |

Still not built: the React Native app type in `fw new`, migration management (`migrations.md`), and
the cache module.

Deliberately not planned: a query builder or an ORM (static queries are checked SQL; dynamic ones use
the small `Filter` helper or go-jet), a container, discovery or code generation by macro. Each would
add a second way to do something the framework already does one way, or hide wiring from the reader.

## What it deliberately leaves out

- **The domains.** Events, subscriptions, dispatch, scheduling and identity belong to the platform.
  The framework talks to them through the platform SDK.
- **Delivering the outbox.** The framework writes outbox rows; the platform's outbox processor
  delivers them. Without a platform, rows accumulate. The `outbox` health check goes down when the
  oldest undelivered row is older than the configured stale limit.
- **Other databases.** PostgreSQL only, though several named database instances may be configured.
  Use cases, the outbox and migrations are limited to the default instance.
- **Hot reload and external config stores.** Configuration is read once at start-up.
- **Per-service settings in a registry.** Service and connection settings are configuration;
  things that have many instances (lock stores, secret stores, HTTP clients, rate limiters) and
  their policies are code. See [Configuration](/framework/core/config/).

## Where to start

1. Read [Principles and design patterns](/framework/principles/) for the code architecture: building
   around use cases, choosing direct queries vs reference tables vs projections, why there is no ORM
   or query builder, and coordinating across services with process managers.
2. Read [Framework status](/framework/status/) to see what is released and what is still open.
3. Follow [Getting started](/framework/getting-started/) to depend on the framework and start the
   smallest application.
   If a coding agent works in your application's repository, copy the framework's
   [skills for coding agents](/framework/coding-agents/) into it first: they tell the agent which
   capability to use for a task and what never to do.
4. Build the [orders tutorial](/framework/tutorials/orders/). It is one small service that shows the
   use case, the outbox, the `Context` and optimistic locking working together, in both languages.
5. Read the [support tickets tutorial](/framework/tutorials/support-tickets/) for what a fuller service
   adds: receivers, definitions synced to the platform, per-client settings and a scheduled job.
6. Then read the capability pages in the order of the sidebar, starting with
   [Modules and lifecycle](/framework/core/modules-and-lifecycle/),
   [Configuration](/framework/core/config/), [Context](/framework/core/context/) and
   [the write path](/framework/core/write-path/), and read [Testing](/framework/testing/testing/)
   before you write your first test.

This section is the framework's documentation for application developers. The framework repository
keeps the normative contracts, which this site publishes as the [specifications](/framework/specs/core/).
