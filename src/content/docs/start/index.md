---
title: "Getting started"
description: "Tutorials for new developers: install the local platform, publish a first event, sign users in, run a function and build a first service."
sources:
  - "go:docs/releasing.md (Published artifacts; Java SDK (GitHub Packages))"
  - "go:README.md (Quick start)"
  - "go:cmd/fcdev"
---

In five minutes you can run the entire FlowCatalyst platform on your own machine — REST API,
OAuth2/OIDC provider, event router, web console, function runner, and an embedded PostgreSQL — from
a single binary (**`fcdev`**) with no Docker, no cloud account, and no shared infrastructure.

These hands-on tutorials take you from a clean terminal to working events, sign-in, serverless
functions, and a complete business service. Each one is a direct path with a clear outcome; turn to
[Guides](/guides/) for everyday variations and [Concepts](/concepts/messaging-overview/) for the
architecture behind them.

## The path

| Tutorial | You will | Time |
|---|---|---|
| [Install and run fcdev](/start/install-fcdev/) | Install the local platform, start it and sign in to the console. | 5 minutes |
| [Your first event, end to end](/start/first-event/) | Create an application, declare an event type and a subscription in code, publish through the outbox, and receive the signed webhook. | 20 minutes |
| [Sign users in with FlowCatalyst](/start/sign-in-users/) | Use the platform as your web application's identity provider, with roles in the token. | 20 minutes |
| [Your first function](/start/first-function/) | Scaffold, run and deploy code that the platform runs for you. | 15 minutes |
| [Your first service on the framework](/start/first-service/) | Build a small business service with the application framework (Java or Go). | 30 minutes |

Start with the first two in order: every later tutorial assumes a running `fcdev` and knows what an
application and its service account are. After that, take them in any order.

## Pick a language

Code samples come in tabs for **Go, Java, TypeScript, PHP (Laravel)** and **Rust**, where that SDK
supports the step. Choose a tab once and the site remembers it on every page. The Rust SDK is not
released yet; its samples are there for teams trying it from source.

| SDK | Install |
|---|---|
| Go | `go get github.com/flowcatalyst/go-sdk@v0.7.0` |
| Java | `io.flowcatalyst:flowcatalyst-sdk:0.0.38` from the GitHub Packages Maven registry `https://maven.pkg.github.com/flowcatalyst/flowcatalyst` (not Maven Central) |
| TypeScript | `npm install github:flowcatalyst/typescript-sdk#v0.29.0` (package `@flowcatalyst/sdk`) |
| PHP (Laravel) | Composer, from the `flowcatalyst/laravel-sdk` repository's tags (`^0.18`) |
| Rust | Not released; use `clients/rust-sdk` from a checkout |

The [SDK overview](/sdks/) has the full feature matrix.

## Before you begin

It helps to know three words, all explained in the [glossary](/overview/glossary/):

- **Application**: your software, as the platform knows it. It owns event types, roles,
  subscriptions and a service account.
- **Event**: a fact your application records ("order placed"), published once and delivered to every
  subscriber.
- **Dispatch job**: one delivery of something to one endpoint, with retries, ordering and a history.

If you want the big picture first, read [What is FlowCatalyst](/overview/what-is-flowcatalyst/) and
the [architecture overview](/overview/architecture/).
