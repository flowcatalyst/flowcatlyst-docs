---
title: "Decisions"
description: "Architecture decision records: context, decision, consequences, alternatives, status, date and evidence."
---

Each record states the context, the decision, its consequences (good and bad), the alternatives considered, and links to the pages that describe the result. Dates are taken from the history of the relevant source; "approx." marks an inferred date. A record is marked Superseded when later work replaced it, and only ADR 0007 is at the moment; one is marked partly built where the decision stands but the implementation is incomplete.

| # | Title | Status | Area | Date |
|---|---|---|---|---|
| 0001 | [Session tokens are owned by sessiontoken](/decisions/0001-session-tokens-owned-by-sessiontoken/) | Accepted | Foundations and tooling | 2026-05-27 |
| 0002 | [A hand-written OIDC provider instead of a library](/decisions/0002-hand-written-oidc-provider/) | Accepted | Foundations and tooling | 2026-05-28 |
| 0003 | [The OpenAPI lockfile and the wire contract are the compatibility authority](/decisions/0003-openapi-lockfile-is-the-compat-authority/) | Accepted | Foundations and tooling | 2026-05-27 |
| 0004 | [One binary with subsystem toggles; configuration only from the environment](/decisions/0004-one-binary-subsystem-toggles/) | Accepted | Foundations and tooling | 2026-06-11 |
| 0005 | [Go for the platform](/decisions/0005-go-for-the-platform/) | Accepted | Foundations and tooling | 2026-10-19 |
| 0006 | [sqlc and goose over an ORM or DSL](/decisions/0006-sqlc-and-goose/) | Accepted | Foundations and tooling | 2026-05-27 |
| 0007 | [No foreign keys: invariants live in the domain](/decisions/0007-no-foreign-keys/) | Superseded by 0052 | Foundations and tooling | 2026-08-27 |
| 0008 | [Online schema changes on large tables](/decisions/0008-online-schema-changes/) | Accepted | Foundations and tooling | 2026-10-19 |
| 0009 | [No PostgreSQL extensions; partitioning in process](/decisions/0009-no-postgres-extensions/) | Accepted | Foundations and tooling | 2026-05-27 |
| 0010 | [TSIDs with typed prefixes](/decisions/0010-tsids-with-typed-prefixes/) | Accepted | Foundations and tooling | 2026-05-26 |
| 0011 | [A use case is one domain operation](/decisions/0011-use-case-is-one-domain-operation/) | Accepted | Foundations and tooling | 2026-06-25 |
| 0012 | [Transactional outbox on the producer side](/decisions/0012-transactional-outbox/) | Accepted | Messaging | approx. 2026-05 |
| 0013 | [Event schemas are documentation, not enforced at ingest](/decisions/0013-event-schemas-not-enforced/) | Accepted | Messaging | approx. 2026-05 |
| 0014 | [The router is a poller; a full pool defers instead of blocking the queue](/decisions/0014-router-is-a-poller/) | Accepted | Messaging | 2026-09-22 |
| 0015 | [ack=false means deferral, not failure](/decisions/0015-ack-false-means-deferral/) | Accepted | Messaging | approx. 2026-09 |
| 0016 | [BLOCK_ON_ERROR: the router ACKs untried siblings and the platform owns the re-queue](/decisions/0016-block-on-error/) | Accepted | Messaging | approx. 2026-09 |
| 0017 | [Leader-gated stream processor and dispatch scheduler for per-group FIFO in HA](/decisions/0017-leader-gated-processors/) | Accepted | Messaging | approx. 2026-05 |
| 0018 | [The connection's service account signs deliveries](/decisions/0018-connection-service-account-signs/) | Accepted | Messaging | 2026-09-22 |
| 0019 | [Application-owned connections and code-first sync by code](/decisions/0019-application-owned-connections/) | Accepted | Messaging | 2026-09-21 |
| 0020 | [Dispatch-job list reads are time-windowed](/decisions/0020-time-windowed-dispatch-reads/) | Accepted | Messaging | approx. 2026-10 |
| 0021 | [Tokens: the id_token is an assertion, the access token is a credential](/decisions/0021-id-token-assertion-access-token-credential/) | Accepted | Identity | approx. 2026-08 |
| 0022 | [2FA: a passkey does not exempt the password path](/decisions/0022-passkey-does-not-exempt-password/) | Accepted | Identity | 2026-06-05 |
| 0023 | [IdP domain mappings need an explicit scope](/decisions/0023-idp-mappings-explicit-scope/) | Accepted | Identity | 2026-09-15 |
| 0024 | [Out-of-scope principals answer 404](/decisions/0024-out-of-scope-principals-404/) | Accepted | Identity | 2026-11-06 |
| 0025 | [Canonical role names app:role with application-scope confinement](/decisions/0025-canonical-role-names/) | Accepted | Identity | approx. 2026-10-15 |
| 0026 | [A separate portal identity plane](/decisions/0026-separate-portal-identity-plane/) | Accepted | Identity | 2026-07-22 |
| 0027 | [Profile-only access for zero-role users](/decisions/0027-profile-only-access-for-zero-role-users/) | Accepted | Identity | 2026-09-11 |
| 0028 | [Field workers: platform-held PINs and device-bound sessions](/decisions/0028-field-workers-pins-and-device-sessions/) | Accepted | Identity | 2026-10-19 |
| 0029 | [Field sign-in: enrolment optional, badges, impersonation](/decisions/0029-field-sign-in-options/) | Accepted | Identity | 2026-11-06 |
| 0030 | [Functions are first-party code; the sandbox is for fault isolation](/decisions/0030-functions-are-first-party/) | Accepted | Functions | 2026-10-21 |
| 0031 | [One function contract, several engines](/decisions/0031-one-function-contract-several-engines/) | Accepted (partly built) | Functions | 2026-10-25 |
| 0032 | [JavaScript deadlines without a runtime-wide interrupt cost](/decisions/0032-javascript-deadlines/) | Accepted | Functions | 2026-10-20 |
| 0033 | [JVM functions are hosted by the ingestor runtime](/decisions/0033-jvm-functions-in-the-ingestor/) | Accepted | Functions | 2026-10-31 |
| 0034 | [A function's platform token is its application's service account](/decisions/0034-function-platform-token/) | Accepted | Functions | 2026-11-04 |
| 0035 | [Ingestion is a platform capability with a separate runtime](/decisions/0035-ingestion-is-a-platform-capability/) | Accepted | Ingestion and secrets | 2026-10-24 |
| 0036 | [HTTP ingestions replace ingest functions](/decisions/0036-http-ingestions-replace-ingest-functions/) | Accepted | Ingestion and secrets | 2026-10-31 |
| 0037 | [Failures are paced and stay visible](/decisions/0037-failures-are-paced-and-visible/) | Accepted | Ingestion and secrets | 2026-11-02 |
| 0038 | [Tracing is gated and time-boxed](/decisions/0038-tracing-is-gated-and-time-boxed/) | Accepted | Functions and ingestion | 2026-10-21 |
| 0039 | [External secret references are resolved at read time](/decisions/0039-external-secret-references/) | Accepted | Ingestion and secrets | 2026-11-04 |
| 0040 | [Platform-config secrets are encrypted at rest with an audited reveal](/decisions/0040-platform-config-secrets-encrypted/) | Accepted | Ingestion and secrets | 2026-10-23 |
| 0041 | [The console moves to templ and Datastar; the SPA is frozen](/decisions/0041-console-templ-and-datastar/) | Accepted | Console | 2026-10-24 |
| 0042 | [Definition export and import: codes not ids, UI only](/decisions/0042-definition-export-import/) | Accepted | Console | 2026-10-29 |
| 0043 | [Push over SSE: a signal not state](/decisions/0043-push-over-sse/) | Accepted | Push | 2026-11-08 |
| 0044 | [Framework: Go, Java and Rust as equal interchangeable peers](/decisions/0044-framework-java-reference-go-interchangeable/) | Amended | Framework | 2026-10-13 |
| 0045 | [Framework: settings are configuration, many-instance things are code](/decisions/0045-framework-config-vs-code/) | Accepted | Framework | 2026-10-14 |
| 0046 | [Framework UI: Nuxt UI primary, server-rendered optional](/decisions/0046-framework-ui-nuxt-primary/) | Accepted | Framework | 2026-10-14 |
| 0047 | [Money as an object with a string amount; UN/ECE Rec 20 units](/decisions/0047-money-and-units/) | Accepted | Framework | 2026-11-03 |
| 0048 | [i18n: flat JSON, named placeholders, CLDR plurals](/decisions/0048-i18n-flat-json/) | Accepted | Framework | 2026-11-03 |
| 0049 | [Conformance vectors: shared test files across Go, Java and Rust](/decisions/0049-conformance-java-writes-others-compare/) | Amended | Framework | 2026-10-12 |
| 0050 | [Embedded PostgreSQL for local development](/decisions/0050-embedded-postgres-for-local-dev/) | Accepted | Tooling | 2026-08-14 |
| 0051 | [Sign the received bytes; never re-serialise before signing](/decisions/0051-sign-the-received-bytes/) | Accepted | Tooling | 2026-05-26 |
| 0052 | [Foreign keys only on master data; none on transactional tables](/decisions/0052-foreign-keys-only-on-master-data/) | Accepted | Foundations and tooling | 2026-11-10 |
