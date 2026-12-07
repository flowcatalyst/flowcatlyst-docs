---
title: Status and maturity
description: What is built, in preview, parked or planned across the platform, SDKs, libraries and frameworks, and how each is distributed. Dated 2026-11-12.
sources:
  - "go:docs/releasing.md"
  - "go: git tags (fcdev, typescript-sdk, laravel-sdk, java-sdk, go-sdk, ingestor, clients/fn-go, fn-ts-sdk, field-*)"
  - "go:.github/workflows/"
  - "go:docs/push-gateway-spec.md (Build status)"
  - "go:docs/function-runtime-decision-2026-10-25.md"
  - "go:docs/function-stability-contract.md"
  - "go:docs/published/60-functions.md"
  - "go:docs/published/80-ingestion.md"
  - "go:internal/functions/"
  - "go:ingestor/README.md"
  - "go:clients/*/README.md"
  - "go:clients/*/VERSION"
  - "fw:docs/STATUS.md"
  - "fw: git tags (v0.1.x to v0.7.0, go/v0.8.0, go/flowcatalyst/v0.6.0, go/ui/v0.10.0, go/ui/fwui/v0.3.0, go/fwcli/v0.4.0)"
---

:::note[Dated 2026-12-05]
This page records the state of each part, checked against the code, the release tags and the release
workflows. Everything is pre-1.0: version numbers starting with `0.` make no compatibility promise
beyond what the [wire contract](/concepts/api-surfaces/) guarantees for the platform's HTTP API. The
platform, SDK and field lines were refreshed on 2 December 2026 (including the removal of the older
single-page console, MySQL/SQLite outbox support in `fcdev outbox` and `fc-server`, and parking
wasmtime); the application-framework lines below were refreshed on **7 December 2026** (Java
`v0.7.0`, `go/v0.8.0`, `go/ui/v0.10.0`, `go/flowcatalyst/v0.6.0`, `go/ui/fwui/v0.3.0` and
`go/fwcli/v0.4.0`).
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
| `fcdev` | **Built** | GitHub Releases of `flowcatalyst/flowcatalyst` (tag `fcdev/v0.36.0`), install scripts for macOS, Linux and Windows, `fcdev upgrade` | Linux archives are signed with cosign; macOS and Windows archives are not code-signed |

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
| Ingestor runtime (Java 25, Apache Camel) | **Built** | GitHub Release `ingestor/vX.Y.Z` (runtime jar with a SHA-256 checksum) and the container image `ghcr.io/flowcatalyst/ingestor` | v0.3.0; `fcdev` downloads the released jar unless it finds a locally built one |
| Push module, app-hosted (framework, Go and Java; PostgreSQL and Redis log drivers) | **Built** | With the frameworks | |
| Push gateway in `fc-server` | **Preview** | Part of `fc-server` (`FC_PUSH_ENABLED`) | Built: subscribing, streams, ticket verification, authentication (session, bearer, field tokens with their application's topics only, single-use device proofs), revocation, CORS, per-application limits and pause, publishing from applications (outbox `PUSH` rows with instant wake-up, `POST /api/push/batch`), rules and ticket-key sync, the console's Push pages, `PUSH` rows in the Go, TypeScript, PHP, Java and Rust SDKs, the Go framework's `push.driver=platform`. **Not built yet:** the Java framework's platform driver, portal users as subscribers, a snapshot cursor from the gateway; not yet deployed or load-tested as a separate service |

## Platform SDKs

| SDK | Status | Distribution | Latest |
|---|---|---|---|
| Go | **Built** | Go module `github.com/flowcatalyst/go-sdk` (on the Go module proxy) | v0.7.0 |
| TypeScript | **Built** | Tags on the public repository `flowcatalyst/typescript-sdk`, built `dist/` included | v0.29.0 |
| PHP / Laravel | **Built** | Tags on the public repository `flowcatalyst/laravel-sdk` | v0.27.0 |
| Java | **Built** | GitHub Packages (`https://maven.pkg.github.com/flowcatalyst/flowcatalyst`), artifact `io.flowcatalyst:flowcatalyst-sdk`; versions before 0.0.30 exist only as `java-sdk/vX.Y.Z` tags | v0.0.38 |
| Rust | **Preview** | Not published (`publish = false`) | 0.1.0, untagged |
| Python | **Preview** | Not published; first milestone (an async client) only | untagged |

:::caution
On 2026-11-10 neither `@flowcatalyst/sdk` (npm) nor `flowcatalyst/laravel-sdk` (Packagist) could
be found in the public registries. Install them from their GitHub repositories by tag until a
registry release is confirmed.
:::

## Function SDKs

| SDK | Status | Distribution | Latest |
|---|---|---|---|
| Go (`clients/fn-go`) | **Built** | Go module `github.com/flowcatalyst/flowcatalyst/clients/fn-go`, tags `clients/fn-go/vX.Y.Z` | v0.5.0 |
| TypeScript (`@flowcatalyst/fn`) | **Built** | Tags on the public repository `flowcatalyst/fn-ts-sdk`; not on npm (the package is still marked private) | v0.7.0 |
| Rust (`flowcatalyst-fn`) | **Built**, not released | Use from a checkout | 0.0.0, untagged |
| Java (function API) | **Built**, not released | Ships with the ingestor runtime | |

## Field libraries

| Library | Status | Distribution | Latest |
|---|---|---|---|
| `@flowcatalyst/field-js` | **Built** | Install from git: `github:flowcatalyst/field-js#vX.Y.Z` | v0.6.0 |
| `@flowcatalyst/field-react-native` | **Built** | Install from git: `github:flowcatalyst/field-react-native#vX.Y.Z` | v0.7.0 |
| `field-android` (`io.flowcatalyst:field-android`) | **Built** | GitHub Packages (`https://maven.pkg.github.com/flowcatalyst/flowcatalyst`) | v0.7.0 |
| `clients/field-ios` (Swift package; modules `FlowCatalystFieldCore` and `FlowCatalystField`) | **Preview** | Released as 0.5.0 to `flowcatalyst/field-ios` (Swift Package Manager). Tested in CI (Linux, macOS and an iOS build) and run on the iOS simulator; not run on a physical device | none |

## Application frameworks and UI

| Part | Status | Distribution | Latest |
|---|---|---|---|
| Java framework | **Built** (pre-release) | GitHub Packages, `https://maven.pkg.github.com/flowcatalyst/framework`; import `framework-bom` or inherit `framework-app-parent` | v0.7.0 (12 consolidated Maven modules + `framework-testing` plain JAR; Vert.x 5; linear `App.create` -> `Boot` API; Error Prone guardrails). Do not use v0.1.0 (partly uploaded) or v0.1.3 (its publish failed) |
| Go framework | **Built** (pre-release) | Go module `github.com/flowcatalyst/framework/go` | go/v0.8.0; `go/flowcatalyst` is v0.6.0; `fw` CLI (`go/fwcli`) is v0.4.0 (supports Go and Java via `fw new --lang java`) |
| Go server-rendered UI (`go/ui`, `go/ui/fwui`) | **Built** | Go modules `github.com/flowcatalyst/framework/go/ui` and `github.com/flowcatalyst/framework/go/ui/fwui` | go/ui/v0.10.0; go/ui/fwui/v0.3.0 |
| Java server-rendered UI (`framework-ui`, JTE) | **Built** | With the Java framework (`v0.7.0`) | |
| `@flowcatalyst/ui`, `@flowcatalyst/api-runtime` and `@flowcatalyst/push` | **Built** | Not published; link by path from a checkout of the framework repository | `@flowcatalyst/push` is the push reader core (the field libraries carry copies of it); `@flowcatalyst/ui/push` keeps lists and records current over push |
| Rust framework (`fw-core`, `fw-db`, `fw-redis`, `fw-locks`, `fw-objectstore`, `fw-usecase`, `fw-test`) | **Preview** | Not yet published to crates.io (use from workspace checkout `rust/crates/*`) | Active peer implementation alongside Go and Java. Foundation, PostgreSQL & migrations, Redis, locks, object stores, write path/outbox, and test kit are built and conformance-tested; HTTP, UI, and FlowCatalyst integration crates are still ahead |
| TypeScript framework | **Parked** (2026-10-13) | | Design only; nothing built |

Planned for the frameworks and, where they need a shared service, the platform (owner rulings,
3 December 2026; nothing below is released): durable timers on dispatch jobs (**built in Go**, the
platform already holds and expires such jobs), tracing, presigned and multipart object-store
uploads, long-running operations, metering and billing, outbound mail sent by the platform with
central limits, tenant lifecycle, data protection and an application template that includes a React
Native app type. The table and the rule for what belongs to the platform are on
[What the framework is](/framework/#platform-or-framework-where-a-capability-lives).

Within the frameworks, some capabilities are uneven between Java and Go (for example, per-client
secrets from the platform exist only in Java so far). The framework's own
[status page](/framework/status/) tracks this capability by capability.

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
