---
title: "Platform components"
description: "Deep dives into how each running part of FlowCatalyst is built: what it does inside, what it guarantees, how it runs in high availability, how it fails and what to tune."
sources:
  - "go:internal/server/run.go"
  - "go:internal/server/subsystems.go"
  - "src/content/docs/overview/components.md"
---

These pages go inside each running part of FlowCatalyst: the loops and data structures, the
guarantees, the leader-gating and failover story, the failure modes and the settings. They are for
maintainers and for operators who need more than the [components at a glance](/overview/components/)
table, and they are worth reading before the [Operations](/operations/) runbooks. What each thing
**is** from a producer's or consumer's point of view is in [Concepts](/concepts/).

## The binary and its surfaces

| Page | What it covers |
|---|---|
| [fc-server and subsystems](/platform/fc-server/) | The single binary, its toggles and listeners, start-up and shutdown, housekeeping, leader election |
| [API server and console](/platform/api-and-console/) | Route tiers, the huma API and its lockfile, authentication and CSRF, the `/ui` console, CORS, rate limits, the outbound delivery guard |
| [Data model and storage](/platform/data-model/) | Table families, write tables and read projections, partitioning and retention, migrations, the foreign-key policy |
| [Security model](/platform/security/) | Trust boundaries, tokens and keys, sign-in, authorization, delivery signing, secrets, the function trust model, known limits |

## The delivery pipeline

In the order a message travels:

```mermaid
flowchart LR
  OB["Outbox processor"] --> EV[("Events")]
  EV --> SP["Stream processor"]
  SP --> DJ[("Dispatch jobs")]
  DJ --> DS["Dispatch scheduler"]
  DS --> Q[["Queues"]]
  Q --> RT["Router"]
  RT --> CB["Delivery callback"]
  SJ["Scheduled-job scheduler"] --> T["Targets"]
  CB --> T
```

| Page | What it covers | Runs as |
|---|---|---|
| [Outbox processor](/platform/outbox-processor/) | Draining producers' outbox tables in group order, holds and backoff, blocked groups | Leader-gated |
| [Stream processor](/platform/stream-processor/) | Fan-out from events to dispatch jobs, the read projections, the partition manager | Leader-gated |
| [Dispatch scheduler](/platform/dispatch-scheduler/) | Claiming pending jobs, hold-backs, lanes and per-group FIFO, destination queues, stale recovery | Leader-gated |
| [Message router](/platform/router/) | Polling queues, pools, the mediator, outcomes, deferral without head-of-line blocking, queue backends | Leader-gated |
| [Scheduled-job scheduler](/platform/scheduled-job-scheduler/) | Cron evaluation, exactly one firing per tick, signed delivery, retries and abandonment | Leader-gated |

## Capabilities and tools

| Page | What it covers | Runs as |
|---|---|---|
| [Function runners and engines](/platform/functions-runtime/) | The control plane, the runner, engines, deadlines, the memory budget, host capabilities | Stateless, one deployment per pool |
| [Ingestor runtime](/platform/ingestor/) | The Java and Camel runtime: leases and fencing, idempotency, failure pacing, extensions, JVM functions | Separate process, any number |
| [Push gateway](/platform/push-gateway/) | Server-sent-event push for many applications: ingest, relay, log drivers, authentication | Many tasks, one relay |
| [MCP server](/platform/mcp/) | Read-only metadata access for agents and LLM clients | Stateless |
| [fcdev](/platform/fcdev/) | The local development binary and how it differs from production | One per developer |

## Read next

- [Architecture overview](/overview/architecture/): how the components work together.
- [Deployment topologies](/operations/topologies/) and [scaling](/operations/scaling/).
- [Environment variables](/reference/environment/) and [metrics](/reference/metrics/).
