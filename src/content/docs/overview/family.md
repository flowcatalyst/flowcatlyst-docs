---
title: The FlowCatalyst family
description: The platform, fcdev, the SDKs, the function SDKs, the field libraries, the application frameworks and the UI packages, and which to use when.
sources:
  - "go:README.md"
  - "go:docs/releasing.md"
  - "go:pkg/fcsdk/README.md"
  - "go:clients/typescript-sdk/README.md"
  - "go:clients/laravel-sdk/README.md"
  - "go:clients/java-sdk/README.md"
  - "go:clients/rust-sdk/README.md"
  - "go:clients/python-sdk/README.md"
  - "go:clients/fn-go/README.md"
  - "go:clients/fn-ts/README.md"
  - "go:clients/fn-rust/README.md"
  - "go:clients/field-js/README.md"
  - "go:clients/field-react-native/README.md"
  - "go:clients/field-android/README.md"
  - "go:clients/field-ios/README.md"
  - "go:ingestor/README.md"
  - "go:docs/published/60-functions.md"
  - "fw:docs/STATUS.md"
  - "fw:ui/README.md"
---

FlowCatalyst is a platform plus the libraries that let applications use it. They all speak the
same wire contract, so you can mix them: a Laravel application and a Go service can publish to,
and receive from, the same platform. Versions and distribution channels are on
[Status and maturity](/overview/maturity/).

```mermaid
flowchart TB
  subgraph platform["The platform"]
    server["fc-server"]
    ingestor["Ingestor runtime (Java)"]
    fcdev["fcdev (local)"]
  end
  subgraph appside["Inside your applications"]
    sdks["Platform SDKs<br/>Go, Java, TypeScript, PHP, Rust, Python"]
    fw["Application frameworks<br/>Go, Java, Rust"]
    fnsdk["Function SDKs<br/>Go, Rust, TypeScript, Java"]
    field["Field libraries<br/>web, React Native, Android, iOS"]
    ui["UI packages"]
  end
  fw --> sdks
  sdks --> server
  fnsdk --> server
  field --> server
  ui --> fw
  fcdev -. "runs everything locally" .- server
  ingestor --> server
```

## The platform

| Part | What it is |
|---|---|
| **`fc-server`** | The production server: one Go binary with every subsystem behind an environment toggle. See [Components at a glance](/overview/components/). |
| **Ingestor runtime** | The Java and Apache Camel process that reads ingestion sources and hosts Java functions. Optional: without it, no ingestions run. |
| **`fcdev`** | The local development binary for macOS, Linux and Windows. It runs the whole platform in one process on an embedded PostgreSQL, with no Docker. It also carries the developer commands: `fcdev fn` for functions, `fcdev ingest` for ingestion definitions, `fcdev outbox` for relaying an application's outbox, `fcdev mcp`, and `fcdev upgrade`. |

## Platform SDKs

A platform SDK is what an application uses to talk to FlowCatalyst. Every SDK covers the same core:
an **outbox writer** for publishing events and dispatch jobs in the application's own transaction,
**definition sync** for declaring event types, subscriptions, roles and the rest in code,
**webhook signature verification** for receiving deliveries, and a **platform API client** with
service-account authentication. Beyond the core they differ.

| SDK | Best for | Notable extras |
|---|---|---|
| **Go** (`github.com/flowcatalyst/go-sdk`) | Go services; the base of the Go framework | Use cases with a sealed write path (validate, authorize, execute into a plan, apply in one transaction), a scheduled-job runner, cache and lock providers |
| **Java** (`io.flowcatalyst:flowcatalyst-sdk`) | JVM services; the base of the Java framework | Plain Java 25, blocking API on virtual threads, Jackson only; annotations for declarations; users and invitations, application admin pages, ingestions, platform configuration, field workers |
| **TypeScript** (`@flowcatalyst/sdk`) | Node services and back ends for front ends | A Fastify plugin (OIDC session and bearer verification, role checks, a portal mode), Effect integration, field-worker and portal helpers, an MCP section |
| **PHP / Laravel** (`flowcatalyst/laravel-sdk`) | Laravel applications | Sign in with FlowCatalyst through stock `auth` middleware, Laravel-style authorization (`can`, `@can`, `hasRole`), attributes such as `#[AsEventType]` and `#[AsPermission]` synced by `flowcatalyst:sync`, outbox on MySQL, PostgreSQL or MongoDB, portal and field-worker support |
| **Rust** (`flowcatalyst-sdk`) | Rust services | The same outbox rows, payloads, TSIDs and signature checks as the others, with optional PostgreSQL or MySQL outbox drivers |
| **Python** (`flowcatalyst`) | Python services (preview) | Async-first client; early milestone only |

## Function SDKs

A **function** is a small first-party program the platform stores, versions and runs. A function
SDK is what the function's own code is written against. It is a different thing from a platform
SDK: it compiles into the function, and talks to the runner, not to the platform API.

| SDK | Builds to | Notes |
|---|---|---|
| **Go** (`clients/fn-go`, package `fn`) | WebAssembly | Handlers are plain `net/http`; no third-party dependencies |
| **Rust** (`flowcatalyst-fn`) | WebAssembly (`wasm32-unknown-unknown`) | `serde` and `serde_json` only |
| **TypeScript** (`@flowcatalyst/fn`) | One bundled script | Runs on the runner's shared JavaScript engine (QuickJS compiled to WebAssembly), so the engine is not shipped inside every function |
| **Java** (function API in the ingestor repository) | A jar | Runs in the ingestor runtime's function host, not in the function runner |

## Field libraries

For **field workers**: people such as drivers or warehouse staff who sign in on a phone or a
shared device with a PIN or a badge. The libraries hold the device key, sign each request with a
device-bound proof and keep the session fresh.

| Library | For |
|---|---|
| **`@flowcatalyst/field-js`** | Browser and WebView apps: enrolment, PIN sign-in, an authenticated `fetch`, and a reader for the push stream |
| **`@flowcatalyst/field-react-native`** | React Native apps (New Architecture): a bridge to the native session on Android and iOS, plus a WebView bridge |
| **`field-android`** (`io.flowcatalyst:field-android`) | Native Android (Kotlin): the session owner, device key, proofs, tokens and an OkHttp interceptor |
| **`clients/field-ios`** | Native iOS (Swift package): the iOS counterpart of `field-android`. Published to `flowcatalyst/field-ios` for Swift Package Manager (0.5.0); tested in CI and run on the iOS simulator, not on a physical device |

## Application frameworks

The framework is for building **business services** that run next to the platform: modules and a
start-up lifecycle, typed configuration, PostgreSQL with migrations, a use-case write path with
optimistic locking and the transactional outbox, checked SQL, an HTTP layer with typed operations
and an OpenAPI document, sessions and login against FlowCatalyst, receivers for dispatch jobs and
scheduled-job firings, locks, rate limiting, object stores, push, money and units, and an admin
section. Its behaviour is fixed by language-neutral **contracts**, and shared **conformance
vectors** check that implementations agree byte for byte.

| Implementation | State |
|---|---|
| **Go** | Full implementation of the framework contracts; currently has the most internal use. Go 1.27, standard library first, explicit Declare -> Build wiring. |
| **Java** | Full peer implementation of the same contracts. Java 25, Vert.x 5 on virtual threads, linear Declare -> Build, no reflection or classpath scanning. |
| **Rust** | Full peer implementation of the same contracts across all 30 workspace crates (`rust/crates/fw-*`, Rust 1.98 / edition 2024): foundation, PostgreSQL & migrations, Redis, locks, object stores, write path, HTTP/OpenAPI, auth & field workers, FlowCatalyst integration, partitioned push, server-rendered UI & themes, tracing, data protection, MCP, long-running operations, client lifecycle, metering, mail, doclinks, and test kit (not yet published to crates.io). |
| **TypeScript** | Parked at the design stage; nothing was built. |

No language is "the reference framework": the written contracts and shared conformance vectors are the
authority, and Go, Java and Rust are equal peer implementations held to them. Services written in any
of the three share the same tables, outbox rows and ids.

## UI packages

| Package | What it is |
|---|---|
| **`@flowcatalyst/ui`** | The shared front-end package of the Java and Go frameworks: Nuxt UI v4 on Vue and Vite, in strict TypeScript, with FlowCatalyst parts, an application shell, list and drawer pages, and the standard admin pages. The primary UI choice. |
| **`@flowcatalyst/api-runtime`** | The configured API client for those front ends: session handling, the error envelope, and the generated client setup. |
| **Server-rendered UI kit** | An optional alternative: HTML components with Tailwind and Datastar, specified once in the framework's `ui-kit`, implemented as JTE templates for Java (`framework-ui`) and as templ components for Go (`go/ui`). The platform's own console at `/ui` is built on the Go version. |

## Which to use when

| Situation | Use |
|---|---|
| An existing Laravel application should publish events and sign users in through FlowCatalyst | The **Laravel SDK** |
| An existing Node or TypeScript back end | The **TypeScript SDK** |
| An existing Go or Java service that needs events, sync and webhooks, with no change of structure | The **Go** or **Java SDK** |
| A new business service you will build and run for years | The **application framework** in Java or Go. It gives you the write path, sign-in, receivers and admin pages that you would otherwise assemble from the SDK |
| Small glue logic that should run without a server of your own: a mapping, an enrichment, a webhook adapter | A **function**, written with a function SDK (TypeScript, Go or Rust; Java when you need a JVM library) |
| Data that arrives as files, queue messages, polled tables or partner HTTP pushes | An **ingestion**, run by the ingestor runtime. Write an ingestor extension only for a source kind that is not built in |
| A phone or shared-device app for frontline staff | A **field library**, with the framework's field-worker support or the SDK's token verification in your back end |
| A front end for a framework service | **`@flowcatalyst/ui`**; the server-rendered kit if you prefer HTML over a single-page app |
| Developing any of the above on a laptop | **`fcdev`** |
| Running FlowCatalyst for real | **`fc-server`**, plus ingestor runtimes if you use ingestion |

:::tip
Choosing between an SDK and the framework is not a one-way door. The framework writes the same
outbox rows and receives the same signed deliveries as the SDKs, so a service can start on the SDK
and move to the framework later without the platform noticing.
:::
