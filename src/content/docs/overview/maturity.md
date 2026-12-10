---
title: Status and maturity
description: Current release versions and status across the FlowCatalyst platform, SDKs, libraries, and frameworks.
sources:
  - "go:docs/releasing.md"
  - "go: git tags (fcdev, typescript-sdk, laravel-sdk, java-sdk, go-sdk, rust-sdk, ingestor, ingestor-api, clients/fn-go, fn-ts-sdk, field-*)"
  - "go:.github/workflows/"
  - "go:docs/push-gateway-spec.md (Build status)"
  - "notes:spikes/function-runtime-decision-2026-10-25.md"
  - "go:docs/function-stability-contract.md"
  - "go:docs/published/60-functions.md"
  - "go:docs/published/80-ingestion.md"
  - "go:internal/functions/"
  - "go:ingestor/README.md"
  - "go:clients/*/README.md"
  - "go:clients/*/VERSION"
  - "fw:docs/STATUS.md"
  - "fw: git tags (v0.1.x to v0.10.3, go/v0.10.3, go/flowcatalyst/v0.8.2, go/ui/v0.10.0, go/ui/fwui/v0.4.0, go/fwcli/v0.7.2, rust-v0.3.1)"
---

:::note[Updated 2026-12-10]
Checked against the live release tags and CI workflows. Everything is actively shipping pre-1.0,
with HTTP API compatibility guarded by the [wire contract](/concepts/api-surfaces/). Latest
releases as of **10 December 2026**: platform (`fcdev/v0.44.1`, `ingestor/v0.6.1`, `ingestor-api/v1.3.1`), SDKs
(`go-sdk v0.13.0`, `typescript-sdk v0.35.0`, `laravel-sdk v0.33.0`, `java-sdk v0.5.0`,
`rust-sdk v0.3.0`), function SDKs (`clients/fn-go v0.6.0`, `fn-ts-sdk v0.8.0`), field libraries (`field-ios v0.5.0`), and application frameworks (Java `v0.10.3`,
`go/v0.10.3`, `go/flowcatalyst/v0.8.2`, `go/ui/v0.10.0`, `go/ui/fwui/v0.4.0`, `go/fwcli/v0.7.2`,
and Rust `rust-v0.3.1` across all 30 workspace crates).
:::

**Status values**

| Status | Meaning |
|---|---|
| **Built** | Implemented and covered by tests in its repository. |
| **Preview** | Partly built, or built but not yet released for general use. Expect changes. |
| **Parked** | Work stopped by decision. What exists stays in the repository but is not maintained toward a release. |
| **Planned** | Decided or designed, not built. |

## Platform

| Part | Status | Distribution | Notes |
|---|---|---|---|
| `fc-server`: API, identity, messaging pipeline (stream processor, dispatch scheduler, router, outbox processor, scheduled jobs) | **Built** | Container image `ghcr.io/flowcatalyst/fc-server` (multi-arch, tagged with each `fcdev` release version and `latest`), or build from the platform repository's `Dockerfile` | First published with v0.17.0 |
| Queue backends: SQS FIFO, NATS JetStream, PostgreSQL | **Built** | Part of `fc-server` | The PostgreSQL queue is what `fcdev` uses |
| High availability (Redis leader election) | **Built** | Part of `fc-server` | `FC_STANDBY_ENABLED` |
| Identity: OAuth 2.0 / OIDC provider, federation, TOTP, email PIN, passkeys | **Built** | Part of `fc-server` | |
| Portal identities and portal apps | **Built** | Part of `fc-server` | |
| Field-worker identity (PINs, badges, device-bound tokens, impersonation) | **Built** | Part of `fc-server` | |
| Console at `/ui` (server-rendered, templ and Datastar) | **Built** | Part of `fc-server` | The only console. The older single-page console was removed; its old URLs redirect to `/ui` |
| Platform configuration and encrypted secrets | **Built** | Part of `fc-server` | |
| External secret references (`aws-sm://`, `aws-ps://`) | **Built** | Part of `fc-server` | AWS only; off unless `FC_SECRET_REFERENCE_ALLOW` is set |
| Definition export and import (JSON) | **Built** | Console | |
| MCP server (read only, 12 tools) | **Built** | Part of `fc-server` and `fcdev mcp` | |
| `fcdev` | **Built** | GitHub Releases of `flowcatalyst/flowcatalyst` (tag `fcdev/v0.44.1`), install scripts for macOS, Linux and Windows, `fcdev upgrade` | Linux archives are signed with cosign; macOS and Windows archives are not code-signed |

## Functions

| Part | Status | Distribution | Notes |
|---|---|---|---|
| Function runner, WebAssembly (Go, Rust) and JavaScript (TypeScript) | **Built** | Part of `fc-server` (`FC_FUNCTIONS_ENABLED`) and `fcdev` | Runs on the wazero engine everywhere today |
| Java functions in the ingestor runtime | **Built** | Ships with the ingestor runtime | Public routes, per-function metrics and a readiness check are not built for Java functions |
| Function trace logs (runner and Java functions) | **Built** | Part of the platform and runtimes | |
| wasmtime engine for deployed runners | **Parked** | | Amended 2026-11-17: deployed runners stay on wazero. If it is taken up, it is a separate Rust-only runner behind the same contract; nothing is built |
| workerd (V8) engine for JavaScript functions that need it | **Planned** | | Added only when a function declares it needs it |
| Function stability contract | **Preview** | Document | Its "in force" statements describe the code today. Its "proposed" items (a describe-document version, a JavaScript-environment number, declaring each function SDK 1.0, the support window, `requires.ops`) are not built and await a decision |

## Ingestion and push

| Part | Status | Distribution | Notes |
|---|---|---|---|
| Ingestion, platform side (definitions, versions, sets, leases, runtime API, console pages) | **Built** | Part of `fc-server`, behind `FC_INGESTION_ENABLED` | |
| Ingestion traces | **Built** | Platform and ingestor runtime | |
| Ingestor runtime (Java 25, Apache Camel) | **Built** | GitHub Release `ingestor/vX.Y.Z` (runtime jar with a SHA-256 checksum) and the container image `ghcr.io/flowcatalyst/ingestor` | v0.6.1; `fcdev` downloads the released jar unless it finds a locally built one |
| Ingestor API (`ingestor-contract`, `ingestor-extension`, `function-api`: what Java functions and runtime extensions compile against) | **Built** | Git tag `ingestor-api/vX.Y.Z`; nothing is published, a build installs the API from the tag | v1.3.1; released only when the API changes, separately from the runtime |
| Push module, app-hosted (framework, Go, Java and Rust; PostgreSQL and Redis log drivers) | **Built** | With the frameworks | |
| Push gateway in `fc-server` | **Preview** | Part of `fc-server` (`FC_PUSH_ENABLED`) | Built: subscribing, streams, ticket verification, authentication (session, bearer, field tokens with their application's topics only, single-use device proofs), revocation, CORS, per-application limits and pause, publishing from applications (outbox `PUSH` rows with instant wake-up, `POST /api/push/batch`), rules and ticket-key sync, the console's Push pages, `PUSH` rows in the Go, TypeScript, PHP, Java and Rust SDKs, the Go framework's `push.driver=platform`. **Not built yet:** the Java framework's platform driver, portal users as subscribers, a snapshot cursor from the gateway; not yet deployed or load-tested as a separate service |

## Platform SDKs

| SDK | Status | Distribution | Latest |
|---|---|---|---|
| Go | **Built** | Go module `github.com/flowcatalyst/go-sdk` (on the Go module proxy) | v0.13.0 |
| TypeScript | **Built** | Tags on the public repository `flowcatalyst/typescript-sdk`, built `dist/` included | v0.35.0 |
| PHP / Laravel | **Built** | Tags on the public repository `flowcatalyst/laravel-sdk` | v0.33.0 |
| Java | **Built** | GitHub Packages (`https://maven.pkg.github.com/flowcatalyst/flowcatalyst`), artifact `io.flowcatalyst:flowcatalyst-sdk`; versions before 0.0.30 exist only as `java-sdk/vX.Y.Z` tags | v0.5.0 |
| Rust | **Preview** | Git tag `rust-sdk/v0.3.0` (not published to crates.io; `publish = false`): `flowcatalyst-sdk = { git = "https://github.com/flowcatalyst/flowcatalyst", tag = "rust-sdk/v0.3.0" }` | 0.3.0 |
| Python | **Preview** | Not published; first milestone (an async client) only | untagged |

:::caution
On 2026-11-10 neither `@flowcatalyst/sdk` (npm) nor `flowcatalyst/laravel-sdk` (Packagist) could
be found in the public registries. Install them from their GitHub repositories by tag until a
registry release is confirmed.
:::

## Function SDKs

| SDK | Status | Distribution | Latest |
|---|---|---|---|
| Go (`clients/fn-go`) | **Built** | Go module `github.com/flowcatalyst/flowcatalyst/clients/fn-go`, tags `clients/fn-go/vX.Y.Z` | v0.6.0 |
| TypeScript (`@flowcatalyst/fn`) | **Built** | Tags on the public repository `flowcatalyst/fn-ts-sdk`; not on npm (the package is still marked private) | v0.8.0 |
| Rust (`flowcatalyst-fn`) | **Built**, not released | Use from a checkout | 0.0.0, untagged |
| Java (function API, `function-api`) | **Built** | Part of the ingestor API, tag `ingestor-api/vX.Y.Z` (a function build installs it from the tag; not on a registry) | v1.3.1 |

## Field libraries

| Library | Status | Distribution | Latest |
|---|---|---|---|
| `@flowcatalyst/field-js` | **Built** | Install from git: `github:flowcatalyst/field-js#vX.Y.Z` | v0.6.0 |
| `@flowcatalyst/field-react-native` | **Built** | Install from git: `github:flowcatalyst/field-react-native#vX.Y.Z` | v0.7.0 |
| `field-android` (`io.flowcatalyst:field-android`) | **Built** | GitHub Packages (`https://maven.pkg.github.com/flowcatalyst/flowcatalyst`) | v0.7.0 |
| `clients/field-ios` (Swift package; modules `FlowCatalystFieldCore` and `FlowCatalystField`) | **Preview** | Released as 0.5.0 to `flowcatalyst/field-ios` (Swift Package Manager). Tested in CI (Linux, macOS and an iOS build) and run on the iOS simulator; not run on a physical device | v0.5.0 |

## Application frameworks and UI

| Part | Status | Distribution | Latest |
|---|---|---|---|
| Java framework | **Built** (pre-release) | GitHub Packages, `https://maven.pkg.github.com/flowcatalyst/framework`; import `framework-bom` or inherit `framework-app-parent` | v0.10.3 (13 Maven modules + `framework-testing` plain JAR; Vert.x 5; linear `App.create` -> `Boot` API; Error Prone guardrails; `flowcatalyst-sdk` `0.5.0`). Do not use v0.1.0 (partly uploaded) or v0.1.3 (its publish failed) |
| Go framework | **Built** (pre-release) | Go module `github.com/flowcatalyst/framework/go` | go/v0.10.3; `go/flowcatalyst` is v0.8.2 (`go-sdk` v0.13.0); `fw` CLI (`go/fwcli`) is v0.7.2 (supports Go, Java and Rust via `fw new --lang`) |
| Go server-rendered UI (`go/ui`, `go/ui/fwui`) | **Built** | Go modules `github.com/flowcatalyst/framework/go/ui` and `github.com/flowcatalyst/framework/go/ui/fwui` | go/ui/v0.10.0; go/ui/fwui/v0.4.0 |
| Java server-rendered UI (`framework-ui`, JTE) | **Built** | With the Java framework (`v0.10.3`) | |
| `@flowcatalyst/ui`, `@flowcatalyst/api-runtime` and `@flowcatalyst/push` | **Built** | Not published; link by path from a checkout of the framework repository | `@flowcatalyst/push` is the push reader core (the field libraries carry copies of it); `@flowcatalyst/ui/push` keeps lists and records current over push |
| Rust framework (30 workspace crates `rust/crates/fw-*`, plus `cargo-fw`) | **Built** (pre-release) | Git tags `rust-vX.Y.Z` on `https://github.com/flowcatalyst/framework` (not on crates.io; depend via `git = "https://github.com/flowcatalyst/framework", tag = "rust-v0.3.1"`) | `rust-v0.3.1` — full peer capability parity across R0–R7 alongside Go and Java: foundation, PostgreSQL & migrations, Redis, locks, object stores, write path/outbox, HTTP/OpenAPI, auth & field workers, FlowCatalyst integration (13-category `sync` + `flowcatalyst.sync.on-boot`), partitioned push, server-rendered UI & themes, tracing, data protection, MCP, long-running operations, client lifecycle, metering, mail, doclinks, checked SQL in `fw new --lang rust`, and all 17 coding-agent skills |
| TypeScript framework | **Parked** (2026-10-13) | | Design only; nothing built |

**Still planned or pending platform release** for the frameworks (everything else from the 3 December
2026 rulings — durable timers, tracing, signed and multipart object-store uploads, MCP tools,
long-running operations, client lifecycle, data protection, and the framework halves of metering,
outbound mail and document links — is now built across Go, Java and Rust):

- **Platform halves pending next platform release:** outbound mail delivery and limits, metering
  ledger and usage statements, platform-side trace context pass-through, and application-scoped MCP
  tokens / agent registration.
- **Not yet built in the frameworks:** the React Native app type in `fw new`, migration management
  (`migrations.md`), and the cache module.

The rule for what belongs to the platform versus the framework is on
[What the framework is](/framework/#platform-or-framework-where-a-capability-lives).

Within the frameworks, a few edges still differ by language (for example, the `platform-config`
admin section is Java-only, while `push.driver=platform` and multi-application push hosts are
Go-only so far; per-client secrets via the `platform` secrets driver are built in Go, Java and
Rust). The framework's own [status page](/framework/status/) tracks this capability by capability.

## Known gaps worth knowing before you adopt

- **MySQL and MariaDB outbox relays are new.** `fcdev outbox` reads PostgreSQL or MySQL 8.0+ / MariaDB
  10.6+, and `fc-server` reads PostgreSQL, MySQL, MongoDB or SQLite (`FC_OUTBOX_BACKEND`). The MySQL
  path has had far less use than PostgreSQL.
- **The push gateway has not yet run as a separate deployed service**; it is built and tested, with a load and isolation test still to come (see above).

## To be confirmed

These could not be settled from the repositories alone:

- the intended registry channel for the TypeScript and Laravel SDKs (their READMEs show
  `npm install` and `composer require`, but neither package is in the public registry);
- when the Rust SDK, the Rust function SDK, the Python SDK and the UI packages will be published;
- the owner's ruling on the proposed parts of the function stability contract.
