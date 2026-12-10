---
title: "Changelog"
description: "Go SDK releases from v0.0.1 to v0.13.0, newest first, built from the release tags and the commits that changed the SDK, with the breaking changes called out."
sources:
  - "go: git tags pkg/fcsdk/v0.0.1 to v0.0.8 and go-sdk/v0.0.9 to v0.13.0"
  - "go: git log of pkg/fcsdk between each pair of tags"
  - "go:pkg/fcsdk/README.md (v0.13.0; v0.9.0; v0.3.0 to v0.6.0; Changes before 0.1.0)"
  - "go:pkg/fcsdk/client/subscriptions.go"
  - "go:pkg/fcsdk/client/connections.go"
  - "go:pkg/fcsdk/client/principals.go"
  - "go:pkg/fcsdk/outbox/payload.go"
  - "go:pkg/fcsdk/flags/flags.go"
  - "go:pkg/fcsdk/filesign/doc.go"
  - "go:pkg/fcsdk/client/retry.go"
  - "go:pkg/fcsdk/client/errors.go"
  - "go:pkg/fcsdk/webhook/delivery.go"
  - "go:docs/releasing.md (Go SDK)"
  - "go: commits c5018474, a7748549, ca89efcd and eb94615d (v0.0.18 to v0.1.0)"
  - "go: commits fc805c16 (v0.2.0), 7a1db01b (v0.7.0) and b0832de9 (v0.8.0)"
---

This is built from the release tags and the commits that touched the SDK between them. The SDK is
pre-1.0, so a release can contain breaking changes; they are marked **Breaking**. Dates are the tag
dates.

To move between releases, change the version in `go get github.com/flowcatalyst/go-sdk@vX.Y.Z`. The
module path changed once, at v0.0.9.

## v0.13.0 (2026-12-10)

- **Subscription and connection states** (ACTIVE, PAUSED, DISABLED). **Behaviour change:**
  `Subscriptions().Pause` now **holds** the subscription: jobs are still made for its events and wait,
  pending, until `Resume`. Before, a pause made no jobs; that is now `Subscriptions().Disable`, and
  `Subscriptions().Enable` turns it back on (events stay available for replay). `Connections().Disable`
  and `Enable` do the same for a connection: a disabled connection's subscriptions make no jobs, and a
  new dispatch job naming it is refused with `409 CONNECTION_DISABLED`. Both return the
  `*ConnectionResponse`, like `Pause` and `Activate`. `Resume` refuses a disabled subscription
  (`SUBSCRIPTION_DISABLED`) and `Enable` a paused one (`SUBSCRIPTION_PAUSED`); `Activate` and `Enable`
  on a connection likewise (`CONNECTION_DISABLED`, `CONNECTION_PAUSED`). `UpdateConnectionRequest.Status`
  accepts `DISABLED`. Needs a platform with these routes; see
  [subscription and connection states](/concepts/subscriptions-and-connections/#subscription-and-connection-states).
- **Delivery context data.** `webhook.Delivery` gains `ContextData` (the envelope's `contextData`: the
  event's context data, or a directly created dispatch job's metadata, in the order sent) and
  `ContextValue(key)`, the first entry's value. It is empty when absent, as from an older platform. A
  malformed `contextData` is a `DeliveryInvalidField` error.
- **Behaviour change: `_platform` names no client.** A writer configured with `outbox.PlatformClientCode`,
  or an event whose `ClientCode()` is `_platform`, now leaves `clientCode` out of event and audit-log
  payloads, as dispatch jobs and pushes already did. The platform skipped or refused such rows before.
- **Synthetic users.** `CreateUserRequest` gains `Synthetic` and `GeneratePassword`; `PrincipalResponse`
  gains `Synthetic` and `GeneratedPassword` (set only on a create that asked for one, shown once; never log
  it); `PrincipalFilters` gains `Synthetic`. `ResetPasswordRequest` gains `GeneratePassword`, and the new
  `Principals().ResetPasswordWithResponse` returns the generated password. Needs a platform with synthetic
  users.

## v0.12.1 (2026-12-10)

- The ingestion client's types gain `SignatureVerification` (`IngestionSignatureVerification`): an
  ingestion can require its inbound payloads or files to carry a valid signature.

## v0.12.0 (2026-12-10)

- **File signing.** The new package `filesign` signs and verifies files in `fc-file-sig/v1` (one file or
  a manifest of several), as a signed ZIP bundle, a detached sidecar or HTTP headers; classical EdDSA or
  RS256 by default, a classical plus ML-DSA-65 hybrid on request; verification against pinned keys or a
  cached JWKS. `filesign/cms` verifies SAP-style CMS (PKCS#7) signatures. See
  [file signing](/framework/core/file-signing/).
- Fixes to the `flags` client: the sync sends only flag metadata, and the event stream has size limits.

## v0.11.0 (2026-12-09)

- **Searchable keys in the definition sync.** `set.AddSearchableKey("order")` declares a key the platform
  indexes on events and dispatch jobs, so an operator can find a record by its value. The sync sends them
  after the event types (`sync.SearchableKeysOnly()` syncs only them, `Options.SyncSearchableKeys` switches
  the category off). Declare keys whose values identify one record or a few, such as an order number:
  a key is searchable from when it is declared, and earlier records are not indexed.

## v0.10.0 (2026-12-08)

- **ML-DSA-65 tokens.** `auth.NewTokenValidator` accepts exactly RS256, EdDSA and ML-DSA-65 (FIPS 204)
  and refuses `HS*`, `ES*`, `PS*` and `none` before looking up a key. A token that names a `kid` is
  verified by that key only. `TokenValidatorConfig.Now` sets the clock for tests.

## v0.9.0 (2026-12-08)

- **Usage records.** `outbox.NewUsage(meter, quantity, occurredAt)` and `WriteUsage` on `outboxpgx.Sink`
  and `outboxsql.Writer` write a `USAGE` row in your transaction; the platform counts it once. Needs a
  platform whose outbox processor knows `USAGE`.
- **Feature flags.** The new package `flags` is the client for the platform's flag store: sync the flags
  declared in code, fetch snapshots with ETag and `304`, watch the revision stream, and manage per-client
  overrides.
- **Client lifecycle.** `Applications().ListClientStates`, `GetClientState`, `ClaimClientOffboarding` and
  `ReportClientOffboarding`: what the platform says about each client of an application, and the
  offboarding claim and report.

## v0.8.0 (2026-12-02)

- **Typed webhook delivery envelope.** `webhook.Delivery[T]`, `webhook.RawDelivery`,
  `webhook.ParseDelivery[T]` and `*webhook.DeliveryError` (with `Code`, `Field`, and sentinel errors
  such as `ErrDeliveryMissingField`). Verify the HMAC signature over the raw request body, then parse
  the same bytes into a typed delivery envelope (`id`, `type`, `attemptNumber`, optional metadata and
  `data`). Absent and `null` optional fields decode to their zero value; unknown fields are ignored.
  Data-only subscriptions send the bare payload and should be unmarshalled directly without
  `ParseDelivery`.

## v0.7.0 (2026-11-30)

- `FieldPolicyResponse.LockedMembers`: the policy members the client does not let its applications override
  (set by platform administrators; read-only here). The SDK has no call to set an application's override; use
  the platform's `/api/field-policies/{clientId}/applications/{appCode}` routes.

## v0.6.0 (2026-11-26)

- **Field-worker unlock keys.** `FieldWorkers().ListUnlockKeys` and `RevokeUnlockKey` (on an already revoked
  key it ends the sessions the key left), `FieldUnlockKeyListResponse`; the device's `UnlockKey`; the policy's
  `UnlockKeysEnabled` and `UnlockKeyAttestation`. `PinReauthDays` accepts 0 and defaults to 0.
- `FieldPolicyResponse.ToRequest` and `FieldPolicies().Update`: read the policy, change it, write every field
  back. A policy `PUT` replaces the policy, so a request that leaves `UnlockKeysEnabled` out switches unlock
  keys off for the client, revokes its keys and signs those workers out. `Put` is unchanged and sends what it is
  given; prefer `Update`.

## v0.5.0 (2026-11-20)

- **Field-worker photos.** `FieldWorkers().SetPhoto` (raw image body, with its content type), `GetPhoto`
  (returns the bytes, an ETag, and whether the answer was not modified) and `RemovePhoto`;
  `FieldPolicies().DeletePhotos`; `FieldWorkerResponse.Photo`. `FieldPolicyResponse` and `PutFieldPolicyRequest`
  gain `PhotosEnabled` and `WorkerMaySetOwnPhoto` (a `PUT` replaces the policy: a field left out takes its
  default, `PhotosEnabled` true and `WorkerMaySetOwnPhoto` false). The client sends a body of bytes as it is
  and can read an answer of bytes.

## v0.4.0 (2026-11-19)

- **Behaviour change: a token verifies only in the spelling it was issued in.** `TokenValidator`,
  `HmacTokenValidator` and `FieldTokenVerifier` refuse a token whose segments are not canonical base64url:
  another last character with the same significant bits, `=` padding, `+` or `/`, a line break, or whitespace
  in the token (for a field token, `FieldReasonMalformed`). A DPoP proof so spelled, with its key's `x` or `y`
  so spelled, or with whitespace around it, is `FieldReasonInvalidProof`. Nothing the platform issues is
  affected; only a token someone re-spelled after it was issued, or one from a signer with a non-standard
  encoder, stops working. See [Wire conventions](/reference/wire-conventions/).
- **A field worker can be created without a code.** `EnsureFieldWorkerRequest.WorkerCode` is optional; left
  empty, the platform generates the code and `FieldWorkerResponse.WorkerCode` carries it. New
  `EnsureFieldWorkerRequest.IdempotencyKey` (only without a code): a repeat with the same key answers the same
  worker, and `Ensure` marks such a request repeatable.
- `PutFieldPolicyRequest.WorkerCodeDigits` and `FieldPolicyResponse.WorkerCodeDigits`: the number of digits of
  a generated worker code (3 to 6, default 3).

## v0.3.0 (2026-11-18)

- **Breaking: retries follow the request's repeatability.** Before, every request was retried on 408, 425, 429,
  500, 502, 503, 504 and on any transport error, so a `POST` the platform had applied was sent again when its
  answer was lost: a provisioning retried after a gateway 502 was refused 409 `ALREADY_PROVISIONED` and its
  one-time secrets were gone, and a create could make a duplicate. Now a `POST` or `PATCH` is not repeated after
  500, 502, 503, 504 or a transport failure after the request may have been sent. Only the syncs,
  `FieldTokens.Introspect` and `Router.InPipelineBatch` are marked repeatable. 408, 425, 429 and failures
  before sending are still retried for every request. See [Retries](/sdks/go/client-and-auth/#retries).
- **New `*client.OutcomeUnknownError` and `client.IsOutcomeUnknown`.** A non-repeatable request that ends with
  502, 503, 504 or a transport failure after sending returns it instead of the bare `*APIError` or transport
  error. It unwraps to them, so `errors.As(err, &apiErr)` still sees a 502. Test `client.IsOutcomeUnknown(err)`
  where you create or change something, read the state (for a provisioning, `Applications.GetServiceAccount`),
  and send again only if it was not applied. A `POST` that answers 500 is no longer retried.
- New `FlowCatalystClient.PostRepeatable` for a custom `POST` that is safe to send twice.
- **`WithTimeout` bounds each attempt**, not all attempts together, so a repeatable request that times out can
  be retried. With the defaults a call can take up to three timeouts plus the delays; bound the whole call with
  the context.
- `WithRetry(0, ...)` makes one request (it made none and returned nil).
- A `DELETE` that answers 404 on a retry after an unknown outcome succeeds.
- **`Applications.GetServiceAccount` is back**: `GET /api/applications/{id}/service-account` returns the
  application's `*ServiceAccountResponse` (no secret); 404 when the application is unknown or has no account;
  it needs read access to the application and `service-account:view`. The earlier advice to call
  `ServiceAccounts().Get` with the application's `serviceAccountId` was wrong: that is the id of the account's
  service principal, not of the service account, so the lookup answers 404.

## v0.2.0 (2026-11-18)

- `ServiceAccountCredentials.Webhook` (`*ServiceAccountWebhookSecrets`: `AuthToken` and `SigningSecret`):
  `Applications().ProvisionServiceAccount` returns the account's webhook credentials, once, in plaintext. It is
  nil from a platform that predates them. Re-provisioning is unchanged: 409 `ALREADY_PROVISIONED`, nothing
  rotated.
- `JwksCache.Register` starts a fetch in the background. `Get` still makes its own first fetch so the caller
  sees the error.

## v0.1.0 (2026-11-15)

- **Breaking: Go 1.27 or later.** The SDK now uses `github.com/lestrrat-go/jwx/v4` (v2 is deprecated), which needs
  Go 1.27 (jwx v4 needs an experiment flag on Go 1.26). The SDK's CI matrix and README say so.
- **Breaking: `auth.JwksCache.Get` returns jwx v4's `jwk.Set`**, not v2's. Nothing outside the SDK calls it in the
  platform. jwx v4 moved the key-set cache out of its core, so the SDK uses the project's `jwkfetch` module (and
  `httprc`, as before). The cache keeps its behaviour: the first fetch happens on first use, a failed first fetch keeps
  failing as a discovery error until `RefreshJWKS`, cached keys are served during an outage, and a rotation is seen only
  after a refresh.
- The MongoDB outbox reader moves to mongo-driver v2. The BSON written for every filter, update, sort and projection is
  byte-identical and documents decode the same.

## v0.0.20 (2026-11-15)

- Dependencies only: the SDK's direct dependencies moved to their latest releases (among them pgx 5.13.0, go-redis 9.23.0
  and jwx 2.1.7).

## v0.0.19 (2026-11-13)

Security fixes; behaviour changes:

- **`webhook.Verifier.Verify` and `webhook.Validator.Validate` return `ErrMissingSecret` for an empty secret**, before
  any other check. A verifier built from an unset environment variable no longer accepts requests signed with the empty
  key. Constructors are unchanged (no panic).
- **`scheduledjobs.Runner.ProcessSigned` verifies with `FLOWCATALYST_SIGNING_SECRET`** when `Builder.SigningSecret` was
  not called. A firing with a missing, invalid or stale signature is `ResultUnauthorized`; no handler runs and no lock is
  taken. With no secret from either source it still runs the firing and logs one warning per runner.
- New `Builder.RequireSignature()` (default off): with no resolvable secret `Process` and `ProcessSigned` return
  `ResultUnauthorized`.
- New `webhook.SigningSecretEnvVar` and `webhook.SigningSecretFromEnv()`.
- **Path segments are escaped** (`url.PathEscape`) in every `client` method that put a caller-supplied id, code, name or
  identifier into the URL path. Ids made of `[A-Za-z0-9_:-]` are unchanged on the wire.

## v0.0.18 (2026-11-10)

- Access-token claims: `AccessTokenClaims.Tier` (with a fallback to the legacy scope tier), `IsAnchor`, `IsPartner`,
  `IsClient`, `Permissions` and `HasPermission` from the scope, `ClientIDs` and `ClientCodes` from `id:code` entries, and
  `HasClientAccess` on the id.
- Scheduled-job runner: `Envelope.Concurrent` (no lock for a concurrent job unless `EnforceLock`), and
  `Builder.SigningSecret` with `Runner.ProcessSigned` (a bad or missing signature is refused).

## v0.0.17 (2026-11-09)

- **Push rows.** `outbox.TypePush`, `outbox.NewPush` and `outbox.PushRow`, and `WritePush` on both
  writers (`outboxpgx.Sink` and `outboxsql.Writer`). The row's message group is the topic unless set;
  on Postgres the insert also runs `pg_notify('fc_outbox_push')` so a listening relay delivers at once.
  A refused push is a `*outbox.PushError` with a code. See [Outbox](/sdks/go/outbox/#pushes).
- The conformance harness for plan-built rows reads `connectionId` and `idempotencyKey`.

## v0.0.16 (2026-11-08)

- **Dispatch jobs follow the framework's current vectors.** A job that names no client of its own now
  carries the writer's `ClientCode`, except under the platform client `_platform`. An idempotency key is
  written as given and must not be blank or longer than 100 bytes of UTF-8. `connectionId` and
  `idempotencyKey` come last in the payload.
- Field workers: an optional contact phone number (`PHONE_INVALID` for a malformed one).

## v0.0.15 (2026-11-06)

- Field workers can be **linked to a platform user** for audit correlation only (it grants nothing):
  `FieldWorkers().Link` and `Unlink`, `LinkedPrincipalID` on `FieldPrincipal`, and on the worker and
  introspection responses.

## v0.0.14 (2026-11-06)

- **Field tokens from unenrolled devices.** `FieldPrincipal.DeviceID` is empty and `DeviceMode` is
  `UNENROLLED` when the token's key is not an enrolled device.
- `FieldPrincipal.Actor` (from the token's `act` claim) and `Test` for test identities.
- Admin calls on `FieldWorkers()`: `IssueBadge`, `ListBadges`, `RevokeBadge`, `BulkIssueBadges`,
  `CreateSignInCode`.
- **Dispatch jobs send `connectionId` and `idempotencyKey`.** `DispatchJob` gains `ConnectionID` and
  `IdempotencyKey`, sent and validated.

## v0.0.13 (2026-11-03)

Behaviour changes:

- **`FieldTokenVerifier` requires `exp`.** A field token with no `exp` claim is refused as
  `invalid_token`.
- **`auth.FieldMiddleware` requires `FieldTokenVerifierConfig.BaseURL`** and panics at construction
  without it. The proof's `htu` is compared with `BaseURL` plus the request path; the `Host` and
  `X-Forwarded-Proto` fallback is gone.
- **`TokenValidator` accepts `token_use` `identity` again.** The allowlist is `api`, `identity` or absent;
  `field` and anything else stay refused. v0.0.12's refusal of `identity` was an unintended break.

## v0.0.12 (2026-11-03)

- **Field-worker identity.** `auth.FieldTokenVerifier`, `auth.FieldMiddleware` and `auth.FieldPrincipalFrom`
  verify a field access token (RS256, `typ fc-field+jwt`) and its ES256 DPoP proof.
- The admin client: `FieldWorkers()`, `FieldDevices()`, `FieldPolicies()` and `FieldTokens()`
  (introspection).
- `TokenValidator` now refuses `token_use` values that are not an API credential. (This refused
  `identity` too, which v0.0.13 reversed.)

## v0.0.11 (2026-11-01)

- Ingestions: a target has a `kind` (`DISPATCH_JOB` or `EVENT`), `dataOnly` and `wrapNonJson`; an event
  target omits the delivery fields. An HTTP source gains `accept` (content types and body).

## v0.0.10 (2026-10-30)

A version bump only; no SDK change is recorded between v0.0.9 and v0.0.10.

## v0.0.9 (2026-10-30)

- **New module path: `github.com/flowcatalyst/go-sdk`**, published to its own repository one commit per
  release. **Breaking** for imports only: change
  `github.com/flowcatalyst/flowcatalyst/pkg/fcsdk/...` to `github.com/flowcatalyst/go-sdk/...`.
- Ingestion responses carry `config`, `warnings` and `namesHidden` as the platform sends them.

## v0.0.8 (2026-10-30)

Under the old module path.

- **Breaking.** `IngestionsResource.Failures` takes `client.IngestionFailureFilters` (`Category`,
  `Undismissed`).
- Ingestion notices, drafts and the save outcome (`Save.Outcome`, `Save.AwaitingPromote`); versions
  carry `Draft` and `Digest`; failures carry `Category` and dismissal; `DismissFailure` and `Secrets`.
- `client.WithOnBehalfOf` sends `X-On-Behalf-Of` on platform-config set, delete and reveal, checked
  before sending.
- `SFTPSource.AcceptAnyHostKey`.
- Platform-config list rows name the client's identifier beside its stored id (`ClientIdentifier`).
- `RevealSecret` documents the reveal permissions and the linked-client confinement.

## v0.0.7 (2026-10-24)

- The **ingestion API**: `Ingestions()` and `IngestionSets()`.

## v0.0.6 (2026-10-23)

- **Platform-config reveal-secret**: `PlatformConfig().RevealSecret`, and `"***"` as the value of every
  SECRET property on reads.

## v0.0.5 (2026-10-19)

- The `/api/me` routes are checked against the OpenAPI lock.

## v0.0.4, v0.0.3, v0.0.2 (2026-10-15 to 2026-10-16)

Version bumps only; no SDK change is recorded in these three releases.

## v0.0.1 (2026-10-14)

The first tagged release. The SDK had just been made its own Go module (Apache-2.0) with a release
line, CI and a smoke test. It contained:

- The use-case envelope (`usecaseop`) and the pgx unit of work (`usecasepgx`).
- The outbox writers with rows following the shared vector, dispatch jobs, a `database/sql` writer
  (`outboxsql`) and MySQL support. Dispatch jobs on `usecaseop.Plan` (`Plan.Dispatch`).
- `sync` with connections, scheduled jobs, the OpenAPI document and docs, and principal-sync results.
- The platform `client`, with every DTO and method audited against the OpenAPI lock.
- `auth`, `webhook`, `scheduledjobs`, `tsid`, `cache` and `lock`.
- Database-backed tests moved to the nested `pkg/fcsdk/tests` module.

### Client changes made before v0.0.1

The platform client was audited method by method against the OpenAPI lock. These signatures changed
from the pre-release code, and they are the shape you get today:

- **204 routes return only `error`:** `Applications.Update`, `EnableForClient`, `DisableForClient`;
  `Clients.Update`, `EnableApplication`, `DisableApplication`, `UpdateApplications`;
  `DispatchPools.Update`, `Archive`, `Suspend`, `Activate`; `EventTypes.Update`; `Subscriptions.Update`;
  `Processes.Update`; `ScheduledJobs.Update`, `Pause`, `Resume`, `Archive`, `LogForInstance`,
  `CompleteInstance`.
- **`{id}` creates return `*CreatedResponse`:** `DispatchPools.Create`, `EventTypes.Create`,
  `Subscriptions.Create`, `Processes.Create`. `Connections.Create` returns the whole
  `*ConnectionResponse`.
- **Responses that were discarded are returned:** `Connections.Pause` and `Activate`;
  `Principals.AddRole`, `RemoveRole`, `SetRoles`, `GrantClientAccess`; `Principals.SyncUsers` returns
  `*SyncUsersResult` (`syncedEmails`); `Roles.ListForApplication` returns `[]RoleResponse`.
- **Routes the platform did not have were removed:** `Applications.GetServiceAccount` and
  `Applications.UpdateClientConfig` (use `GetClientConfig`, `EnableForClient` and `DisableForClient`).
  `GetServiceAccount` came back in v0.3.0, above, when the platform gained
  `GET /api/applications/{id}/service-account`. The advice given at the time, to read the account with
  `ServiceAccounts().Get` and the application's `serviceAccountId`, was wrong: that id is the service
  principal's, so the lookup answers 404. Point an application at an account with
  `Applications.LinkServiceAccount`.
- **Query parameters match the lock:** `Applications.List(ctx, appType, active)`, `Clients.List(ctx)`,
  `Connections.List(ctx, clientID, status)`, `EventTypes.List(ctx, *EventTypeFilters)`,
  `Processes.List(ctx, *ProcessFilters)`.
- **Wrong routes fixed:** `Processes.Archive` and `DispatchPools.Archive` call `/archive` (they had called
  the hard `DELETE`); `DispatchPools.Delete` is new.
- **Required request members are always sent**, including `false` where the platform requires the member.

## The SDK's own "Unreleased" note

The SDK's README still has an "Unreleased" section listing three behaviour changes. They are in
**v0.0.13**, above. Treat that section as stale.
