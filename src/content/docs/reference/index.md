---
title: "Reference"
description: "Exact facts: the HTTP API, wire formats, token claims, error codes, identifiers, signatures, permissions, configuration and metrics. Generated from the source repositories wherever possible."
sources:
  - "plan/information-architecture.md"
---

The reference section is for looking things up. It states what the platform does, exactly, and leaves out
the reasons; for those, see [Concepts](/concepts/). Pages marked **generated** are produced from the source
repositories by `pnpm generate` and are never edited by hand: the platform's OpenAPI lockfile, the seeded
permissions and roles, the event types, the environment-variable document, the metrics registrations and the
command definitions. Every other page is written by hand and verified against the code.

If an older document and a reference page disagree, the reference page follows the code. If something is
planned or not built, the page says so.

## The HTTP surface

| Page | What it holds |
|---|---|
| [HTTP API](/reference/http-api/) | Every `/api` operation by tag, with parameters, request and response schemas and errors. **Generated** from `api/openapi.lock.json`. |
| [Routes outside the OpenAPI document](/reference/http-api/non-openapi/) | OAuth and OIDC, the `/auth` sign-in surface, the portal and field planes, delivery callbacks, the push gateway, the router API, health and metrics, and the cross-origin guards. |
| [Wire conventions](/reference/wire-conventions/) | Timestamps, nulls, empty collections, enums, pagination and what counts as a breaking change. |
| [Error codes](/reference/errors/) | The error envelope, the status mapping, the other error shapes and the catalogue of codes. |

## Identity and access

| Page | What it holds |
|---|---|
| [Token claims](/reference/tokens-and-claims/) | Every claim of the access token, id_token, session, portal and field tokens; lifetimes; what a verifier must check. |
| [Permissions catalogue](/reference/permissions/) | Every platform permission, grouped by context, with the roles that hold it. **Generated.** |
| [Built-in roles](/reference/roles/) | Each built-in role with its permissions. **Generated.** |
| [ID prefixes](/reference/identifiers/) | The TSID layout, every typed prefix, and a decoder. |
| [Field identity protocol](/reference/field-protocol/) | The device-facing `/field/*` protocol, DPoP proofs, sessions and the WebView bridge. |

## Messaging and delivery

| Page | What it holds |
|---|---|
| [Delivery and webhook signatures](/reference/webhook-signatures/) | The headers, the signing string, the replay window, the mediation response, test vectors and verification code in every SDK language. |
| [Push wire format](/reference/push-wire/) | Server-sent-event frames, topics, tickets, replay and the gateway's publish endpoint. |
| [Cron syntax](/reference/cron/) | Six-field, seconds-first expressions, with next-firing examples. |
| [Platform event types](/reference/platform-events/) | The events the platform itself emits, with their fields. **Generated.** |

## Functions and ingestion

| Page | What it holds |
|---|---|
| [Function describe document and ABI](/reference/functions/describe/) | The describe fields, ABI v1, host calls and limits. |
| [Function control-plane protocol](/reference/functions/control-plane/) | Desired state, heartbeat, capabilities, artifacts, emit, dispatch, token and trace-log. |
| [Ingestion definition format](/reference/ingestion/definition/) | Every field of a definition file, per source kind. |
| [Ingestor runtime contract](/reference/ingestion/runtime-contract/) | Poll, leases, report, jobs, secrets and the HTTP listener. |

## Operating the platform

| Page | What it holds |
|---|---|
| [Environment variables](/reference/environment/) | Every variable of `fc-server` and `fcdev`, with defaults and aliases. **Generated.** |
| [Metrics](/reference/metrics/) | Prometheus metrics: name, type, labels, meaning. **Generated.** |
| [fcdev CLI](/reference/fcdev-cli/) | Every `fcdev` command and flag. **Generated.** |
| [MCP tools](/reference/mcp-tools/) | The tools the read-only MCP server exposes. **Generated.** |

## Packages, framework and tests

| Page | What it holds |
|---|---|
| [Packages and versions](/reference/packages/) | Every package and module, how to install it, and its current version. |
| [Framework configuration keys](/reference/framework-config/) | Every key the application framework declares, per module. |
| [Conformance vectors](/reference/conformance-vectors/) | The shared test vectors, who writes them and who compares. |

## Conventions on these pages

- Field names are shown as they appear on the wire (`camelCase` in JSON). Timestamps are RFC 3339 with
  microseconds unless a page says otherwise; see [Wire conventions](/reference/wire-conventions/).
- Identifiers are TSIDs with a three-letter prefix; see [ID prefixes](/reference/identifiers/).
- Code samples use the same synced language tabs as the rest of the site.
