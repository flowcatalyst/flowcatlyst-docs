---
title: "Flags"
description: "Syncing feature flag definitions, fetching conditional ETag/304 snapshots, streaming live watch events, and setting delegated client overrides with the Go SDK."
sources:
  - "fw:docs/contracts/flags.md"
  - "fw:go/flowcatalyst/platformflags.go"
  - "go:pkg/fcsdk/sync/definitions.go"
  - "go:pkg/fcsdk/client/client.go"
---

:::note[Not released yet]
The flag client on this page is not in a released version of the SDK yet, and the platform API it calls
is not in a released platform version (checked 2026-12-07).
:::

The Go SDK provides two surfaces for FlowCatalyst feature flags:

1. **Definition sync (`pkg/fcsdk/sync`):** declare `BOOL` and closed `ENUM` flags alongside roles, event types and subscriptions in a `sync.DefinitionSet`.
2. **Runtime resource client (`pkg/fcsdk/flags`):** fetch conditional snapshots (`ETag` / `304 Not Modified`), open the SSE watch stream, and manage delegated client overrides with `X-On-Behalf-Of`.

If your service uses the Go application framework, prefer [Platform flags](/framework/flowcatalyst/platform-flags/) (`flowcatalyst.PlatformFlags` + `go/flags`), which wraps this wire protocol with an atomic in-memory snapshot evaluator, health check, metrics and `flagsadmin`.

## Declare and sync flags

```go
set := sync.ForApplication("orders").
	AddFeatureFlag(sync.MakeBoolFlag("checkout.express", false).
		WithDescription("Enable one-click express checkout").
		WithLifecycle("RELEASE").
		WithGovernance("CLIENT_MANAGED").
		WithExposeToClient(true).
		WithReviewAfter("2026-12-31")).
	AddFeatureFlag(sync.MakeEnumFlag("routing.engine", []string{"standard", "fast"}, "standard").
		WithDescription("Route calculation engine").
		WithLifecycle("EXPERIMENT").
		WithGovernance("OPERATORS_ONLY"))

res := sync.NewSynchronizer(fcClient).Sync(ctx, set, sync.DefaultOptions())
```

## Fetch snapshots and watch live changes

```go
flagsClient := flags.New(fcClient)

// Conditional snapshot fetch (returns changed=false on 304 Not Modified)
snap, changed, err := flagsClient.FetchSnapshot(ctx, "orders", currentRevision)
if err != nil {
	return err
}
if changed {
	currentRevision = snap.Revision
	// update local cache
}

// Subscribe to live revision invalidations over SSE
err = flagsClient.Watch(ctx, "orders", func(revision string) {
	// trigger conditional FetchSnapshot refresh
})
```

## Delegated client overrides

```go
oboCtx := client.WithOnBehalfOf(ctx, actingPrincipalID)

_, err := flagsClient.SetClientOverride(oboCtx, "orders", "checkout.express", "acme",
	&flags.SetClientOverrideRequest{Value: false})

err = flagsClient.DeleteClientOverride(oboCtx, "orders", "checkout.express", "acme")
```

Note that `SetClientOverrideRequest` uses explicit JSON marshalling so setting `Value` to `false` is always transmitted rather than omitted.
