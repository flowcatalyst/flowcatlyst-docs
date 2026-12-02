---
title: "Flags"
description: "Feature flags in Java applications: OpenAPI models in the Java SDK and full in-memory evaluation, SSE watch, and DefinitionSync via the Java application framework."
sources:
  - "go:clients/java-sdk/openapi/openapi.json"
  - "fw:framework-flags/"
  - "fw:framework-flowcatalyst/src/main/java/io/flowcatalyst/framework/flowcatalyst/PlatformFlags.java"
---

:::note[Not released yet]
Feature flags are on the development line of the platform, the SDKs and the framework, and are not in a
released version yet (checked 2026-12-02).
:::

The Java SDK generates the typed OpenAPI request and response models for all platform feature flag endpoints (`/api/applications/{app}/flags/*` and `/api/admin/flags/*`) at compile time from the platform OpenAPI specification.

For full in-memory deterministic evaluation (`BOOL` and closed `ENUM`), ETag/304 conditional snapshots, SSE live watch invalidation, `DefinitionSync` integration, and the headless `flagsadmin` module, use the Java application framework modules:

- **`framework-flags`** — typed `BoolFlag`, `EnumFlag`, `EvalContext`, in-memory evaluator and `FakeFlags`.
- **`framework-flowcatalyst`** — `PlatformFlags` driver (`PlatformFlags::fromLookup`) and automatic `DefinitionSync` (`Category.FLAGS`).
- **`framework-flags-admin`** — `/api/admin/flags` operations and `operatorsOnly()` startup enforcement.

See [Framework feature flags](/framework/core/feature-flags/) and [Platform flags](/framework/flowcatalyst/platform-flags/) for complete Java wiring examples.
