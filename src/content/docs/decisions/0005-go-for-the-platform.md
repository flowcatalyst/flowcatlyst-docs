---
title: "Go for the platform"
description: "The platform is written in Go, chosen over Rust, Java and TypeScript for readability by the people who maintain it, a small dependency graph and sufficient speed."
sources:
  - "go:docs/router-implementation-comparison.md"
  - "notes:spikes/identity-go-vs-rust-2026-10-19.md"
  - "notes:plans-archive/typescript-platform-blueprint.md"
  - "notes:spikes/function-runtime-decision-2026-10-25.md"
---

## Status

Accepted. Reaffirmed on 2026-10-19 after a comparison of the router and the identity code in Go and
Rust, and after an earlier proposal to move the platform to TypeScript was not carried out.

## Date

2026-10-19

## Context

The platform's hard parts are an I/O-bound message router, a leader-gated delivery pipeline and an
identity provider. Over its life the same behaviour has been built in more than one language, which
gave the project unusually direct evidence:

- **The router** was built and benchmarked in Go, Rust and Java at the same shape (100 queues, 100
  pools of 64 workers, a trivial HTTP/2 sink) in October 2026.
- **The identity code** (OAuth and OIDC provider, sessions, second factors, passkeys) was reviewed
  side by side in Go and Rust.
- A **TypeScript platform blueprint** (September 2026) proposed one language for the control plane
  with the router kept in a compiled language.

What the router comparison showed:

| | Go | Rust | Java |
|---|---|---|---|
| Steady rate at 1 CPU | 18 to 18.6k msg/s | 29 to 31k msg/s | 21.5k msg/s (after a broker fix) |
| Peak memory at 1 CPU | 237 to 289 MB | 477 to 658 MB | 1 to 1.9 GB (heap follows the container limit) |
| Fixes needed at this shape | four | three | three |

Rust was the most efficient per CPU. Go used the least memory and scaled well to four CPUs. Every
implementation needed fixes, and most failures were in libraries and design (a task per buffered
message, HTTP/2 stream limits, deferral spacing), not in the language. The comparison itself states
that benchmarks do not decide which code is easier to maintain, how it behaves against slow targets,
or the supply-chain question.

The identity review found Go slightly ahead on features and clearly ahead on how much code a single
reader must audit on the critical path (about 9 thousand lines against about 15 thousand) and on
supply chain (roughly 28 non-standard-library modules in the identity closure against more than 500
crates).

## Decision

**The core platform is Go-only.** The reasons given by the maintainer were that the code can be read
and audited by the people responsible for it, the dependency graph is small, and the language is fast
enough for the workload. Where Rust is faster, the margin is not what limits a deployment.

Consequences for related choices:

- `fc-server` and `fcdev` are Go-only; there is no active Java or Rust core platform port or "ready
  mirror" (the Java ingestor runtime remains a separate, optional runtime for ingestion sources and
  JVM functions, and the Java and Go [application frameworks](/framework/) remain supported for
  business services).
- If another platform implementation were ever revived, it would be kept honest through the OpenAPI
  lockfile and the wire contract (see
  [ADR 0003](/decisions/0003-openapi-lockfile-is-the-compat-authority/)), not through shared code.
- Function runtimes are a separate choice, decided on their own evidence (see
  [ADR 0031](/decisions/0031-one-function-contract-several-engines/)).

## Consequences

**Good**

- Fast builds, small dependency graphs and a standard library that covers HTTP, TLS, JSON and
  concurrency, so there are fewer third-party surfaces to track.
- Straight-line concurrency (goroutines, contexts) that a maintainer can read at 3am.
- Low and flat memory in the router, which matters when many pools and queues share a node.
- One toolchain and one binary for server and `fcdev`.

**Bad**

- About 1.6 times less throughput per CPU than the Rust router at one core in the benchmark.
- Fewer compile-time guarantees than Rust offers for ownership and cancellation, so some
  correctness is carried by tests, analyzers and conventions (for example the sealed plan type in
  [ADR 0011](/decisions/0011-use-case-is-one-domain-operation/)).
- Library behaviour must be tested above its limits regardless of language. In Go this included an
  HTTP/2 client setting that could deadlock above a server's stream limit.
- The identity review found Go-side defects at the time (non-atomic refresh rotation, since made
  atomic, and a read-then-write TOTP replay guard). Choosing Go does not remove the need for such
  reviews.

## Alternatives considered

- **Rust.** Best raw efficiency and strong correctness tools; larger code and dependency graph, a
  heavier supply-chain process, and the maintainer cannot audit it as readily.
- **Java.** Mature diagnostics, virtual threads and a large test suite; the largest footprint and the
  slowest build, with several HTTP clients whose behaviour differs sharply at limits. Java remains a
  first-class peer implementation of the application framework alongside Go and Rust (see
  [ADR 0044](/decisions/0044-framework-java-reference-go-interchangeable/)).
- **TypeScript on Deno with a compiled router.** Proposed for the fastest change loop and readability
  by non-specialists. It was not pursued: the maintainers prefer a compiled, single-binary platform
  they can read, and the 2026-10-19 ruling settled on Go.

## Links

- [Router](/platform/router/) and [FC server](/platform/fc-server/)
- [Security model](/platform/security/)
- [ADR 0031: one function contract, several engines](/decisions/0031-one-function-contract-several-engines/)
