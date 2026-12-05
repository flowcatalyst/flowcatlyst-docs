---
title: "Flags"
description: "Feature flags in Java applications: OpenAPI models in the Java SDK and full in-memory evaluation, SSE watch, and DefinitionSync via the Java application framework."
sources:
  - "go:clients/java-sdk/openapi/openapi.json"
  - "fw:framework-core/src/main/java/io/flowcatalyst/framework/flags/Flags.java"
  - "fw:framework-flowcatalyst/src/main/java/io/flowcatalyst/framework/flowcatalyst/PlatformFlags.java"
---

:::note[Platform support]
The Java framework's feature-flags API and `PlatformFlags` driver ship in `v0.4.3`. Confirm your FlowCatalyst platform deployment includes the feature-flags API before enabling it in production.
:::

The Java SDK generates the typed OpenAPI request and response models for all platform feature flag endpoints (`/api/applications/{app}/flags/*` and `/api/admin/flags/*`) at compile time from the platform OpenAPI specification.

For full in-memory deterministic evaluation (`BOOL` and closed `ENUM`), ETag/304 conditional snapshots, SSE live watch invalidation, `DefinitionSync` integration, and the headless admin section, use the Java application framework modules:

- **`framework-core`** — `Flags`, typed `BoolFlag`, `EnumFlag`, `EvalContext`, in-memory evaluator and `FakeFlags`.
- **`framework-data`** — `DatabaseFlagStores` and `RedisFlagStores` for standalone PostgreSQL / Redis deployments.
- **`framework-flowcatalyst`** — `PlatformFlags` driver (`PlatformFlags.driver(fc.client())`) and automatic `DefinitionSync` (`Category.FLAGS`).
- **`framework-http`** — `FlagsAdmin` (`/api/admin/flags` operations and `declareOperatorsOnly` startup enforcement).

See [Framework feature flags](/framework/core/feature-flags/) and [Platform flags](/framework/flowcatalyst/platform-flags/) for complete Java wiring examples.
