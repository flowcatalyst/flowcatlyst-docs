---
title: "Principles and design patterns"
description: "How to structure an application on the framework: building around use cases, choosing between direct queries, reference tables and projections, why there is no ORM or query builder, and coordinating across services with process managers."
sources:
  - "fw:docs/framework-plumbing.md"
  - "fw:docs/contracts/core.md"
  - "fw:docs/contracts/write-path.md"
  - "fw:docs/contracts/checked-sql.md"
  - "fw:docs/contracts/flowcatalyst.md"
  - "go:docs/published/20-messaging-and-delivery.md"
---

Every capability page in this section explains *how* a module works. This page explains the
**approach to code** those modules are built around — the design choices that keep a fleet of
services predictable, fast to change, and straightforward for both people and coding agents to
read.

Read this before designing your first tables, queries, or cross-service flows.

## Core principles

Five rules shape almost every API in the framework:

- **One way to do each thing.** Writes go through use cases. Static reads are checked SQL. Wiring
  is explicit in code. There is no ORM, no query builder, and no second persistence style, so every
  service has the same shape to learn and review.
- **Explicit over ambient.** Services are constructed in a single startup function (Go) or module
  builder (Java) with no classpath scanning or DI container. Tenant and caller identity travel in an
  explicit [`Context`](/framework/core/context/) parameter, never a thread-local or global.
- **Expected outcomes are values.** Validation errors, missing records, stale versions, busy locks,
  and rate-limit refusals are returned as typed values (sealed types), not exceptions or panics.
  Exceptions and panics are reserved for programming bugs and infrastructure failure.
- **Keep write transactions small and local.** A database transaction commits one aggregate change
  with its outbox rows (events, dispatch jobs, pushes, audit row) and nothing else. Network calls
  never run inside a transaction.
- **Fail at build time or start-up, all at once.** SQL is verified against PostgreSQL at build time;
  configuration, routes, and wiring are validated before the service accepts traffic, and every
  problem is reported together.

## Build around use cases, not tables

Structure your service around **business operations** ("place an order", "assign a ticket",
"cancel a shipment"), not generic CRUD handlers over tables.

Each write is a **use case** with fixed phases: validate the command, authorize the caller, load the
aggregate, check record-level rules, and return a **plan** describing the writes and events. The
framework's runner applies that plan in **one database transaction**, writing the aggregate, its
domain events, any dispatch jobs, and an audit row to the transactional outbox together.

```mermaid
flowchart LR
  Caller["HTTP / Receiver / Job"] --> UC["Use case<br/>(validate, authorize, decide)"]
  UC -->|"Plan"| Runner["Runner<br/>(one DB transaction)"]
  Runner --> Agg[("Aggregate tables")]
  Runner --> Outbox[("outbox_messages")]
  Outbox -.->|"after commit"| Platform["Platform<br/>(events & dispatch jobs)"]
```

In the diagram, application code decides and returns a plan; only the runner opens a transaction and
commits business rows alongside outbox rows.

What this means in practice:

- **Keep aggregates small.** An aggregate is a consistency boundary — the smallest set of rows that
  must obey business rules together (for example, an order and its lines). Every change bumps the
  aggregate's single version, so grouping unrelated data into one large aggregate causes needless
  optimistic-locking conflicts.
- **Never call external systems inside `execute`.** An HTTP call to a supplier or payment gateway is
  outside the database transaction: it cannot roll back if the commit fails, and it runs twice if a
  version conflict retries the use case. Put a **dispatch job** in the plan instead, and make the
  call from an idempotent [receiver](/framework/flowcatalyst/receivers/).
- **Share one use case across entry points.** Whether a change comes from an HTTP endpoint, an admin
  action, a dispatch receiver, or a scheduled job, it calls the same use case with the caller's
  [`Context`](/framework/core/context/).

See [Write path](/framework/core/write-path/) for the full API.

## Reads: direct queries, reference tables, and projections

Because writes go through aggregates and events, teams often assume every read needs a separate read
model or projection. It does not. Pick the simplest pattern that fits the query.

| Your read need | Use | Why | Caveat |
|---|---|---|---|
| Standard list, detail, or status screen over one aggregate | **Direct checked SQL** against the aggregate tables | Zero extra tables, zero sync lag, trivial to maintain | Keep indexes lean; avoid piling ad-hoc indexes onto write-heavy tables |
| Look up an aggregate by an alternate key (external ref, code, email) or track a small active subset without adding indexes to a large write table | **A reference (lookup) table** updated in the same use-case transaction | Keeps the main table's indexes minimal and write throughput high, without projection machinery | Updated only through your use cases; delete/update the reference row when the key changes |
| Combine data across several aggregates or other services, power heavy search/reporting, or isolate read indexes from a high-write table | **A read projection** (in-transaction or event-driven) | Tailors schema and indexes freely to the screen or report without affecting writes | Event-driven projections are eventually consistent and need a rebuild path |

### 1. Start with direct queries

For most screens, query the aggregate tables directly with [checked SQL](/framework/core/checked-sql/)
and return a read DTO. Reads never load the aggregate domain object, never go through a use case,
and never open a write transaction.

### 2. Use a reference table instead of piling on secondary indexes

A common trap on growing or write-heavy tables (especially [partitioned tables](/framework/core/partitions/))
is adding secondary, composite, or JSONB indexes to the main table every time a new lookup appears:
"find order by customer's external reference", "find open invoice by supplier number", "check
whether a SKU is currently reserved".

Every extra index on a main write table slows every insert and update, increases WAL and vacuum
load, and makes online schema changes and partitioning harder. And yet a full read projection is
overkill when all you need is a fast key lookup.

Instead, maintain a **narrow reference table** alongside the main table — for example
`order_external_refs(client_id, external_ref, order_id)` — and insert, update, or delete its row
inside the **same use-case transaction** as the aggregate change.

- The main table stays narrow and keeps only its primary key and core operational indexes.
- Lookups hit a tiny, dedicated index (often unique per `client_id`) and then fetch the aggregate by
  primary key.
- Because the reference row commits in the same transaction as the aggregate, it is immediately
  consistent and never drifts.
- For partitioned tables, a small unpartitioned reference table lets you resolve an alternate key to
  the partition key (`id` or timestamp) without scanning every partition.

:::caution
Keep reference tables narrow: store only the lookup key, `client_id`, and target id (plus at most a
tiny discriminator such as status). Once a table starts copying many display columns or joining
multiple aggregates, you are building a projection — design it as one explicitly.
:::

### 3. Use a projection when the read shape genuinely differs

Build a dedicated **read projection** table when:

- **The query spans multiple services or bounded contexts.** Subscribe to their domain events and
  project the fields your screen needs into a local read table. Your UI stays fast and keeps working
  even if the upstream service is down.
- **Write throughput and read indexing conflict.** A high-volume append or state table (like the
  platform's own `msg_events` and `msg_dispatch_jobs`) needs minimal write indexes, while an
  operator search screen needs filters across status, time, client, and text. Separating a read table
  (`*_read`) isolates both.
- **Aggregations or denormalised views are too expensive on the fly.** Precompute counts, rollups,
  or joined summaries as events arrive.

You have two ways to update a projection:

- **In the same transaction** (using an [append-only step](/framework/core/write-path/#append-only-rows)
  or repository write inside the use case) when the projection belongs to the same service and the
  UI must see the update immediately on the next request.
- **Asynchronously from events** (via a [receiver](/framework/flowcatalyst/receivers/)) when
  consuming another service's events or keeping write latency independent of read-model updates.
  Make every projection handler idempotent (`once` or upsert by `(id, version)`).

## Why there is no ORM and no query builder

The framework intentionally excludes both ORMs (Hibernate/JPA, GORM) and fluent query builders for
static queries.

- **Static queries are plain SQL in `.sql` files**, verified against a real PostgreSQL schema at
  build time ([Checked SQL](/framework/core/checked-sql/)).
- **Dynamic filter screens** (user-chosen optional filters and sorts) use a small, explicit SQL
  helper (`database.Filter` or `go-jet` in Go; `Jdbc` in Java) over an explicit allow-list of
  columns.

Why this matters for both people and coding agents:

1. **SQL is already the clearest query language.** A query builder invents a second, lossy syntax
   that obscures joins, null handling, locking clauses, and index usage. Reading real SQL in a pull
   request tells you immediately whether a query will use an index and whether it filters by
   `client_id`.
2. **No hidden queries or lazy-loading surprises.** ORMs blur the boundary between in-memory objects
   and database round trips, leading to N+1 queries, unexpected flushes, and implicit transactions
   that break the use-case write path.
3. **Bounded queries by default.** Query builders make it tempting to expose arbitrary filter/sort
   combinations straight from HTTP parameters, which turns into sequential scans in production.
   Explicit SQL forces you to decide which filter combinations are supported and indexed.
4. **Build-time verification without runtime reflection.** Checking `.sql` files against PostgreSQL
   catches typos, wrong column types, and broken migrations before the service ever boots.

## Coordinating across services: the process manager pattern

A single use case commits to **one service's database** (and usually one aggregate). Real business
flows often span multiple aggregates, services, or applications: *"an order is placed → reserve
stock in warehouse → capture payment in billing → confirm order (or release stock if payment fails
or times out)."*

Do **not** coordinate these flows with distributed transactions or long synchronous HTTP call chains
inside a use case. If step 3 fails or times out, step 1 and step 2 are already committed, and a
process crash mid-request leaves the flow stranded with no record of where it stopped.

Instead, use the **process manager pattern**:

1. **Model the flow's state as its own small aggregate** (for example, `OrderFulfilment`) in the
   coordinating service, keyed by the workflow's id (such as `orderId`).
2. **Subscribe to the domain events** from each participating service on a dedicated [named dispatch
   endpoint](/framework/flowcatalyst/receivers/#independent-subscribers-on-named-endpoints)
   (`POST /fc/dispatch/{endpoint}`), so the process manager has its own delivery queue, retries, and
   ordering independent of other subscribers.
3. **Handle each incoming event in a use case:** load the process manager aggregate, record what
   happened, advance its state, and return a plan that emits the next **dispatch job** to the target
   service (or publishes a completion event).
4. **Use durable timers for deadlines and compensations.** If a downstream service must reply within
   15 minutes, include a [durable timer](/framework/core/events-and-outbox/#durable-timers) (a
   dispatch job with `ScheduledFor`) in the same plan. When the timer fires, the use case checks the
   current state: if the reply already arrived, it returns a no-change outcome; if not, it triggers
   compensation (for example, releasing reserved stock and cancelling the order).
5. **Propagate `correlationId` and document the flow.** Pass the incoming `Context`'s correlation id
   into every event and dispatch job so operators can trace one run end-to-end across applications,
   and declare the flow as a platform [Process](/concepts/processes/) so its Mermaid diagram appears
   in the console beside the live events.

```mermaid
sequenceDiagram
  participant O as Orders
  participant PM as Process manager
  participant W as Warehouse
  participant B as Billing
  O-->>PM: event: order:placed
  PM->>W: dispatch: reserve-stock (+ timer: 15m)
  W-->>PM: event: stock:reserved
  PM->>B: dispatch: capture-payment
  alt payment succeeds
    B-->>PM: event: payment:captured
    PM->>O: dispatch: confirm-order
  else payment fails or timer expires
    PM->>W: dispatch: release-stock
    PM->>O: dispatch: cancel-order
  end
```

In the diagram, each service only ever runs its own local use cases and communicates through events
and dispatch jobs; the process manager holds the coordination state and handles failure or timeout
explicitly.

:::caution
Every event and dispatch delivery is **at-least-once**, and events from different services can
arrive out of order. Design every process manager transition to be **idempotent** (guard with
[`once`](/framework/flowcatalyst/receivers/#at-least-once-the-rule) and check the aggregate's state
before acting), and tolerate late timer firings after a step has already completed.
:::

### When you do not need a process manager

- **One service, simple reaction:** If service B simply reacts to an event from service A with no
  multi-step state or compensation (for example, sending a notification or updating a read
  projection), a plain [receiver](/framework/flowcatalyst/receivers/) is enough.
- **No external workflow engine needed:** Because the platform owns durable delivery, retries,
  ordering, and timers, and your service owns the state aggregate, you do not need a separate
  workflow orchestrator.

## Where to go next

- [Getting started](/framework/getting-started/) to wire and run your first service.
- [Write path](/framework/core/write-path/) and [Events, outbox, and dispatch jobs](/framework/core/events-and-outbox/)
  for the mechanics of aggregates, plans, outbox rows, and durable timers.
- [Checked SQL](/framework/core/checked-sql/) for static queries and bounded dynamic filters.
- [Receivers](/framework/flowcatalyst/receivers/) for handling events, dispatch jobs, and scheduled
  jobs idempotently.
