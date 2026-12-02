---
title: "Framework status"
description: "What is released, how to get it, what is built in each implementation, and the known gaps."
sources:
  - "fw:docs/guide/STATUS.md"
  - "fw:docs/handover.md"
  - "fw:docs/implementation-plan.md"
  - "fw:.github/workflows/publish.yml"
  - "fw:scripts/release-go.sh"
  - "fw:docs/contracts/go-build.md"
  - "fw: git tags v0.1.0 to v0.2.2, go/v0.1.0 to go/v0.4.4, go/flowcatalyst/v0.1.0 to go/flowcatalyst/v0.3.5, go/ui/v0.1.0 to go/ui/v0.6.0"
---

This page was checked against the framework repository's work of 2026-11-15 (the Java partition management and operators-only
admin features, on the branch `feat/java-partitions`); the version numbers below were refreshed from the release tags on 2026-12-02: the Java line is released as `v0.2.2` and the Go core as `go/v0.4.4`,
`go/ui/v0.6.0` and `go/flowcatalyst/v0.3.5`. The release tags and the code are the authority; the
framework repository's own status notes lag in places and this page does not copy them.

## Released

| Artifact | Version | Where it goes | How a release is cut |
|---|---|---|---|
| Java framework (every `framework-*` module, `framework-bom`, the checked-SQL Maven plugin) | **v0.2.2** | GitHub Packages, `https://maven.pkg.github.com/flowcatalyst/framework`, group `io.flowcatalyst.framework` | pushing a tag `vX.Y.Z` runs the `publish` workflow: it sets every module's version from the tag, builds and tests everything, then deploys with sources jars. A `workflow_dispatch` run builds and tests without publishing |
| Go core module `github.com/flowcatalyst/framework/go` | **go/v0.4.4** | the Go module proxy, from the tag in the framework repository | `scripts/release-go.sh` (`make -C go release-go`) tags `go/vX.Y.Z`; it refuses a dirty tree, a branch other than `main`, a `replace` directive, or a failing build or test run |
| Go server-rendered UI `github.com/flowcatalyst/framework/go/ui` | **go/ui/v0.6.0** | the Go module proxy | `scripts/release-go-ui.sh` |
| Go platform integration `github.com/flowcatalyst/framework/go/flowcatalyst` | **go/flowcatalyst/v0.3.5** | the Go module proxy | `scripts/release-go-flowcatalyst.sh` |

Use `v0.1.1` or later. **Do not use `v0.1.0`**: its upload is incomplete.
Java and Go are tagged separately and are not feature-identical (see below). The Java artifacts need a token with `read:packages`; see [Getting
started](/framework/getting-started/).

**Not released:**

- The UI packages `@flowcatalyst/ui` and `@flowcatalyst/api-runtime`: an application links them by
  path from a checkout of the repository.
- Rust and TypeScript: parked (owner decision, 2026-10-13). Rust has code for the foundation, the
  write path and object stores; TypeScript has a design only. Neither is documented here.
- The FlowCatalyst Java SDK that `framework-flowcatalyst` needs is published from 0.0.30 to the platform
  repository's GitHub Packages Maven registry (`https://maven.pkg.github.com/flowcatalyst/flowcatalyst`,
  not Maven Central); an earlier version is built from its tag in the platform repository. See [Getting started](/framework/getting-started/).

## What is built

Go has been the default framework for new applications since 2026-11-06 (owner decision); Java remains the reference and is kept at parity by name. The platform's `/ui` console is built on `go/ui` v0.6.0. Both implementations have the capabilities below unless a note says otherwise. Java is the reference;
a Go capability is built when it passes the same [conformance vectors](/framework/conformance/).

| Area | Java | Go |
|---|---|---|
| Modules, lifecycle, configuration, secrets, `Context`, health, background loops, metrics | Built | Built |
| PostgreSQL, Redis, migrations | Built | Built (`pool.login-timeout` is Java only, by decision) |
| Locks (memory, database, Redis) | Built | Built |
| Object stores (memory, folder for `local` and `test` only, S3) | Built | Built |
| Write path: use cases, optimistic locking, events and audit rows into the outbox, load phase, joining a caller's transaction | Built | Built |
| Checked SQL | Built (Maven plugin) | Built (`fw sql` tool, sqlc generation) |
| Per-client settings | Built | Built |
| Money, currency and units of measure | Built | Built |
| HTTP server, typed operations and OpenAPI 3.1, SPA serving, rate limiting, HTTP client | Built | Built |
| Sessions and login (backend-for-frontend, platform OIDC), admin shell and pages | Built | Built |
| Field-worker authentication (DPoP) | Built | Built |
| Push to clients, `postgres` and `redis` log drivers | Built | Built |
| Push `platform` driver (publishing through the platform's push gateway) and multi-application hosts | **Not built** | Built (in `go/v0.2.0`) |
| Platform integration: definition sync, dispatch and scheduled-job receivers | Built (`framework-flowcatalyst`) | Built (`go/flowcatalyst`, tagged) |
| Per-client secrets from the platform (`platform` secrets driver) | Built, tested against a fake platform | Built (in the `go/flowcatalyst` module) |
| `platform-config` admin section and page | Built | Not built |
| Partitioned tables (range partitions created ahead, retention, health check) and their operators-only admin section | Built (`framework-partitions` and `framework-partitions-admin`, from `v0.2.0`) | Built (`go/partitions`, in the core module from `go/v0.3.0`) |
| Operators-only admin sections and an operators-only admin area; the suggested admin role named or declined | Built (from `v0.2.0`) | Built |
| A role marked client-managed in definitions | Built | Built |
| Application's own copy of the server-rendered kit (`look.Look`) | **Not built** | Built |
| Server-rendered UI (JTE and Datastar) | Built (`framework-ui`), optional | Built (`go/ui`, templ and Datastar), optional |
| i18n for server-rendered pages | Built | Built |
| Browser end-to-end kit | Built | Built (orders suite runs on both) |

The primary front end for both is the shared Nuxt UI package; the server-rendered modules are
optional and secondary.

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
- **Cache, storage, metering and messaging** (the rest of the planned "M5" capabilities) are not
  started. Only per-client settings exist.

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
