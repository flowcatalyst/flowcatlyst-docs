---
title: Overview
description: What FlowCatalyst is, how it is put together, what is in the family and how mature each part is.
sources:
  - "go:README.md"
  - "go:docs/published/10-platform-overview.md"
---

FlowCatalyst is an event-driven integration platform. Applications publish business events into
it; it routes them through subscriptions and delivers them as signed HTTP requests with retries,
ordering within message groups, rate limits and a full audit trail. Beside that messaging core it
is the identity provider the same applications share. SDKs in six languages, field-device
libraries and an application framework in Go, Java and Rust connect applications to it.

Read these pages in order on a first visit:

| Page | Answers |
|---|---|
| [What is FlowCatalyst](/overview/what-is-flowcatalyst/) | Which problem it solves, what it takes off each application, what it is not |
| [Architecture overview](/overview/architecture/) | The components, the stores, how an event travels end to end, identity, deployment |
| [Components at a glance](/overview/components/) | Every running part in one table: toggle, state, scaling |
| [The FlowCatalyst family](/overview/family/) | The SDKs, function SDKs, field libraries, frameworks and UI packages, and which to use when |
| [Status and maturity](/overview/maturity/) | What is built, in preview, parked or planned, and how each part is distributed |
| [Glossary](/overview/glossary/) | The vocabulary used everywhere else on this site |

To try it, go to [Install and run fcdev](/start/install-fcdev/), then
[Your first event](/start/first-event/).
