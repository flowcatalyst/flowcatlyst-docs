---
title: "Concepts"
description: "Explanation pages: what each thing in FlowCatalyst is, why it is shaped that way and how it relates to the others, with suggested reading paths."
sources:
  - "plan/information-architecture.md (section 3)"
  - "src/content/docs/concepts/"
---

The Concepts pages explain **what** each part of FlowCatalyst is and **why** it is shaped the way it
is. They are written for developers and architects who build on the platform: read them before the
how-to [Guides](/guides/) and alongside the exact [Reference](/reference/). Each page ends with links
to the matching guide, reference and decision pages. How each component is built inside, and how to
run it, is in [Platform](/platform/) and [Operations](/operations/).

If you are new, read the [architecture overview](/overview/architecture/) and the
[glossary](/overview/glossary/) first.

## Tenancy and access

Who is who, what they can reach, and how they prove it.

| Page | What it explains |
|---|---|
| [Tenancy: clients, anchors and partners](/concepts/tenancy/) | Clients as tenants; the tiers anchor, partner and client; why reach is not authority |
| [Applications and integrations](/concepts/applications/) | What an application owns, its service account, entitlement per client |
| [Principals](/concepts/principals/) | Users, service accounts and OAuth clients; application-managed users and invitations |
| [Tokens: identity and authority](/concepts/tokens/) | The `id_token` as an assertion, the access token as a credential, and the claims that scope them |
| [Permissions and roles](/concepts/permissions-and-roles/) | Four-segment permissions, canonical role names, roles synced from code, delegation |
| [Sign-in and federation](/concepts/federation/) | Passwords, passkeys, organisation SSO and email-domain mappings |
| [Second factors and password policy](/concepts/second-factors/) | TOTP, email PIN, passkeys, password reset and login backoff |
| [Portal identity](/concepts/portal-identity/) | A separate identity plane for a client's own customers |
| [Field-worker identity](/concepts/field-workers/) | PIN sign-in on enrolled devices with device-bound sessions |

## The messaging model

How an event becomes a delivery, and what is guaranteed on the way. Start with the pipeline, then
follow a message through it.

| Page | What it explains |
|---|---|
| [The messaging pipeline](/concepts/messaging-overview/) | Every stage from producer commit to consumer delivery, with ordering, back-pressure, and locking |
| [Events and event types](/concepts/events/) | The event's fields, event types and schemas, and what ingest checks |
| [The transactional outbox](/concepts/outbox/) | Writing events in the producer's own transaction, and how the relay sends them |
| [Subscriptions and connections](/concepts/subscriptions-and-connections/) | Binding event types to an endpoint, and who signs and pauses delivery |
| [Dispatch jobs](/concepts/dispatch-jobs/) | One delivery of one payload: lifecycle, retries, recovery and operator actions |
| [Dispatch pools and back-pressure](/concepts/pools/) | Concurrency and rate limits, and why one slow consumer cannot starve the others |
| [Ordering and message groups](/concepts/ordering/) | FIFO within a group, the three dispatch modes, and `BLOCK_ON_ERROR` |
| [Delivery](/concepts/delivery/) | The request a consumer receives, the signature, and what each answer does |
| [Scheduled jobs](/concepts/scheduled-jobs/) | Cron firings, exactly one per tick, signed and acknowledged |
| [Processes](/concepts/processes/) | Named, diagrammed descriptions of business flows across several events |

## Capabilities

What the platform does beyond moving messages, and the conventions shared by everything.

| Page | What it explains |
|---|---|
| [Functions](/concepts/functions/) | First-party code run by the platform: versions, aliases, declared needs and the trust model |
| [The function stability promise](/concepts/function-stability/) | What will not change under a function author |
| [Ingestion](/concepts/ingestion/) | Bringing outside data in from files, queues, databases, APIs and HTTP |
| [Push to clients](/concepts/push/) | Server-sent events to browsers, apps and devices; topics, rules and tickets |
| [App updates](/concepts/app-updates/) | Signed Expo over-the-air updates, staged rollouts, rollbacks, and Android install links |
| [Feature flags](/concepts/feature-flags/) | Strictly typed BOOL and ENUM flags with targeting rules, percentage rollouts, and kill switches |
| [Platform configuration and secrets](/concepts/configuration-and-secrets/) | Configuration values per client, encrypted secrets and external references |
| [Audit, traces and logs](/concepts/observability-model/) | What is recorded, and how traces stay gated and time-boxed |
| [Identifiers](/concepts/identifiers/) | Time-sortable TSIDs with typed prefixes |
| [API surfaces and compatibility](/concepts/api-surfaces/) | The HTTP surfaces, who each is for, and what counts as a breaking change |
| [The write path: use cases](/concepts/write-path/) | One business operation as one use case, committed with its events and audit record |

## Reading paths

- **Publishing events from an application:** [messaging pipeline](/concepts/messaging-overview/),
  [events](/concepts/events/), [outbox](/concepts/outbox/), [write path](/concepts/write-path/), then
  [publish events with the outbox](/guides/apps/publish-events/).
- **Receiving deliveries:** [subscriptions and connections](/concepts/subscriptions-and-connections/),
  [delivery](/concepts/delivery/), [dispatch jobs](/concepts/dispatch-jobs/),
  [ordering](/concepts/ordering/), then [receive deliveries](/guides/apps/receive-webhooks/).
- **Signing users in:** [tenancy](/concepts/tenancy/), [principals](/concepts/principals/),
  [tokens](/concepts/tokens/), [permissions and roles](/concepts/permissions-and-roles/), then
  [use FlowCatalyst as your identity provider](/guides/apps/oidc-login/).
- **Running the platform:** [messaging pipeline](/concepts/messaging-overview/),
  [pools](/concepts/pools/), [ordering](/concepts/ordering/), then the
  [Platform components](/platform/) and [Operations](/operations/).

## Read next

- [Architecture overview](/overview/architecture/) and [components at a glance](/overview/components/).
- [Decisions](/decisions/): the recorded reasons behind the shapes described here.
