---
title: "Guides"
description: "Task-focused how-to guides: building applications on the platform, field-worker apps, functions, ingestion, push, administering a platform, and local development."
sources:
  - "plan/information-architecture.md (section 5)"
---

Task-focused how-to guides that take you straight to working code. Each guide focuses on one job,
with synced language tabs (**Go, Java, TypeScript, PHP, Rust**) — choose your language once and
every page follows. New to FlowCatalyst? Start with the hands-on tutorials in
[Getting started](/start/), or browse [Concepts](/concepts/messaging-overview/) for the architecture
behind each feature.

## Building applications on the platform

For developers whose application publishes events, receives deliveries, signs users in, or calls the
platform API.

| Guide | Use it to |
|---|---|
| [Register an application and get credentials](/guides/apps/register-application/) | Create the application and its service account, and get a client id and secret. |
| [Publish events with the outbox](/guides/apps/publish-events/) | Write events and dispatch jobs in your own transaction and relay them. |
| [Declare definitions in code](/guides/apps/sync-definitions/) | Keep event types, connections, subscriptions, roles, pools, scheduled jobs, processes and docs in code and sync them. |
| [Receive deliveries and verify signatures](/guides/apps/receive-webhooks/) | Accept dispatch-job deliveries, verify them and answer correctly. |
| [Run work on a schedule](/guides/apps/scheduled-jobs/) | Receive scheduled-job firings, report completion, and fire jobs on demand. |
| [Call the platform API as a service account](/guides/apps/call-the-api/) | Get and cache tokens with client credentials and call `/api`. |
| [Use FlowCatalyst as your app's identity provider](/guides/apps/oidc-login/) | Sign users in with OIDC, keep sessions, and protect web and API routes. |
| [Define and check permissions in code](/guides/apps/permissions-in-code/) | Declare roles and permissions in code, sync them, and check them at runtime. |
| [Create users and invitations from your app](/guides/apps/users-and-invitations/) | Create users and send invitations without the console. |
| [Show your application's own events, jobs and users](/guides/apps/app-admin-pages/) | Build admin pages on application-scoped reads. |
| [Build a customer portal](/guides/apps/portal/) | Sign a client's customers in through the portal identity plane. |
| [Read configuration and secrets from code](/guides/apps/platform-config/) | Read platform configuration values and reveal secrets, audited. |
| [Ship over-the-air updates to a phone app](/guides/apps/app-updates/) | Publish signed Expo updates, stage rollouts, roll back, and share Android install links. |
| [Use feature flags from code](/guides/apps/feature-flags/) | Declare, sync, cache, and evaluate typed BOOL and ENUM flags across Go, Java, TypeScript, and PHP. |
| [Run an isolated platform for end-to-end tests](/guides/apps/e2e-platform/) | Start a throwaway platform for a test suite. |

## Field-worker apps

For apps used by field workers (for example drivers or warehouse staff) on enrolled devices.

| Guide | Use it to |
|---|---|
| [Choosing a field library](/guides/field/overview/) | Pick between the web, WebView, React Native and native Android libraries. |
| [Enrol a device and sign in](/guides/field/enrol-and-sign-in/) | Enrol a device and sign a worker in with a PIN or badge. |
| [Verify field tokens in your backend](/guides/field/backend/) | Check device-bound field tokens and their proofs. |
| [Manage workers, devices, badges and impersonation](/guides/field/admin/) | Administer the field identity plane. |
| [Live job updates for field devices](/guides/field/push/) | Push changes to field devices. |

## Functions

For code the platform runs for you: webhooks, subscribers and scheduled work without a service of
your own.

| Guide | Use it to |
|---|---|
| [Write a function](/guides/functions/write/) | Write a function in TypeScript, Go, Rust or Java. |
| [Develop locally with fcdev fn dev](/guides/functions/local-loop/) | Build, serve, watch and send requests on your machine. |
| [Declare endpoints, auth, subscriptions and schedules](/guides/functions/declare/) | Write the describe document. |
| [Publish, promote and use aliases](/guides/functions/deploy/) | Move versions through environments. |
| [Create a dispatch job from a function](/guides/functions/dispatch/) | Hand work on with `fn.dispatch`. |
| [Call another service with a platform token](/guides/functions/platform-token/) | Use the host-minted token. |
| [Switch on trace logs and read them](/guides/functions/trace/) | Debug a running function with gated traces. |
| [Give a function secrets and config](/guides/functions/secrets/) | Supply configuration and secrets safely. |

## Ingestion

For bringing outside data in: files, feeds, queues and HTTP pushes, turned into dispatch jobs or
events.

| Guide | Use it to |
|---|---|
| [Define, test and go live with an ingestion](/guides/ingestion/first-ingestion/) | Take a first ingestion from definition to live. |
| [Accept data over HTTP](/guides/ingestion/http/) | Receive pushed data with auth, content rules and rate limits. |
| [Definition files and sets for many clients](/guides/ingestion/definitions-and-sets/) | Manage the same ingestion for many clients. |
| [Custom Camel routes](/guides/ingestion/camel-routes/) | Go beyond the built-in source kinds. |
| [Write an extension](/guides/ingestion/extensions/) | Add a new source kind. |
| [Troubleshoot ingestion](/guides/ingestion/troubleshoot/) | Find failures, notices and traces. |
| [Ingestion under fcdev](/guides/ingestion/fcdev/) | Run ingestions locally with `fcdev ingest`. |

## Push

For telling screens that something changed, over server-sent events.

| Guide | Use it to |
|---|---|
| [Push from a use case and listen in the browser](/guides/push/publish-and-subscribe/) | Publish a push with the change and subscribe in the client. |
| [Topics, rules and tickets](/guides/push/topics-and-tickets/) | Decide who may listen to what. |

## Administering a platform

For platform and client administrators working in the console.

| Guide | Use it to |
|---|---|
| [Onboard a client and entitle applications](/guides/admin/clients-and-applications/) | Add a tenant and give it applications. |
| [Users, roles and delegation](/guides/admin/users-and-roles/) | Manage users and let client administrators manage their own. |
| [Connect an organisation's SSO](/guides/admin/identity-providers/) | Add an identity provider, email domains and role sync. |
| [Find, requeue, redrive, cancel and edit dispatch jobs](/guides/admin/dispatch-operations/) | Operate on deliveries. |
| [Configure pools and connections](/guides/admin/pools-and-connections/) | Pace and pause delivery. |
| [Copy definitions between environments](/guides/admin/export-import/) | Export and import definitions. |
| [Manage configuration and reveal secrets](/guides/admin/platform-config/) | Edit platform configuration. |

## Local development

For working with `fcdev` on your own machine.

| Guide | Use it to |
|---|---|
| [fcdev day to day](/guides/local/fcdev-everyday/) | Start, stop, reset, relay an outbox, read logs and upgrade. |
| [Add PostGIS to the embedded Postgres](/guides/local/postgis/) | Use PostGIS in a database on the embedded server. |
| [Work against a remote platform](/guides/local/remote-profiles/) | Point `fcdev fn` and `fcdev ingest` at a shared platform. |

## Not finding it?

- The exact shape of something (an endpoint, a claim, an environment variable, an error code) is in
  [Reference](/reference/).
- Per-language API orientation is in [SDKs and libraries](/sdks/).
- Building a whole business service is covered by the [application framework](/framework/).
- Running the platform in production is in [Operations](/operations/).
