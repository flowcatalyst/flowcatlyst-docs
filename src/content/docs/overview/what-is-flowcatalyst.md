---
title: What is FlowCatalyst
description: One self-hosted platform for multi-tenant events, sign-in, functions, ingestion, live updates, and operator tooling on PostgreSQL.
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

FlowCatalyst gives you everything multi-tenant business applications need to work together — without
stitching together half a dozen separate tools. Events, sign-in, scheduled work, serverless
functions, data ingestion, live updates, feature flags, and an operator console all ship in one fast
binary on PostgreSQL, sharing one model of customers, apps, permissions, and audit history.

Your apps stay focused on your business logic. Save a change and record an event in one database
transaction, and FlowCatalyst handles the rest: ordered delivery, automatic retries, rate limits,
signed webhooks, and full visibility when you need to inspect or replay anything.

## Why teams use it

Real business software rarely lives in one app. An order placed in your sales app has to reach the
warehouse, invoicing, and a partner's API. A delivery logged on a driver's phone has to update the
customer portal. Every one of those hand-offs needs the same foundation:

- events never get lost if an app crashes right after saving its data;
- every interested service receives the event, and nobody else;
- slow or temporarily down endpoints retry gracefully without blocking other work;
- updates for the same order arrive in order;
- operators can see what happened, fix a failed delivery, and resend it in one click;
- every piece of data stays cleanly scoped to the right customer.

Building that machinery inside every service takes months and drifts over time. Sign-in and
permissions have the same problem: separate user tables, separate passwords, and painful access
reviews. FlowCatalyst solves both once, in one place.

## What FlowCatalyst handles for you

| Capability | How it helps your team |
|---|---|
| **Zero-loss publishing** | Write your event to an `outbox_messages` table in the same database transaction as your business change. Crashes can delay a delivery, never lose one. |
| **Smart routing** | **Subscriptions** connect event types to endpoints so each event automatically fans out into tracked **dispatch jobs**. |
| **Signed webhooks** | Every delivery arrives as an HTTP `POST` with an HMAC-SHA256 signature and bearer token, so receivers can verify it immediately. |
| **Graceful retries** | Failed deliveries back off automatically and surface as `FAILED` in the console — never retried forever and never silently dropped. |
| **Per-group ordering** | Events sharing a **message group** (like an order ID) arrive in strict order, while unrelated groups run in parallel at full speed. |
| **Consumer protection** | **Dispatch pools** cap concurrency and rate per consumer, and circuit breakers protect struggling endpoints from overload. |
| **Full visibility** | Search every event, job, and attempt in the console. Requeue, redrive, cancel, or edit a payload with one click — every action is audited. |
| **Built-in sign-in** | Full OAuth 2.0 / OIDC provider with passwords, passkeys, 2FA, organisation SSO, service accounts, customer portals, and field-worker PIN sign-in. |
| **Native multi-tenancy** | One shared model of customers (**clients**), applications, and access tiers across messaging, identity, config, and audit logs. |
| **Code-first setup** | Declare event types, subscriptions, roles, schedules, and feature flags in code and sync them automatically on deploy. |
| **Functions, ingestion, push &amp; flags** | Run TypeScript, Go, Rust, or Java **functions**, ingest files/queues/APIs with **Apache Camel**, stream live updates with **Push (SSE)**, manage **feature flags** and **encrypted secrets**, and ship signed **Expo app updates**. |

See the [architecture overview](/overview/architecture/) for how every piece fits together in one
binary.

## Key design choices

A few clean decisions keep FlowCatalyst simple to reason about and easy to run:

- **Publish inside your transaction.** Saving data and calling another service over HTTP can drift
  apart. Writing the event row in the same database transaction guarantees they stay in sync
  ([outbox details](/concepts/outbox/)).
- **Order per group, parallelise everything else.** Ordering every event globally slows the whole
  system down. Ordering per message group keeps related events sequential while everything else
  flies in parallel ([ordering details](/concepts/ordering/)).
- **Safe retries with stable job IDs.** FlowCatalyst locks each in-flight job in PostgreSQL so it
  never runs twice at once, retries failures with backoff, supports replay and resend, and sends a
  stable job ID so consumers deduplicate effortlessly ([delivery details](/concepts/delivery/)).
- **PostgreSQL as the system of record.** Every event and dispatch job lives in PostgreSQL, while
  the queue only carries lightweight pointers — so operators can always inspect, fix, and replay
  jobs cleanly.
- **Identity right beside messaging.** One set of customers, apps, and roles powers sign-in, event
  publishing, webhook signing, and audit logs ([identity beside messaging](/overview/architecture/#identity-beside-messaging)).

## Focused by design

FlowCatalyst stays lean and easy to operate by focusing on business integration and pairing cleanly
with specialist tools when you need them:

- **Plain HTTP for applications.** Under the hood FlowCatalyst can use PostgreSQL, Amazon SQS FIFO,
  or NATS JetStream, while your apps talk simple HTTP. For raw high-volume telemetry streams, pair
  directly with a streaming broker.
- **Event-driven orchestration.** FlowCatalyst handles reliable routing, schedules, and **process**
  documentation, while your services own business workflow logic cleanly as event subscribers (see
  [Principles and design patterns](/framework/principles/)).
- **Frictionless registry.** Register event types, OpenAPI specs, and processes for discovery, docs,
  and AI tooling (MCP) without blocking event delivery.
- **First-party functions.** Functions are written by your team and sandboxed for fault isolation
  and clean resource limits.
- **Lightweight live signals.** Push delivers instant change signals ("order 4711 updated") while
  your application's API stays the single source of truth.

## Pick your starting point

| If you are... | Start with |
|---|---|
| Connecting an existing app to events or sign-in | An SDK (Go, Java, TypeScript, PHP/Laravel, or Rust) and `fcdev` locally. Try [Your first event](/start/first-event/). |
| Building a new business service | The [application framework](/framework/) in Go, Java, or Rust. |
| Managing tenants, users, or deliveries | The web console at `/ui` and [Guides](/guides/). |
| Deploying and scaling FlowCatalyst | The single `fc-server` binary and [Operations](/operations/). |

Next: explore the [architecture overview](/overview/architecture/) or browse
[the FlowCatalyst family](/overview/family/) to pick the right library.
