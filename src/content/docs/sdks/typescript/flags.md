---
title: "Flags"
description: "Strictly typed BOOL and closed ENUM feature flags in @flowcatalyst/sdk: declarations, sync, ETag/304 snapshot caching, deterministic in-memory evaluation, and client-exposed bootstrap."
sources:
  - "go:clients/typescript-sdk/src/flags/index.ts"
  - "go:clients/typescript-sdk/src/index.ts"
  - "go:clients/typescript-sdk/tests/flags.test.ts"
---

:::note[Not released yet]
The flag client on this page is not in a released version of the SDK yet, and the platform API it calls
is not in a released platform version (checked 2026-12-07).
:::

The `flags` namespace exported from `@flowcatalyst/sdk` provides code-first flag declarations, definition sync, ETag/304 snapshot caching, delegated client overrides, and the deterministic in-memory evaluator pinned to the shared FlowCatalyst conformance vectors.

## Declare flags

```ts
import { FlowCatalystClient, flags } from '@flowcatalyst/sdk';

const expressCheckout = flags.boolFlag('checkout.express', false, {
  description: 'Enable one-click express checkout',
  lifecycle: 'RELEASE',
  governance: 'CLIENT_MANAGED',
  exposeToClient: true,
});

const routingEngine = flags.enumFlag(
  'routing.engine',
  ['standard', 'fast'] as const,
  'standard',
  {
    description: 'Route calculation engine',
    lifecycle: 'EXPERIMENT',
    governance: 'OPERATORS_ONLY',
  },
);
```

## Sync, refresh and evaluate

```ts
const ff = new flags.FeatureFlagsClient(client, 'orders', [
  expressCheckout,
  routingEngine,
]);

// Sync code declarations at start-up or deploy
await ff.syncDefinitions();

// Fetch snapshot (sends If-None-Match on subsequent refreshes; handles 304 Not Modified)
await ff.refresh();

const evalCtx: flags.EvalContext = {
  client: 'acme',
  principal: 'prn_0HZXEQ5Y8JY5Z',
  tier: 'CLIENT',
  roles: ['orders:manager'],
  attrs: { site: 'west' },
};

const enabled: boolean = ff.bool(evalCtx, expressCheckout);
const engine: 'standard' | 'fast' = ff.enumValue(evalCtx, routingEngine);
const detailed = ff.evaluate(evalCtx, expressCheckout); // { value, reason, ruleId }
```

## Bootstrap for browsers or mobile apps

```ts
const exposed = ff.evaluateClientExposed(evalCtx);
// { revision: number, flags: Record<string, boolean | string> }
```

Only flags declared with `exposeToClient: true` are included.

## Delegated client overrides

```ts
await ff.setClientOverride('checkout.express', 'acme', { value: true }, actingPrincipalId);
await ff.deleteClientOverride('checkout.express', 'acme', actingPrincipalId);
```

Both methods send `X-On-Behalf-Of` when `actingPrincipalId` is provided so the platform records the acting user in its audit log.
