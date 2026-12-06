---
title: Overview
description: What FlowCatalyst is, how it is put together, what is in the family and how mature each part is.
sources:
  - "go:README.md"
  - "go:docs/published/10-platform-overview.md"
---

FlowCatalyst is the cohesive, self-hosted platform foundation for multi-tenant, event-driven
business applications — running from a single binary on PostgreSQL.

Instead of wiring together separate auth servers, webhook routers, job schedulers, data ingestors,
feature flags, and admin consoles, FlowCatalyst puts them under one model of tenants, applications,
and permissions: reliable event routing with back-pressure and ordering, built-in OAuth2/OIDC
identity (including customer portal and field-worker sign-in), serverless functions, Apache Camel
data ingestion, real-time push, configuration and encrypted secrets, and one operator console with a
complete audit trail. Application frameworks for Go, Java, and Rust — plus SDKs across six languages
and field-device libraries — make building services on top of it fast and consistent.

Read these pages in order on a first visit:

| Page | Answers |
|---|---|
| [What is FlowCatalyst](/overview/what-is-flowcatalyst/) | The multi-service problem it solves, everything it takes off your applications, and its clean scope boundaries |
| [Architecture overview](/overview/architecture/) | The components, the stores, how an event travels end to end, identity, and deployment |
| [Components at a glance](/overview/components/) | Every running part in one table: toggle, state, and scaling |
| [The FlowCatalyst family](/overview/family/) | Application frameworks, SDKs, function SDKs, field libraries, and UI packages — and when to pick each |
| [Status and maturity](/overview/maturity/) | What is production-ready, in preview, or planned, and how each artifact is distributed |
| [Glossary](/overview/glossary/) | The shared vocabulary used across the platform and frameworks |

Ready to see it running? Start with [Install and run fcdev](/start/install-fcdev/) (under 5 minutes,
no Docker required), then build [Your first event](/start/first-event/).
