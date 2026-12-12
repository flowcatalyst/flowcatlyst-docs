---
title: "Framework status"
description: "What is released, how to get it, what is built in each implementation, and the known gaps."
sources:
  - "fw:docs/STATUS.md"
  - "fw:docs/handover.md"
  - "fw:docs/implementation-plan.md"
  - "fw:.github/workflows/publish.yml"
  - "fw:scripts/release-go.sh"
  - "fw:scripts/release-rust.sh"
  - "fw:docs/contracts/go-build.md"
  - "fw:docs/contracts/rust-build.md"
  - "fw: git tags v0.1.0 to v0.7.0, go/v0.1.0 to go/v0.8.1, go/flowcatalyst/v0.1.0 to go/flowcatalyst/v0.6.0, go/ui/v0.1.0 to go/ui/v0.10.0, go/ui/fwui/v0.1.0 to go/ui/fwui/v0.4.0, go/fwcli/v0.1.0 to go/fwcli/v0.5.0, rust-v0.1.0"
  - "fw:rust/Cargo.toml"
---

This page summarises the latest released versions of the Go, Java and Rust frameworks, which
capabilities are built in each peer implementation, and the current known limits.

## Released

| Artifact | Latest release | Where it is published |
|---|---|---|
| Java framework (12 consolidated Maven modules, `framework-bom`, optional `framework-app-parent`, `framework-testing`, `framework-errorprone`, checked-SQL Maven plugin) | **v0.13.0** | GitHub Packages (`https://maven.pkg.github.com/flowcatalyst/framework`, group `io.flowcatalyst.framework`) |
| Go core module (`github.com/flowcatalyst/framework/go`) | **go/v0.13.1** | Go module proxy |
| Go server-rendered UI (`github.com/flowcatalyst/framework/go/ui`) | **go/ui/v0.11.0** | Go module proxy |
| Go platform integration (`github.com/flowcatalyst/framework/go/flowcatalyst`) | **go/flowcatalyst/v0.10.0** | Go module proxy |
| Go server-rendered UI wiring (`github.com/flowcatalyst/framework/go/ui/fwui`) | **go/ui/fwui/v0.5.0** | Go module proxy |
| `fw`, the application template and skills CLI (`github.com/flowcatalyst/framework/go/fwcli`) | **go/fwcli/v0.10.0** | Go module proxy (scaffolds Go, Java and Rust services via `fw new [--lang go\|java\|rust]`) |
| Rust framework crates (32 workspace crates `rust/crates/fw-*`, plus `cargo-fw`) | **rust-v0.6.0** | Git tags `rust-vX.Y.Z` on `https://github.com/flowcatalyst/framework` (not on crates.io) |

Use Java `v0.1.1` or later (**do not use `v0.1.0`**: its upload is incomplete). From `v0.4.0`, Java
uses 12 consolidated Maven modules, Vert.x 5 on virtual threads (Jetty removed), the linear
`App.create` -> `Boot` -> `Running<T>` API, `framework-testing` as a plain test JAR, and embedded
PostgreSQL 18 (zero Docker required). Java and Go are tagged separately and are not feature-identical
(see below). Java artifacts require a GitHub token with `read:packages`; see
[Getting started](/framework/getting-started/).

**Not published to registries:**

- The Nuxt UI packages (`@flowcatalyst/ui`, `@flowcatalyst/api-runtime`, `@flowcatalyst/push`): link
  by path from a checkout of the framework repository.
- Rust framework crates (`rust/crates/fw-*`): released by git tag (**`rust-v0.6.0`**) on
  `https://github.com/flowcatalyst/framework` rather than crates.io (`publish = false` stays on
  every crate by design; depend via `git = "https://github.com/flowcatalyst/framework", tag = "rust-v0.6.0"`,
  or use `[patch."https://github.com/flowcatalyst/framework"]` for a local checkout). See
  [the Rust build contract](/framework/specs/rust-build/).
- TypeScript: **parked** (design only; nothing built).
- The FlowCatalyst Java SDK required by `framework-flowcatalyst` is published to the platform
  repository's GitHub Packages Maven registry (`https://maven.pkg.github.com/flowcatalyst/flowcatalyst`,
  not Maven Central). See [Getting started](/framework/getting-started/).

## What is built

No language is "the reference framework": the written contracts and shared conformance vectors are the
authority, and **Go, Java and Rust are equal peer implementations** held to them. Go currently has the
most use internally (and the platform's `/ui` console is built on `go/ui`). Rust is at full
capability parity across all 30 workspace crates — covering foundation, data, HTTP/OpenAPI, auth &
field workers, FlowCatalyst platform integration, partitioned push, server-rendered UI with design
tokens & themes, tracing, data protection, MCP tools, long-running operations, client lifecycle,
`fw new --lang rust`, and all 17 coding-agent skills.

| Area | Go (`go/v0.13.1`) | Java (`v0.13.0`) | Rust (`rust-v0.6.0`, 32 crates) |
|---|---|---|---|
| Linear Declare -> Build lifecycle, configuration, secrets, `Context`, health, background loops, metrics | Built (`go/fw`, `go/config`, `go/secrets`) | Built (`framework-core`) | Built (`fw-core`, `fw-secrets`) |
| Compile-time guardrails | Built (`fwvet`: 6 `go vet` analyzers + NilAway) | Built (`framework-errorprone`: 5 Error Prone checkers + `@CheckReturnValue` + NullAway via `framework-app-parent`) | Built (`deny(unsafe_code)` + strict Clippy lints + typestate `Valid`/`Authorized`/`Committed`) |
| PostgreSQL, Redis, migrations | Built (`pool.login-timeout` is Java only) | Built (`framework-data`) | Built (`fw-db` on `sqlx`, `fw-redis`) |
| Locks (memory, database, Redis) and funnels | Built | Built (`framework-core`, `framework-data`) | Built (`fw-locks`: memory, `postgres`, `redis`) |
| Object stores (memory, folder for `local` and `test` only, S3) | Built (with signed URLs, streaming, listing, multipart) | Built (`framework-core`, `framework-http`, `framework-objectstore-s3`; with signed URLs, streaming, listing, multipart) | Built (`fw-objectstore`: memory, folder, S3; signed URLs, streaming, listing, multipart, `routes`) |
| Write path: use cases, optimistic locking, events and audit rows into the outbox, load phase, joining a caller's transaction | Built | Built (`framework-data`) | Built (`fw-usecase`: `UseCases`, `Plan`, `OutboxModule`, `OutboxWriter`, `DispatchJob`, `ModuleStep`) |
| Checked SQL | Built (`sqlfw` tool, `sqlc` + optional `go-jet`) | Built (`framework-sql`, `framework-sql-maven-plugin`; Zonky embedded PostgreSQL 18, no Docker) | Built (`sqlx` compile-time macros + `.sqlx/` + `cargo fw sql prepare\|check` + `PgTimestamptz`/`PgDate`) |
| Per-client settings | Built | Built (`framework-data`) | Built (`fw-client-settings`) |
| [Feature flags](/framework/core/feature-flags/) (memory, database, Redis, platform) | Built | Built (`framework-core`, `framework-data`, `framework-http`, `framework-flowcatalyst`) | Built (`fw-flags`, `fw-admin`, `fw-flowcatalyst`) |
| [Durable timers](/framework/core/events-and-outbox/#durable-timers): a dispatch job held until `scheduledFor` and bounded by `expiresAt` | Built | Built (`framework-data`) | Built (`fw-usecase`: `scheduled_for`, `expires_at`) |
| [Tracing and logging](/framework/core/tracing-and-logging/): spans, OTLP exporter, log fields, `tracing-capture` flag | Built (platform trace pass-through pending) | Built (`framework-core`, optional `framework-logging-logback`; without push trace context, log settings, or profiling) | Built (`fw-trace`: W3C `traceparent`, task-local spans, `OtlpHttpExporter`, `log_fields`, `TRACING_CAPTURE_KEY`) |
| [MCP tools for agents](/framework/web/mcp-tools/): typed operations as tools over bearer auth with rate limiting | Built | Built (`framework-http`) | Built (`fw-mcp`: `McpTool::for_operation`, `McpServer`, RFC 8707) |
| [Long-running operations](/framework/core/long-running-operations/): run record, bounded resumable steps, `202` and read/cancel routes, progress pushes, end event, repair loop, UI progress component | Built (`go/longrun`, `go/flowcatalyst`, `go/ui/fwui`) | Built (`framework-data`, `framework-flowcatalyst`, `framework-ui`) | Built (`fw-longrun`, `fw-ui` long-run component) |
| [Durable workflows](/framework/core/workflows/): explicit state machines (`TxState`, `ExternalState`, `WaitState`), typed signals, timeouts & loops, deterministic Mermaid diagrams synced as platform `Process` definitions, repair loop, admin UI & live milestone stepper | Built (`go/workflow`, `go/workflow/workflowadmin`, `go/flowcatalyst`, `go/ui/fwui`, `adminui`, `fwvet` `workflowdet`) | Built (`framework-data`, `framework-flowcatalyst` — supports both standard services and standalone **JVM Functions** via `Workflows.forFunction` + `WorkflowSink.direct`) | Built (`fw-workflow`) |
| [Process Managers](/framework/core/process-managers/): event-driven state machines, dynamic multi-key correlation, out-of-order `DEFER_IF_MISSING`, join barriers, Scenarios with per-client flow overrides & safe draining, deterministic Mermaid `stateDiagram-v2` + choreography | Built (`go/process`, `go/flowcatalyst` `ProcessManagerClient` + `DeclareProcessManagers`; platform coordinator & Console Runs/Scenarios in `flowcatalyst-go`) | Built (`framework-flowcatalyst` `ProcessManagerSpec`, `ProcessDecision`, `toDescribeEntryJson` for JVM Functions on the ingestor runner) | Built (`fw-process`) |
| [Data protection](/framework/core/data-protection/): field-level encryption with a key per client, unloggable value type, blind index, key rotation, cryptographic erasure | Built (`go/protect`) | Built (`framework-core`) | Built (`fw-protect`: `ProtectedField`, `ProtectedValue`, `Protector`) |
| Metering, outbound mail, document links, [client lifecycle](/framework/core/client-lifecycle/) | Built (`go/metering`, `go/mail`, `go/doclinks`, `go/clientlifecycle`, `go/flowcatalyst`) | Built (`framework-data`, `framework-flowcatalyst`) | Built (`fw-metering`, `fw-mail`, `fw-doclinks`, `fw-client-lifecycle`) |
| Money, currency and units of measure | Built (`go/measure`) | Built (`framework-core`) | Built (`fw-measure`) |
| HTTP server, typed operations and OpenAPI 3.1, SPA serving, rate limiting, concurrency limits, HTTP client + circuit breakers | Built | Built (`framework-http`, Vert.x 5 + virtual threads; `RedisRateLimiter` in `framework-data`) | Built (`fw-http` on Axum, `fw-openapi-derive`, `fw-ratelimit`, `fw-httpclient`) |
| Sessions and login (backend-for-frontend, platform OIDC), admin shell and pages | Built | Built (`framework-http`, `framework-data`) | Built (`fw-auth`, `fw-admin`, `fw-flowcatalyst`) |
| Field-worker authentication (DPoP) | Built | Built (`framework-http`, `framework-data`) | Built (`fw-auth`: RFC 9449 ES256 DPoP) |
| Push to clients, `postgres` (partitioned) and `redis` log drivers | Built | Built (`framework-data`) | Built (`fw-push`: partitioned `PostgresPushLog`, `RedisPushLog`, `PushHub::watch` with `on_open`, Ed25519 tickets) |
| Push `platform` driver (publishing through the platform's push gateway) and multi-application hosts | Built | **Not built** | **Not built** |
| Platform integration: definition sync, dispatch and scheduled-job receivers; a delivery's [context data](/framework/flowcatalyst/receivers/#context-data) (2026-12-10) | Built (`go/flowcatalyst`) | Built (`framework-flowcatalyst`) | Built (`fw-flowcatalyst`: 13-category `sync`, `SyncCommand`, `register_sync_on_boot`, receivers) |
| Per-client secrets from the platform (`platform` secrets driver) | Built (`go/flowcatalyst`) | Built (`framework-flowcatalyst`) | Built (`fw-flowcatalyst`) |
| `platform-config` admin section and page | Not built | Built | Not built |
| Partitioned tables (range partitions created ahead, retention, health check) and operators-only admin section | Built (`go/partitions`) | Built (`framework-data`) | Built (`fw-partitions`, `fw-admin`) |
| Operators-only admin sections and operators-only admin area | Built | Built | Built (`fw-admin`) |
| Client-managed roles in definitions | Built | Built | Built (`fw-flowcatalyst`) |
| Application's own copy of the server-rendered kit (`look.Look`) | Built | **Not built** | **Not built** |
| Server-rendered UI (templ / JTE / Rust `fw-ui` and Datastar) with design tokens & per-client themes | Built (`go/ui`, `go/ui/fwui`), optional | Built (`framework-ui`), optional | Built (`fw-ui`: 100 components / 382 fixtures, Datastar SSE, 164 design tokens & themes, `PushLive`), optional |
| i18n for server-rendered pages | Built (`go/ui/i18n`) | Built (`framework-ui`) | Built (`fw-i18n`) |
| Service scaffolding (`fw new`) and coding-agent skills | Built (`fw new`, `go/fwcli/v0.10.0`; 17 skills) | Built (`fw new --lang java`, `go/fwcli/v0.10.0`; 17 skills) | Built (`fw new --lang rust`, `go/fwcli/v0.10.0`; 17 skills) |
| Test fixtures & browser end-to-end kit | Built (`go/fwtest`; zero Docker) | Built (`framework-testing` plain JAR; zero Docker) | Built (`fw-test`: per-test PostgreSQL 18 + Redis via URL or Testcontainers) |

Server-rendered pages (templ on Go, JTE on Java, `fw-ui` on Rust, all with Datastar) are the default
front end; the shared Nuxt UI package is the second option. Either is a choice an application makes.
See [Framework UI](/framework/ui/overview/).

## In progress and open

- **Push `platform` driver parity.** Go, Java and Rust all have the partitioned `postgres` and `redis`
  push log drivers. The `platform` driver, the `PUSH` outbox row writer and multi-application hosts
  are built in Go only so far. See [Push](/framework/web/push/).
- **Rust distribution and remaining parity items.** All 30 Rust crates (`rust/crates/fw-*`) and
  `cargo-fw` are released by git tag (`rust-v0.1.0`, consumed via
  `git = "https://github.com/flowcatalyst/framework", tag = "rust-v0.1.0"`, not crates.io).
  Remaining Rust differences: pre-built server-rendered admin page builders (`adminui`) and the
  `push.driver=platform` / `PlatformFlags` drivers remain Go/Java-only for now.
- **Per-client secrets from the platform** have not been run against a real platform. The admin section for them is Java only.
- **Not verified against a real platform and real browsers in every combination.** The tickets
  trial service ran against a local platform in Go. A second replica and browsers other than
  Chromium have not been exercised for the end-to-end kit.
- **Sessions keep no platform token.** A signed-in person's roles and permissions are those at
  sign-in; a role change or deactivation takes effect at the next sign-in, at most the absolute
  session timeout (default 8 hours) later. A revalidation option is planned.
- **The platform must be reachable at the issuer URL.** `auth.issuer` is both the browser-facing URL
  and the one the application calls; a separate internal URL is not supported.
- **Platform halves of newer capabilities.** The framework's halves of metering, outbound mail, and
  document links are built in Go (`go/v0.8.1`, `go/flowcatalyst/v0.6.0`), Java (`v0.7.0`), and Rust
  (`rust-v0.1.0`: `fw-metering`, `fw-mail`, `fw-doclinks`); the platform's halves are built in the
  platform repository and ship with the next platform release.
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
- Checked SQL needs no Docker in Java (`framework-sql-maven-plugin` uses Zonky embedded PostgreSQL 18
  automatically) or Go (`sqlfw` uses embedded PostgreSQL 18 with `sqlc`).
- Definition validation is stricter than the platform's: lowercase segments and six-field cron.

## Where the specifications and the code differ

The [specifications](/framework/specs/core/) are written before the code and can lag it. The pages
of this section were checked against the code. The known differences are recorded in the
framework repository's status notes, chiefly: Java `v0.4.0` replaced the older `AppBuilder`/`Module`
graph with linear `App.create`/`Declarer`/`Boot`/`Running<T>` assembly and consolidated its Maven
artifacts into 12 modules on Vert.x 5; the Java push module follows the Go build's contract text with
Java's names; `Datastar.stream` takes a callback in the Java code; and a few server-rendered UI
details settled in the build. Where a capability page and a specification differ, the page is right.
