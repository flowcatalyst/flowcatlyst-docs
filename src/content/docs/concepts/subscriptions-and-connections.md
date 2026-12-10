---
title: "Subscriptions and connections"
description: "A subscription binds event types to an endpoint and says how to deliver; a connection names the service account that signs. Active, paused (held) and disabled states for both. Global or client-scoped, shared or application-owned, synced from code by code, and who signs each delivery."
sources:
  - "go:internal/platform/subscription/operations/sync.go (SyncSubscriptionInput.Mode, INVALID_MODE)"
  - "go:internal/platform/subscription/entity.go"
  - "go:internal/platform/subscription/operations/create.go"
  - "go:internal/platform/subscription/operations/sync.go"
  - "go:internal/platform/connection/entity.go"
  - "go:internal/platform/connection/operations/sync.go"
  - "go:internal/platform/sdksync/api.go (subscription and connection sync)"
  - "go:internal/stream/fan_out.go"
  - "go:internal/platform/scheduler/poller.go (PausedConnectionCache)"
  - "go:internal/platform/dispatchjob/claim.go"
  - "go:internal/server/delivery_creds.go"
  - "notes:handoffs/java-handoff-2026-09-21-code-first-connections.md"
  - "notes:handoffs/java-handoff-2026-09-22-delivery-credentials.md"
  - "go:docs/wire-contract.md (Dispatch-processing delivery request; dispatch-job connection; Subscription and connection states)"
  - "go:docs/published/20-messaging-and-delivery.md (Pausing and disabling subscriptions and connections)"
---

A **subscription** (`sub_`) says "when an event of these types happens, deliver it there, like
this". A **connection** (`con_`) says "deliveries through me are signed by this service account, and
can be paused or switched off together". The fan-out reads subscriptions to create
[dispatch jobs](/concepts/dispatch-jobs/); the delivery callback reads the connection to decide who
signs each delivery.

## Subscriptions

| Field | Meaning |
|---|---|
| `code`, `name`, `description` | Identity. The code is unique within its application and client. |
| `eventTypes` | One or more event-type patterns, compared segment by segment; `*` matches one segment (`orders:sales:order:*`). |
| `endpoint` | The URL deliveries are sent to (`target` in definition sync). Checked against the outbound guard when saved. |
| `connectionId` | The connection deliveries go through (optional). |
| `serviceAccountId` | An explicit signer that overrides the connection's (optional, rarely needed). |
| `dispatchPoolId` | The [dispatch pool](/concepts/pools/) that paces deliveries. Without one, the client's default pool. |
| `mode` | `IMMEDIATE`, `NEXT_ON_ERROR` (the default) or `BLOCK_ON_ERROR`: how the [message group](/concepts/ordering/) treats a failure. [Definition sync](/guides/apps/sync-definitions/) treats the mode you declare as the source of truth: it is applied on create and on update, so a mode changed in the console is overwritten by the next sync that carries one. A definition that leaves the mode out keeps the stored mode (a new subscription takes the default). A value that is not one of the three is refused with the validation code `INVALID_MODE`. |
| `sequence` | The subscription's place among other subscriptions' jobs in the same message group; lower goes first. Default `99`. |
| `maxRetries`, `timeoutSeconds` | Delivery attempts in all (default 3) and the per-attempt timeout (default 30 seconds). |
| `dataOnly` | Send the payload as is, or wrapped in the JSON envelope. Defaults to `false`, the envelope. See [delivery](/concepts/delivery/). |
| `delaySeconds`, `maxAgeSeconds` | Hold each delivery until `delaySeconds` after the event, and give up (the job becomes `EXPIRED`) when it is still undelivered `maxAgeSeconds` after the event. Default age limit 24 hours. Fixed on each job when the event fans out; editing the subscription affects later events only. |
| `queue` | `DEFAULT` or `HIGH_PRIORITY`: which of the client's two queues the jobs travel on. |
| `clientId` | Absent for a **global** subscription; set for a **client-scoped** one. |
| `status` | `ACTIVE`, `PAUSED` (jobs are made and held) or `DISABLED` (no jobs are made). See [states](#subscription-and-connection-states). |
| `source` | `CODE` or `API` (definition sync and the API), `UI` (the console), or `FUNCTION` (created when a function is promoted). |

A global subscription receives matching events of every client; a client-scoped one receives only
its client's events. Each subscription that matches an event gets its own job, so two subscribers
never share a delivery, a retry or a failure.

Messages for one subscription are ordered separately from every other subscription's: the job's
message group is `<subscription id>:<event group>`, so a `BLOCK_ON_ERROR` failure holds only that
subscriber's later jobs. See [ordering](/concepts/ordering/).

:::note[Event-type filters are not supported]
An event-type binding has a `filter` field in some SDKs, but no filter syntax exists and the fan-out
never applied one, so every event of the type was delivered. A non-blank `filter` is now refused when
a subscription is saved or synced (`400 FILTER_NOT_SUPPORTED`). Narrow by event type instead, or
filter in the consumer.
:::

A subscription may name a pool in any status except `ARCHIVED`: saving one that does is refused with
`409 POOL_ARCHIVED`. See [pools](/concepts/pools/).

## Connections

A connection has no endpoint of its own. It holds:

| Field | Meaning |
|---|---|
| `code`, `name`, `description`, `externalId` | Identity. The code is unique within its application and client. |
| `serviceAccountId` | **Required.** The service account whose bearer token and HMAC signing secret go on every delivery through this connection. |
| `status` | `ACTIVE`, `PAUSED` (its jobs are held) or `DISABLED` (its subscriptions make no jobs). See [states](#subscription-and-connection-states). |
| `clientId` | Absent for a **global** connection; set for a **client-scoped** one. |
| `applicationCode` | Absent for a **shared** connection; set for an **application-owned** one. |
| `source` | `CODE`, `API` or `UI`, as for subscriptions. |

Many subscriptions can share one connection, and a job created directly (by the API or by a
function's `fn.dispatch`) can name a connection itself.

### Two independent axes

Two words describe scope, and they are not interchangeable:

| | No value | A value |
|---|---|---|
| **Client** | **global**: usable for every client | **client-scoped**: bound to one client |
| **Application** | **shared**: usable by any application | **application-owned**: belongs to one application |

A connection can be global and application-owned (one application's credentials for all clients), or
client-scoped and shared, or any other combination. Because the connection's service account signs
deliveries, a connection named by id must be global or of the same client, and shared or of the same
application. Definition sync and the dispatch-job APIs refuse a mismatch with
`CONNECTION_SCOPE_MISMATCH`; a lookup by code searches only the allowed connections in the first
place.

## Subscription and connection states

A subscription and a connection each have three states. **Paused** holds work back; **disabled**
turns it off for a while.

| | Subscription | Connection |
|---|---|---|
| **Active** | Its events make dispatch jobs, which are delivered. | Its jobs are delivered. |
| **Paused** | Its events still make jobs; they wait (`PENDING`) until it is **resumed**. | Its subscriptions' jobs, and jobs that name it, are made and wait until it is **activated**. |
| **Disabled** | Its events make no jobs until it is **enabled**. | Its subscriptions make no jobs, and a new job that names it is refused (`409 CONNECTION_DISABLED`), until it is **enabled**. |

Pause when a receiving system is down for a while and should get everything when it is back: nothing
is lost, and the held jobs are delivered in order when the pause ends (the dispatch scheduler picks up a
connection's change within a minute). Disable when a subscriber should be off completely for a while.

- **Nothing is deleted.** Jobs made before a pause or a disable stay `PENDING`, held, and are
  delivered when the hold ends, unless they expire first (a subscription's `maxAgeSeconds`).
- **A disabled subscription misses events.** Events that happen while it is disabled make no jobs for
  it, and enabling it affects only new events. Give it the missed ones afterwards with a replay from its
  console page (at most 7 days back by default). A paused subscription can be replayed; a disabled one
  cannot until it is enabled.
- **A disabled connection stops its subscriptions too.** A subscription makes jobs only when it is
  active or paused *and* its connection, if it has one, is not disabled. A job created directly (the
  API, an outbox `DISPATCH_JOB` row, a function's dispatch, an ingestion) that names a disabled
  connection is refused with `409 CONNECTION_DISABLED`; in a batch only that item is refused. The
  ingestion runtime retries such a refusal, so the source keeps its records. Saving a definition that
  names a disabled connection is allowed.

**The routes.** Each needs the subscription's or connection's update permission, and each answers `404`
for one that is unknown or outside the caller's scope. The console's subscription and connection pages
have the same actions, and every SDK client has the calls (`pause`, `resume`, `disable`, `enable` on
subscriptions; `pause`, `activate`, `disable`, `enable` on connections).

| Route | Moves | Refuses |
|---|---|---|
| `POST /api/subscriptions/{id}/pause` | any state to `PAUSED` (`204`) | |
| `POST /api/subscriptions/{id}/resume` | `PAUSED` to `ACTIVE` (`204`) | a disabled one, `409 SUBSCRIPTION_DISABLED` |
| `POST /api/subscriptions/{id}/disable` | any state to `DISABLED` (`204`) | |
| `POST /api/subscriptions/{id}/enable` | `DISABLED` to `ACTIVE` (`204`) | a paused one, `409 SUBSCRIPTION_PAUSED` |
| `POST /api/connections/{id}/pause` | to `PAUSED` (`200`, the connection) | |
| `POST /api/connections/{id}/activate` | `PAUSED` to `ACTIVE` (`200`) | a disabled one, `409 CONNECTION_DISABLED` |
| `POST /api/connections/{id}/disable` | to `DISABLED` (`200`) | |
| `POST /api/connections/{id}/enable` | `DISABLED` to `ACTIVE` (`200`) | a paused one, `409 CONNECTION_PAUSED` |

Resume and activate undo only a pause, and enable only a disable, so a person who resumes a
subscription cannot switch on one that someone else turned off. Repeating a transition succeeds and
emits its event again (`platform:admin:subscription:paused`, `:resumed`, `:disabled`, `:enabled`, and
`platform:admin:connection:paused`, `:activated`, `:disabled`, `:enabled`). A connection's `status` can
also be set to `DISABLED` with `PUT /api/connections/{id}`, but the routes above are the way to do it.

:::caution[The meaning of pause changed]
Before platform release 0.44.0 (`fc-server` and `fcdev`), pausing a **subscription** stopped it from making jobs,
and events during the pause were never delivered to it. That is now **disable**. The upgrade to 0.44.0
turns every subscription that was paused into a **disabled** one, so it still makes no jobs. Pause now
holds the jobs instead. Code that paused a subscription to switch it off must call `disable` instead
(and `enable` to switch it back on). Connections kept their status: a paused connection always held its
jobs.
:::

## Who signs a delivery

The delivery callback picks the signing service account in this order. The first rule that **names**
an account decides, and there is no fall-through past it:

1. The subscription's own `serviceAccountId`, when set.
2. The subscription's connection's service account. This is the normal case.
3. For a job with no subscription that names a connection itself, that connection's service account.
4. The application's oldest active service account, found through the subscription's application or,
   for a direct job, the first segment of the job's code.
5. Nobody: the delivery goes out unsigned, and the reason is recorded on the attempt.

An account that is named but inactive, or that has no webhook credentials, makes the delivery go out
**unsigned with a reason**; the platform never signs with some other account instead. A consumer that
verifies signatures then refuses it with `401`, and the job fails at once with the reason in the
attempt. A job's own `serviceAccountId` does not choose the signer.

**Why the connection signs.** The connection is where an operator chooses an account: the connection
form requires one, the subscription form does not ask. The consumer is configured with that account's
secret. Signing with any other account (the application's, say) would make every delivery fail
verification with a credential nobody chose.

## Defining them in code

Applications usually declare connections and subscriptions with
[definition sync](/guides/apps/sync-definitions/), and the platform makes its rows match:

- `POST /api/applications/{appCode}/connections/sync` creates, updates and (with `removeUnlisted`)
  removes the application's own connections. Every synced connection's service account is the
  application's provisioned service account, the one whose secret the application verifies
  deliveries with.
- `POST /api/applications/{appCode}/subscriptions/sync` does the same for subscriptions.

Rules that keep a sync safe:

- **Ownership.** A sync touches only rows of that application, that client (or no client), with
  source `CODE` or `API`. A row made in the console is never changed or removed by a sync.
- **Client scope.** A sync can name a client (`clientId`, by id or identifier slug); it then sees
  only that client's rows. Without one it manages the global rows.
- **Connections by code, not id.** A subscription names its connection with `connectionCode`. A bare
  code means a connection **owned by this application**; `sharedConnection: true` means a **shared**
  one. There is no fallback from one namespace to the other: if a later deploy created an
  application-owned connection with the same code as a shared one, a fallback would silently switch
  which credentials sign the deliveries.
- **Removal is guarded.** A connection sync whose `removeUnlisted` would remove a connection that a
  subscription still uses is refused as a whole (`CONNECTION_REFERENCED`).

**Why codes, not ids.** Ids are generated per environment, so an id written into code works in one
environment and nowhere else. Codes (and client identifiers) are chosen by people and are the same in
development, test and production, so one definition can be synced everywhere.

## Read next

- [Declare definitions in code](/guides/apps/sync-definitions/) and
  [configure pools and connections](/guides/admin/pools-and-connections/).
- [Dispatch jobs](/concepts/dispatch-jobs/), [ordering](/concepts/ordering/) and
  [delivery](/concepts/delivery/): what a subscription's settings do.
- [Principals: users, service accounts and OAuth clients](/concepts/principals/): the service
  accounts that sign.
- Decisions: [the connection's service account signs deliveries](/decisions/0018-connection-service-account-signs/),
  [application-owned connections and code-first sync](/decisions/0019-application-owned-connections/).
