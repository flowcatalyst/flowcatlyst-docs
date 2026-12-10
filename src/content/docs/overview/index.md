---
title: Overview
description: An overview of FlowCatalyst — one self-hosted platform for multi-tenant events, sign-in, functions, ingestion, and operator tooling on PostgreSQL.
sources:
  - "go:README.md"
  - "go:docs/published/10-platform-overview.md"
---

FlowCatalyst brings everything multi-tenant business applications share into one fast, self-hosted
binary on PostgreSQL: reliable event delivery, built-in sign-in and permissions, serverless
functions, data ingestion, live push, feature flags, encrypted secrets, and one operator console
with full audit trails. Paired with Go, Java, and Rust frameworks and SDKs across six languages,
your team can focus on business logic from day one.

Start with these pages:

| Page | Covers |
|---|---|
| [What is FlowCatalyst](/overview/what-is-flowcatalyst/) | Why teams use FlowCatalyst, what it handles for your apps, and key design choices |
| [Architecture overview](/overview/architecture/) | How events flow end to end, how identity fits alongside messaging, and how to deploy it |
| [Components at a glance](/overview/components/) | Every subsystem in one table: toggle, state, and scaling |
| [The FlowCatalyst family](/overview/family/) | Frameworks, SDKs, function SDKs, field libraries, and UI kits — and when to pick each |
| [Status and maturity](/overview/maturity/) | Release versions and status across the platform, SDKs, and frameworks |
| [Glossary](/overview/glossary/) | Shared vocabulary across the platform and frameworks |

Want to try it right now? Run [Install and run fcdev](/start/install-fcdev/) (under 5 minutes, no
Docker required), then build [Your first event](/start/first-event/).
