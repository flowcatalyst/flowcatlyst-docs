---
title: "Framework status"
description: "What is released, how to get it, what is built in each implementation, and the known gaps."
sources:
  - "fw:docs/STATUS.md"
  - "fw:docs/handover.md"
  - "fw:docs/implementation-plan.md"
  - "fw:.github/workflows/publish.yml"
  - "fw:scripts/release-go.sh"
  - "fw:docs/contracts/go-build.md"
  - "fw: git tags v0.1.0 to v0.3.0, go/v0.1.0 to go/v0.6.0, go/flowcatalyst/v0.1.0 to go/flowcatalyst/v0.4.0, go/ui/v0.1.0 to go/ui/v0.7.0, go/ui/fwui/v0.1.0, go/fwcli/v0.1.0"
---

This page summarises the latest released versions of the Go and Java frameworks, which capabilities
are built in each implementation, and the current known limits.

## Released

| Artifact | Latest release | Where it is published |
|---|---|---|
| Java framework (`framework-*` modules, `framework-bom`, checked-SQL Maven plugin) | **v0.3.0** | GitHub Packages (`https://maven.pkg.github.com/flowcatalyst/framework`, group `io.flowcatalyst.framework`) |
| Go core module (`github.com/flowcatalyst/framework/go`) | **go/v0.6.0** | Go module proxy |
| Go server-rendered UI (`github.com/flowcatalyst/framework/go/ui`) | **go/ui/v0.7.0** | Go module proxy |
| Go platform integration (`github.com/flowcatalyst/framework/go/flowcatalyst`) | **go/flowcatalyst/v0.4.0** | Go module proxy |
| Go server-rendered UI wiring (`github.com/flowcatalyst/framework/go/ui/fwui`) | **go/ui/fwui/v0.1.0** | Go module proxy |
| `fw`, the application template (`github.com/flowcatalyst/framework/go/fwcli`) | **go/fwcli/v0.1.0** | Go module proxy |

Use Java `v0.1.1` or later (**do not use `v0.1.0`**: its upload is incomplete). Java and Go are
tagged separately and are not feature-identical (see below). Java artifacts require a GitHub token
with `read:packages`; see [Getting started](/framework/getting-started/).

**Not published to registries:**

- The Nuxt UI packages (`@flowcatalyst/ui`, `@flowcatalyst/api-runtime`, `@flowcatalyst/push`): link
  by path from a checkout of the framework repository.
- Rust and TypeScript: **parked**. Neither is released or documented here.
- The FlowCatalyst Java SDK required by `framework-flowcatalyst` is published to the platform
  repository's GitHub Packages Maven registry (`https://maven.pkg.github.com/flowcatalyst/flowcatalyst`,
  not Maven Central). See [Getting started](/framework/getting-started/).

## What is built

Go is the default framework for new applications; Java remains the reference implementation and is
kept at parity by name. The platform's `/ui` console is built on `go/ui` v0.6.0. Both implementations
include the capabilities below unless noted otherwise.

| Area | Java | Go |
|---|---|---|
| Modules, lifecycle, configuration, secrets, `Context`, health, background loops, metrics | Built | Built |
| PostgreSQL, Redis, migrations | Built | Built (`pool.login-timeout` is Java only) |
| Locks (memory, database, Redis) and funnels | Built | Built |
| Object stores (memory, folder for `local` and `test` only, S3) | Built | Built |
| [Object stores](/framework/core/object-stores/): signed URLs, streaming, listing by prefix, multipart uploads | **Not built** | Built (unreleased; not yet run against live AWS) |
| Write path: use cases, optimistic locking, events and audit rows into the outbox, load phase, joining a caller's transaction | Built | Built |
| Checked SQL | Built (Maven plugin) | Built (`sqlfw` tool, `sqlc` + optional `go-jet`) |
| Per-client settings | Built | Built |
| [Feature flags](/framework/core/feature-flags/) (memory, database, Redis, platform) | Built (unreleased) | Built (unreleased) |
| [Durable timers](/framework/core/events-and-outbox/#durable-timers): a dispatch job held until `scheduledFor` and bounded by `expiresAt` | **Not built** | Built (unreleased) |
| [Tracing and logging](/framework/core/tracing-and-logging/): spans, OTLP exporter, log fields, `tracing-capture` flag, profiling | Built (unreleased; without push trace context, log settings, or profiling) | Built (unreleased; platform trace pass-through pending) |
| [MCP tools for agents](/framework/web/mcp-tools/): typed operations as tools over bearer auth with rate limiting | **Not built** | Built (unreleased; per-app token and self-registration need platform work) |
| [Long-running operations](/framework/core/long-running-operations/): a run record, bounded resumable steps on a dispatch endpoint of its own, `202` and a read route, cancel, time limit, progress pushes, an end event, a repair loop for lost jobs, a local driver for local and test | **Not built** | Built 2026-12-03, not yet in a release; no UI progress component |
| [Data protection](/framework/core/data-protection/): field-level encryption with a key per client, a value type that cannot be logged, equality search by a keyed hash, key rotation, erasure by destroying a key | **Not built** | Built 2026-12-03, not yet in a release; not yet run against a live platform |
| Money, currency and units of measure | Built | Built |
| HTTP server, typed operations and OpenAPI 3.1, SPA serving, rate limiting, concurrency limits, HTTP client + circuit breakers | Built | Built |
| Sessions and login (backend-for-frontend, platform OIDC), admin shell and pages | Built | Built |
| Field-worker authentication (DPoP) | Built | Built |
| Push to clients, `postgres` and `redis` log drivers | Built | Built |
| Push `platform` driver (publishing through the platform's push gateway) and multi-application hosts | **Not built** | Built (from `go/v0.2.0`) |
| Platform integration: definition sync, dispatch and scheduled-job receivers | Built (`framework-flowcatalyst`) | Built (`go/flowcatalyst`, tagged) |
| Per-client secrets from the platform (`platform` secrets driver) | Built, tested against a fake platform | Built (in `go/flowcatalyst`) |
| `platform-config` admin section and page | Built | Not built |
| Partitioned tables (range partitions created ahead, retention, health check) and operators-only admin section | Built (`framework-partitions`, `framework-partitions-admin`, from `v0.2.0`) | Built (`go/partitions`, from `go/v0.3.0`) |
| Operators-only admin sections and operators-only admin area | Built (from `v0.2.0`) | Built |
| Client-managed roles in definitions | Built | Built |
| Application's own copy of the server-rendered kit (`look.Look`) | **Not built** | Built |
| Server-rendered UI (JTE and Datastar) | Built (`framework-ui`), optional | Built (`go/ui`, templ and Datastar), optional |
| i18n for server-rendered pages | Built | Built |
| Browser end-to-end kit | Built | Built (orders suite runs on both) |

Server-rendered pages (JTE on Java, templ on Go, both with Datastar) are the default front end for
both; the shared Nuxt UI package is the second option. Either is a module an application chooses. See
[Framework UI](/framework/ui/overview/).

## In progress and open

- **Java push parity.** The Java push module has the `postgres` and `redis` drivers. The `platform`
  driver, the `PUSH` outbox row writer and multi-application hosts are built in Go only; Java is the
  reference but is behind here. See [Push](/framework/web/push/).
- **Per-client secrets from the platform** have not been run against a real platform. The admin section for them is Java only.
- **Not verified against a real platform and real browsers in every combination.** The tickets
  trial service ran against a local platform in Go. A second replica and browsers other than
  Chromium have not been exercised for the end-to-end kit.
- **Sessions keep no platform token.** A signed-in person's roles and permissions are those at
  sign-in; a role change or deactivation takes effect at the next sign-in, at most the absolute
  session timeout (default 8 hours) later. A revalidation option is planned.
- **The platform must be reachable at the issuer URL.** `auth.issuer` is both the browser-facing URL
  and the one the application calls; a separate internal URL is not supported.
- **Planned capabilities.** See the roadmap table on [What the framework is](/framework/#what-is-planned):
  durable timers, tracing and logging, the object-store additions and data protection are built in Go
  and Java; MCP tools for agents (with tokens issued for the endpoint) and long-running operations
  are built in Go and Java; the framework's halves of metering, outbound mail and document links are
  built in Go and Java, and the platform's halves are built but not yet in a platform release; the
  client lifecycle is built in Go and Java; the application template is built for Go services (see
  [Start a service with fw new](/framework/new-service/)). The Go modules are released as
  `go/v0.6.0`, `go/ui/v0.7.0`, `go/flowcatalyst/v0.4.0` and `go/ui/fwui/v0.1.0`, and `fw` as
  `go/fwcli/v0.1.0`.
- **Cache** is not started.

## Things to know

- Receivers are at-least-once. A dispatch handler can run twice for one job; make it idempotent
  (`DispatchDelivery.once` helps). See [Receivers](/framework/flowcatalyst/receivers/).
- The framework does not deliver the outbox. The platform's outbox processor does.
- PostgreSQL only. Redis is standalone only, and the Redis lock driver is not Redlock.
- Configuration is read once at start-up. There are no external config stores and no hot reload.
- The HTTP layer has no TLS termination, HTTP/2, WebSockets, multipart or compression. CORS is off
  unless `http.cors.allowed-origins` is set, and never allows credentials.
- Sessions over plain HTTP are allowed only when `APP_ENV` is `local` or `test`; start-up fails
  otherwise.
- Checked SQL needs Docker (or an empty database) to generate and, where the project binds it, to check.
- Definition validation is stricter than the platform's: lowercase segments and six-field cron.

## Where the specifications and the code differ

The [specifications](/framework/specs/core/) are written before the code and can lag it. The pages
of this section were checked against the code. The known differences are recorded in the
framework repository's status notes, chiefly: the Java push module follows the Go build's contract
text with Java's names; `Datastar.stream` takes a callback in the Java code; and a few
server-rendered UI details settled in the build. Where a capability page and a specification differ,
the page is right.
