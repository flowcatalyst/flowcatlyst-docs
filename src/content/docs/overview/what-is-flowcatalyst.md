---
title: What is FlowCatalyst
description: The problem FlowCatalyst solves, what it takes off every application, and what it deliberately is not.
sources:
  - "go:README.md"
  - "go:docs/published/10-platform-overview.md"
  - "go:docs/published/20-messaging-and-delivery.md"
  - "go:docs/published/30-identity-and-access.md"
  - "go:docs/published/50-applications-and-integration.md"
  - "go:docs/published/60-functions.md"
  - "go:docs/published/80-ingestion.md"
  - "go:internal/server/run.go"
  - "go:internal/platform/dispatchjob/processing/processing.go"
---

FlowCatalyst is the cohesive, self-hosted platform foundation for teams building multi-tenant,
event-driven business applications. Instead of stitching together separate auth servers, webhook
routers, cron schedulers, data ingestors, feature flags, push gateways, and admin consoles,
FlowCatalyst brings them together in one binary backed by PostgreSQL — unified by a single model of
tenants, applications, permissions, and audit trails.

At its core, business events bring order to multi-service systems. Applications publish a business
fact once in their own database transaction; FlowCatalyst routes it to every matching subscriber
with in-flight locking, per-group FIFO ordering, back-pressure pools, retries, and full operator
visibility. Right beside that messaging backbone sits shared OAuth2/OIDC identity, serverless
functions, data ingestion, scheduled jobs, real-time push, feature flags, and mobile app updates.

## The problem

A business system rarely lives alone. An order placed in one application has to reach the
warehouse system, the invoicing system and a partner's API. A delivery recorded by a driver's
phone has to update the customer portal. Each of those hand-offs looks small, and each one
quietly needs the same machinery:

- the event must not be lost if the producer crashes after committing its own data;
- it must reach every interested consumer, and only those;
- a consumer that is down or slow must be retried, without hammering it and without holding up
  everyone else;
- events about the same order must arrive in the order they happened;
- someone must be able to see what was sent, what failed and why, and send it again;
- all of this must respect which customer (tenant) the data belongs to.

When every application writes that machinery for itself, the copies differ and most are
incomplete. The usual results are retries without backoff, ordering that holds until the first
failure, and no way for an operator to answer "did the warehouse get order 4711?".

Identity has the same shape. Every application needs sign-in, roles, service credentials and a
notion of which customer a user belongs to. When each application builds its own, users get one
password per system, and access reviews have to visit every database.

## What the platform takes off each application

| Concern | What FlowCatalyst does |
|---|---|
| **Not losing events** | The SDKs and frameworks write an event into an `outbox_messages` table in the application's own database, in the same transaction as the business change. A relay then sends it to the platform. A crash can delay an event, but cannot lose it or invent one. |
| **Routing** | **Subscriptions** bind event types to an endpoint. The platform matches each event against them and creates one **dispatch job** per delivery. |
| **Delivery** | Each dispatch job is sent as an HTTP `POST`, signed with HMAC-SHA256 and carrying a bearer token, so the receiver can prove it came from the platform. |
| **Retry** | Failed deliveries are rescheduled with backoff and eventually parked as `FAILED` for an operator, never retried forever and never dropped silently. |
| **Ordering** | Events that share a **message group** (for example one order's id) are delivered first-in, first-out. Events in different groups are delivered in parallel. |
| **Rate limits and isolation** | **Dispatch pools** cap concurrency and rate per consumer, so one slow consumer cannot starve the others. |
| **Backing off** | A consumer that keeps failing has its jobs rescheduled with growing delays instead of being called again at once. The router also opens a circuit breaker on any endpoint it calls that stops answering at the transport level. |
| **Audit and operations** | Every event, dispatch job and attempt is stored and searchable. Operators can requeue, redrive, cancel or correct a job's payload from the console or the API, and every administrative action is audited. |
| **Identity** | A full OAuth 2.0 and OpenID Connect provider: password, passkey and organisation single sign-on, second factors, service accounts, roles built from permissions, delegation to customer administrators. |
| **Tenancy** | One model of **clients** (tenants), applications and principal **tiers** that both the messaging and the identity sides use. |
| **Declaring it in code** | Applications declare their event types, subscriptions, roles, scheduled jobs, feature flags and more in code, and sync them to the platform on every deploy. |
| **Functions, ingestion, push &amp; flags** | Run versioned Wasm, JS, and JVM **functions**, ingest files/queues/APIs with the **Apache Camel ingestor**, stream live signals via **Push (SSE)**, govern rollouts with typed **feature flags** and **config/secrets**, and ship signed **Expo OTA app updates**. |

The [architecture overview](/overview/architecture/) shows how every piece fits together in one
binary.

## Why it is built this way

A few clear architectural choices keep the platform simple, fast, and predictable. Each has its own
page under Concepts and Decisions; in short:

- **The producer writes the event in its own transaction.** Writing to the database and calling
  another service cannot be made atomic. Writing the event as a row next to the business data can,
  and a separate relay turns that row into a delivery. This is the transactional outbox pattern
  ([details](/concepts/outbox/)).
- **Ordering is per message group, not global.** A global order forces every event through one queue
  at the speed of the slowest consumer. Most business rules only need "events about this order
  arrive in order", so FlowCatalyst orders within a group and parallelises across groups
  ([details](/concepts/ordering/)).
- **Once-and-only-once delivery, with idempotent consumers.** FlowCatalyst locks every in-flight
  dispatch job in PostgreSQL so a job never runs concurrently and never re-runs once acknowledged.
  Unacknowledged failures retry with backoff, events can be replayed to new subscribers, and
  operators can intentionally resend a job — and every delivery carries a stable id so handlers stay
  idempotent ([details](/concepts/delivery/)).
- **The platform keeps the record.** Every event and dispatch job is a row in PostgreSQL, the system
  of record. The queue only carries a pointer to a job, so an operator can always inspect a job,
  fix a payload, or resend it cleanly.
- **Identity sits beside messaging.** The same principals, tenants and permissions decide who may
  publish, who may subscribe, which service account signs a delivery and who may sign in to an
  application. Keeping them in one place means one audit trail and one access review
  ([details](/overview/architecture/#identity-beside-messaging)).

## Clear scope boundaries

FlowCatalyst stays focused and easy to operate by drawing a few deliberate boundaries:

- **Not a general-purpose message broker or stream.** FlowCatalyst uses a queue (PostgreSQL, Amazon
  SQS FIFO, or NATS JetStream) underneath, but applications publish and receive over plain HTTP. For
  raw high-volume streaming between your own services, use a broker directly.
- **Not a workflow engine.** FlowCatalyst routes events, fires schedules, and lets you document
  multi-step **processes**, rather than executing workflow graphs. For complex multi-step flows,
  services orchestrate cleanly via process managers subscribing to events (see
  [Principles and design patterns](/framework/principles/)).
- **Not schema-enforced at ingest.** FlowCatalyst acts as an event, API, and process registry for
  discovery, documentation, and tooling (including MCP), without blocking or rejecting events at
  ingest.
- **Not a place to run untrusted third-party code.** Functions are first-party code written by the
  team operating the platform; the sandbox isolates faults rather than hostile multi-tenant code.
- **Not a store for client-side state.** Push sends lightweight change signals ("order 4711
  changed"); the application's API remains the source of truth for the data itself.

## Who uses which part

| You are | You use |
|---|---|
| An application developer publishing or consuming events | An SDK (Go, Java, TypeScript, PHP/Laravel, Rust) and `fcdev` on your machine. Start with [Your first event](/start/first-event/). |
| A team building a new business service | The [application framework](/framework/) (Java or Go), which builds on the Go or Java SDK. |
| A platform administrator | The console at `/ui`: clients, applications, users, subscriptions, dispatch jobs, audit. See [Guides](/guides/). |
| An operator running FlowCatalyst | The `fc-server` binary and its subsystem toggles. See [Operations](/operations/). |

Next: the [architecture overview](/overview/architecture/), then
[the FlowCatalyst family](/overview/family/) for which library to pick.
