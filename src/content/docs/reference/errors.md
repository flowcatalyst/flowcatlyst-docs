---
title: "Error codes"
description: "The error envelope, which status each kind of failure maps to, the other error shapes (OAuth, bearer middleware, rate limits, cross-origin guards) and the catalogue of codes the platform returns."
sources:
  - "go:internal/platform/fieldauth/endpoints.go (pinResetRequired)"
  - "go:internal/platform/shared/httperror/httperror.go"
  - "go:internal/platform/shared/httpcompat/httpcompat.go"
  - "go:internal/platform/shared/middleware/middleware.go"
  - "go:internal/platform/shared/middleware/crossorigin.go"
  - "go:internal/platform/shared/ratelimit/ratelimit.go"
  - "go:internal/platform/auth/oauthapi/token.go"
  - "go:pkg/fcsdk/usecase/error.go"
  - "go:pkg/fcsdk/ERRORS.md"
  - "go:internal/platform/function/operations/dispatch_connection.go"
  - "go:internal/platform/ingestion/runtime_owner.go"
  - "go:internal/platform/appupdate"
  - "go:internal/platform/credentialpublish"
  - "go:internal/platform/fieldidentity"
  - "go:docs/wire-contract.md (Error envelope; Authentication)"
  - "go:api/openapi.lock.json"
---

Almost every error the platform API returns has one shape and is built the same way: a use case
(or a handler) raises an error with a **kind** and a **code**, and the HTTP layer turns the kind
into a status. This page lists the envelope, the mapping, the exceptions, and the codes.

For the per-operation list of codes an endpoint can answer, see the [HTTP API reference](/reference/http-api/).
For how SDK clients surface these errors, see each SDK's page.

## The envelope

```json
{
  "error": "VALIDATION_ERROR",
  "message": "Event type code is required"
}
```

| Field | Type | Meaning |
|---|---|---|
| `error` | string | The error **code**: stable, `SCREAMING_SNAKE_CASE`. Branch on this, never on `message`. |
| `message` | string | Human-readable text. Not stable; do not parse it. |
| `details` | object, optional | Extra structured facts. Absent unless the error defines some (for example `FILTER_MATCH_CHANGED` carries counts, `PIN_POLICY` carries `violations[]`). |

A request that fails body or parameter validation inside the HTTP framework is `400` with code
`VALIDATION` and the failing fields under `details.errors`, each `{message, location?, value?}`.

A server error (`5xx`) hides its cause on the wire. The code is the use case's own code (for
example `PERSIST`), the message is generic, and the cause is logged by the server.

## Status mapping

The status comes from the error's kind, not from the individual code.

| Kind | Status | Typical use |
|---|---|---|
| Validation | 400 | Malformed or missing input, a value the rules refuse. |
| Unauthenticated (the middleware) | 401 | No, expired or invalid credential. |
| Authorization | 403 | Authenticated but not permitted: missing permission, wrong client or application scope. |
| Not found | 404 | The record does not exist, or exists outside what the caller may see. Codes are `<Resource>_NOT_FOUND`. |
| Conflict, business rule | 409 | A uniqueness clash, or an operation the record's state refuses. |
| Too many requests | 429 | A rate limit. Carries `Retry-After`. |
| Internal | 500 | Anything unexpected. |

There is no `422` in the platform API's mapping. (The field-worker `/field/*` plane uses 422 for a
few documented cases, see [Field identity protocol](/reference/field-protocol/).)

Two conventions help when a code is not in the lists below:

- A code ending `_NOT_FOUND` is a `404`; the prefix is the resource: `Application_NOT_FOUND`,
  `Event_NOT_FOUND`, `DispatchJob_NOT_FOUND`, `Principal_NOT_FOUND`.
- A code ending `_EXISTS` is a `409`.

Where an unauthorised caller must not learn that a record exists, the answer is the same `404` a
missing record gives. Application-scoped credentials asking about another application get
`Application_NOT_FOUND` on the application admin routes, for the same reason.

## Errors that do not use the envelope

| Where | Status | Body | Notes |
|---|---|---|---|
| Bearer-token middleware on `/api/*` | 401 | `{"error":"invalid_token","error_description":"..."}` | RFC 6750 style, with `WWW-Authenticate: Bearer error="invalid_token"`. The `error` is lower-case and there is no `message`. |
| Rate limits on `/auth/*`, `/portal/auth/*`, password reset and similar | 429 | `{"error":"TOO_MANY_REQUESTS","message":"..."}` | Carries `Retry-After` in seconds. |
| `/oauth/token`, `/oauth/authorize`, `/oauth/revoke`, `/oauth/introspect` | 400, 401, 429 | `{"error":"invalid_grant","error_description":"..."}` | RFC 6749 shape. Codes seen: `invalid_request`, `invalid_client`, `invalid_grant`, `unauthorized_client`, `unsupported_grant_type`, `unsupported_response_type`, `invalid_scope`, `login_required`, `server_error`, and `rate_limit_exceeded` (429 with `Retry-After`). Responses carry `Cache-Control: no-store`. |
| Session-cookie writes and sign-in routes | 403 | `CROSS_ORIGIN_REQUEST` | A browser request from another origin. See [Routes outside the OpenAPI document](/reference/http-api/non-openapi/). |
| Same | 415 | `UNSUPPORTED_MEDIA_TYPE` | A body that is not `application/json`. |
| SSO callback | 400 | `LOGIN_NOT_STARTED_HERE` | The browser did not start this sign-in. |
| Unknown path under `/api`, `/bff`, `/oauth`, `/.well-known`, `/control`, `/q` | 404 | `NOT_FOUND` | |
| Field plane (`/field/*`) | various | `{"error": CODE, "message"}` plus DPoP challenge headers | See [Field identity protocol](/reference/field-protocol/). |
| Ingestion HTTP listener | various | `{"error": CODE, "message"?}` | See [Ingestor runtime contract](/reference/ingestion/runtime-contract/). |

## Catalogue of codes

The codes below are the ones raised by platform use cases and handlers, grouped by the kind (and
therefore status) they are raised with. A code can appear in several operations; the operation's
entry in the [HTTP API reference](/reference/http-api/) says which. Codes are part of the wire
contract: they are not renamed.

Codes raised on the field-worker device plane (`/field/*`: the unlock-key, photo and sign-in refusals such
as `UNLOCK_KEYS_DISABLED`, `WORKER_LOCKED` and `PHOTO_UNSUPPORTED_TYPE`) are listed with their statuses on
[Field identity protocol](/reference/field-protocol/).

Internal consistency failures (codes beginning `CORRUPT_` and `INVARIANT_`, raised when a stored
value does not parse as its enum) are `500`s and are not listed.

<details>
<summary>Validation, 400</summary>

`ALIAS_PREFIXES_REQUIRE_LIVE`, `ALL_APPLICATIONS_WITH_APPLICATION_ID`, `ALREADY_DECIDED`, `ANCHOR_DOMAIN_REQUIRED`, `APPLICATION_CODE_REQUIRED`, `APPLICATION_ID_REQUIRED`, `APPLICATION_NOT_FOUND`, `APPLICATION_REQUIRED`, `APPLICATION_SERVICE_ACCOUNT_REQUIRED`, `APPLICATION_TYPE_INVALID`, `APP_CODES_REQUIRED`, `APP_CODE_REQUIRED`, `ARTIFACT_TOO_LARGE`, `BADGE_ID_REQUIRED`, `CAPABILITIES_INVALID`, `CATEGORY_REQUIRED`, `CLIENT_AUTH_METHOD_NOT_OIDC`, `CLIENT_ID_REQUIRED`, `CLIENT_NAME_REQUIRED`, `CLIENT_NOT_ALLOWED`, `CLIENT_REQUIRED`, `CODE_INVALID`, `CODE_REQUIRED`, `CODE_TOO_LONG`, `CONFIG_SECTION_RESERVED`, `CONNECTION_MISMATCH`, `CONNECTION_REQUIRED`, `CONNECTION_SCOPE_MISMATCH`, `CONTENT_TYPE_INVALID`, `CREDENTIAL_ID_REQUIRED`, `CREDENTIAL_PUBLISHING_LINKED`, `CREDENTIAL_PUBLISHING_NOT_CONFIDENTIAL`, `CREDENTIAL_PUBLISHING_PATH_INVALID`, `CREDENTIAL_PUBLISHING_UNAVAILABLE`, `CRONS_REQUIRED`, `CRON_INVALID_SHAPE`, `CURSOR`, `CURSOR_INVALID`, `CUSTOMER_REQUIRED`, `DESCRIBE_FAILED`, `DESCRIBE_LOAD_FAILED`, `DIGEST_MISMATCH`, `DISPATCH_CODE_NOT_OWNED`, `DISPATCH_CORRELATION_TOO_LONG`, `DISPATCH_MAX_RETRIES_INVALID`, `DISPATCH_METADATA_INVALID`, `DISPATCH_METADATA_RESERVED`, `DISPATCH_METADATA_TOO_MANY`, `DISPATCH_MODE_INVALID`, `DISPATCH_NOT_OWNED`, `DISPATCH_PAYLOAD_NOT_JSON`, `DISPATCH_PAYLOAD_NOT_TEXT`, `DISPATCH_PAYLOAD_TOO_LARGE`, `DISPATCH_TARGET_REQUIRED`, `DISPATCH_TIMEOUT_INVALID`, `DISPLAY_NAME_REQUIRED`, `DOC_TOO_LARGE`, `DOMAIN_REQUIRED`, `DUPLICATE_CODE`, `EMAILS_REQUIRED`, `EMAIL_DOMAIN_REQUIRED`, `EMAIL_IMMUTABLE`, `EMAIL_INVALID`, `EMAIL_REQUIRED`, `EMIT_NOT_OWNED`, `EMPTY_FILE`, `ENCRYPTION_NOT_CONFIGURED`, `EVENT_TYPES_REQUIRED`, `EVENT_TYPE_REQUIRED`, `EXPIRED_TOKEN`, `FACTOR_REQUIRED`, `FAILURE_ID_REQUIRED`, `FAMILY_REQUIRED`, `FIELD_REQUIRED`, `FILE_TOO_LARGE`, `FILTER_CONFLICT`, `FILTER_NOT_SUPPORTED`, `FUNCTION_ID_REQUIRED`, `GRACE_INVALID`, `IDEMPOTENCY_KEY_WITH_WORKER_CODE`, `IDENTIFIER_REQUIRED`, `IDENTITY_PROVIDER_NOT_OIDC`, `IDP_REQUIRED`, `IDS_REQUIRED`, `ID_REQUIRED`, `INGESTION_APPLICATION_INVALID`, `INGESTION_CLIENT_INVALID`, `INGESTION_CONFIG_INVALID`, `INGESTION_CONFIG_KEY_UNKNOWN`, `INGESTION_CONFIG_MISSING`, `INGESTION_CONFIG_NOT_NAMED`, `INGESTION_FILTER_INVALID`, `INGESTION_INVALID`, `INGESTION_KIND_UNKNOWN`, `INGESTION_SET_FILES_INVALID`, `INGESTION_SET_NAME_INVALID`, `INGESTION_TARGET_INVALID`, `INGESTION_TEST_INVALID`, `INVALID_ALIAS_NAME`, `INVALID_ALIAS_PREFIX`, `INVALID_APPLICATION_CODE`, `INVALID_APP_KEY`, `INVALID_ASSET`, `INVALID_AUTH_PROVIDER`, `INVALID_BODY`, `INVALID_CHANNEL`, `INVALID_CLIENT_AUTH_METHOD`, `INVALID_CLIENT_TYPE`, `INVALID_CODE`, `INVALID_CODE_FORMAT`, `INVALID_CONCURRENCY`, `INVALID_CONFIG_TYPE`, `INVALID_CONFIRM_COUNT`, `INVALID_CRON`, `INVALID_DIGEST`, `INVALID_DOMAIN`, `INVALID_EMAIL`, `INVALID_EMAIL_DOMAIN`, `INVALID_ENDPOINT`, `INVALID_EXPO_CLIENT`, `INVALID_FACTOR`, `INVALID_HOSTNAME`, `INVALID_IDENTIFIER`, `INVALID_ID_TOKEN_SIGNING_ALG`, `INVALID_KEY_FORMAT`, `INVALID_KIND`, `INVALID_LAUNCH_ASSET`, `INVALID_LIMIT`, `INVALID_LIST`, `INVALID_MAPPING_SCOPE`, `INVALID_MESSAGE`, `INVALID_MIME_TYPE`, `INVALID_NAME_FORMAT`, `INVALID_ON_BEHALF_OF`, `INVALID_OPENAPI_SPEC`, `INVALID_ORIGIN_FORMAT`, `INVALID_PLATFORM`, `INVALID_POOL_CODE`, `INVALID_PROCESS_CODE`, `INVALID_PUBLIC_KEY`, `INVALID_QUEUE`, `INVALID_RATE_LIMIT`, `INVALID_REQUEST`, `INVALID_ROLLBACK_TARGET`, `INVALID_ROLLOUT`, `INVALID_ROW`, `INVALID_RUNTIME`, `INVALID_RUNTIME_VERSION`, `INVALID_SCHEMA`, `INVALID_SCHEMA_TYPE`, `INVALID_SCOPE`, `INVALID_SCOPE_TYPE`, `INVALID_SEQUENCE`, `INVALID_SHA256`, `INVALID_SOURCE`, `INVALID_SOURCE_COMMIT`, `INVALID_STATUS`, `INVALID_SYNC_ENTRY`, `INVALID_TARGET_URL`, `INVALID_TIMESTAMP`, `INVALID_TOKEN`, `INVALID_TYPE`, `INVALID_VALUE_TYPE`, `INVALID_VARIANT`, `INVALID_WINDOW`, `INVALID_ZONE_FORMAT`, `INVITE_REDIRECT_URI_INVALID`, `INVOICE_INVALID`, `ISSUER_PATTERN_NOT_PINNED`, `KEEP_INVALID`, `KEY_REQUIRED`, `LABEL_TOO_LONG`, `MALFORMED_MANIFEST`, `MAPPING_SCOPE_REQUIRED`, `MAX_BODY_BYTES_REQUIRED`, `MAX_BODY_BYTES_TOO_LARGE`, `MAX_CONCURRENCY_REQUIRED`, `MAX_CONCURRENCY_TOO_LARGE`, `MEMORY_MB_REQUIRED`, `MEMORY_MB_TOO_LARGE`, `MODE_INVALID`, `MODE_REQUIRED`, `NAME_REQUIRED`, `NAME_TOO_LONG`, `NOTHING_TO_IGNORE`, `NOTHING_TO_REDRIVE`, `NOTIFY_INVALID`, `NOT_A_SECRET`, `NOT_USER`, `NO_EMAIL`, `NO_GRANTABLE_APP`, `NUMBER_REQUIRED`, `OIDC_CLIENT_ID_REQUIRED`, `OIDC_ISSUER_REQUIRED`, `OIDC_USER`, `ORDER_REQUIRED`, `ORIGIN_REQUIRED`, `OWNER_ID_REQUIRED`, `OWNER_TYPE_INVALID`, `PARTNER_DOMAIN_REQUIRED`, `PASSKEY_NOT_AVAILABLE`, `PASSWORD_CONTAINS_IDENTITY`, `PASSWORD_TOO_COMMON`, `PASSWORD_TOO_SHORT`, `PAYLOAD_NOT_JSON`, `PAYLOAD_NOT_UTF8`, `PAYLOAD_REQUIRED`, `PAYLOAD_TOO_LARGE`, `PERMISSION_REQUIRED`, `PHONE_INVALID`, `PHOTO_ACTOR_INVALID`, `PHOTO_REQUIRED`, `PHOTO_SIZE_INVALID`, `PIN_CHANGE_INVALID`, `PIN_POLICY`, `POLICY_INVALID`, `POOL_REQUIRED`, `PORTAL_API_ACCESS_CONFLICT`, `PORTAL_APP_CLIENT_MISMATCH`, `PORTAL_APP_INACTIVE`, `PORTAL_APP_REQUIRES_PORTAL_CLIENT`, `PRIMARY_CLIENT_NOT_ALLOWED`, `PRIMARY_CLIENT_REQUIRED`, `PRINCIPALS_REQUIRED`, `PRINCIPAL_ID_REQUIRED`, `PUBLIC_KEY_REQUIRED`, `REASON_REQUIRED`, `REDIRECT_URIS_REQUIRED`, `REDIRECT_URI_INVALID`, `RELEASE_TOO_MANY`, `REPORT_FAILURE_CATEGORY_INVALID`, `REPORT_STEP_TOO_LONG`, `REPORT_WINDOW_INVALID`, `RESERVED_CODE`, `RESERVED_IDENTIFIER`, `ROLES_REQUIRED`, `ROLE_BAD`, `ROLE_NAME_REQUIRED`, `ROLE_NOT_FOUND`, `ROLE_REQUIRED`, `ROUTE_ID_REQUIRED`, `RUNNER_ID_REQUIRED`, `RUNNER_ID_TOO_LONG`, `RUNTIMES_INVALID`, `RUNTIME_ID_REQUIRED`, `SCHEDULE_CRON_INVALID`, `SCHEDULE_TIMEZONE_INVALID`, `SCHEMA_REQUIRED`, `SCOPE_REACH_MISMATCH`, `SECRET_VALUE_MASKED`, `SECRET_VALUE_REQUIRED`, `SERVICE_ACCOUNT_CONFLICT`, `SERVICE_ACCOUNT_ID_REQUIRED`, `SERVICE_ACCOUNT_INACTIVE`, `SERVICE_ACCOUNT_NOT_FOUND`, `SERVICE_ACCOUNT_REQUIRED`, `SHARED_CONNECTION_REQUIRES_CODE`, `SHARED_DEVICE_ASSIGNED`, `SLUG_DUPLICATE`, `SLUG_INVALID`, `STATE_ID_REQUIRED`, `STATE_VALUE_TOO_LONG`, `STATUS_INVALID`, `TARGET_REQUIRED`, `TEXT_REQUIRED`, `TEXT_TOO_LONG`, `TIMEOUT_MS_REQUIRED`, `TIMEOUT_MS_TOO_LARGE`, `TOO_MANY_ASSETS`, `TOO_MANY_DOCS`, `TOO_MANY_EMAILS`, `TOO_MANY_EVENT_TYPES`, `TOO_MANY_FILES`, `TOO_MANY_SUBSCRIPTION_IDS`, `TOTAL_INVALID`, `TRACE_BATCH_TOO_LARGE`, `TRACE_CURSOR_INVALID`, `TRACE_FIELD_INVALID`, `TRACE_MINUTES_INVALID`, `TRACE_TIME_INVALID`, `TRACE_WINDOW_INVALID`, `UNKNOWN_APPLICATION`, `UNKNOWN_ROLE`, `UNLOCK_KEY_ID_REQUIRED`, `UNSUPPORTED_SECRET_SCHEME`, `UPLOAD_INCOMPLETE`, `USER_ID_REQUIRED`, `VALUE_REQUIRED`, `VERSIONS_REQUIRED`, `VERSION_REQUIRED`, `WORKER_CODE_INVALID`, `WORKER_CODE_REQUIRED`, `WORKER_IDS_INVALID`, `ZONE_REQUIRED`

</details>

<details>
<summary>Authorization, 403</summary>

`ANCHOR_REQUIRED`, `ANCHOR_REQUIRED_FOR_PLATFORM_SWEEP`, `APPLICATION_ACCESS_REQUIRED`, `APPLICATION_FORBIDDEN`, `APP_FORBIDDEN`, `DISPATCH_NOT_DECLARED`, `DISPATCH_POOL_NOT_ALLOWED`, `DISPATCH_POOL_NOT_OWNED`, `DISPATCH_SIGNER_NOT_ALLOWED`, `DISPATCH_TARGET_CLIENT_MISMATCH`, `DISPATCH_TARGET_NOT_OWNED`, `EMAIL_DOMAIN_MISMATCH`, `EMAIL_NOT_VERIFIED`, `EVENT_NOT_DECLARED`, `EVENT_TYPE_NOT_OWNED`, `EXTERNAL_GUEST`, `FORBIDDEN`, `IDP_NOT_EXTERNAL`, `INGESTION_BIND_SECRETS_PERMISSION_REQUIRED`, `INGESTION_CHANGE_REFUSED`, `INGESTION_KIND_PERMISSION_REQUIRED`, `INGESTION_PROMOTE_REQUIRED`, `INGESTION_ROUTE_ANCHOR_REQUIRED`, `INGESTION_ROUTE_PIPELINE_REQUIRED`, `INGESTION_RUNTIME_ANCHOR_REQUIRED`, `INGESTION_RUNTIME_APPLICATION_BOUND`, `INGESTION_RUNTIME_IDENTITY_PERMISSION_REQUIRED`, `INGESTION_RUNTIME_SERVICE_ACCOUNT_REQUIRED`, `INGESTION_SET_ANCHOR_ONLY`, `INVALID_CREDENTIALS`, `MAPPING_GONE`, `NONCE_MISMATCH`, `NO_EMAIL`, `NO_PLATFORM_ROLE`, `OIDC_VERIFY`, `OWN_PHOTO_NOT_ALLOWED`, `PERMISSION_DENIED`, `PERMISSION_REQUIRED`, `PLATFORM_ROLE_FORBIDDEN`, `PLATFORM_TOKEN_NOT_DECLARED`, `POLICY_LOOSENING_FORBIDDEN`, `PRINCIPAL_NOT_HUMAN`, `PRINCIPAL_REQUIRED`, `ROLE_ABOVE_CALLER`, `ROLE_APP_FORBIDDEN`, `RUNTIME_ID_NOT_OWNED`, `SCOPE_FORBIDDEN`, `SSO_REQUIRED`, `SYNC_TARGET_FORBIDDEN`, `TENANT_MISMATCH`, `UNAUTHENTICATED`

</details>

<details>
<summary>Not found, 404</summary>

`ARTIFACT_NOT_FOUND`, `BINARY_FILE_NOT_FOUND`, `CLIENT_NOT_FOUND`, `CONNECTION_NOT_FOUND`, `DISPATCH_POOL_NOT_FOUND`, `DISPATCH_TARGET_NOT_FOUND`, `EMAIL_DOMAIN_NOT_MAPPED`, `IDENTITY_NOT_FOUND`, `INGESTION_CONFIG_NOT_FOUND`, `INGESTION_FAILURE_NOT_FOUND`, `INGESTION_NOT_FOUND`, `INGESTION_SET_APPLY_NOT_FOUND`, `INGESTION_SET_NOT_FOUND`, `INGESTION_TEST_NOT_FOUND`, `INGESTION_VERSION_NOT_FOUND`, `NOT_FOUND`, `OAUTH_CLIENT_NOT_FOUND`, `PHOTOS_DISABLED`, `PHOTO_NOT_FOUND`, `SECRET_NOT_FOUND`, `STATE_NOT_FOUND`, `SYNC_UNAVAILABLE`, `USER_NOT_FOUND`, `VERSION_NOT_FOUND`

Resource-named codes, formed as `<Resource>_NOT_FOUND`, are also produced by the shared helper
(for example `Application_NOT_FOUND`, `Event_NOT_FOUND`, `DispatchJob_NOT_FOUND`, `User_NOT_FOUND`,
`Invitation_NOT_FOUND`, `Principal_NOT_FOUND`, `FieldWorker_NOT_FOUND`, `FieldDevice_NOT_FOUND`).

</details>

<details>
<summary>Conflict, 409</summary>

`ADDRESS_EXISTS`, `ALREADY_ARCHIVED`, `ALREADY_DEPRECATED`, `ALREADY_LIVE`, `ALREADY_ON_PROVIDER`, `ALREADY_PROVISIONED`, `APPLICATION_HAS_REFERENCES`, `APPLICATION_NOT_ENABLED`, `APPLICATION_TYPE_IN_USE`, `ARCHIVED`, `CHANNEL_MISMATCH`, `CLIENT_ID_EXISTS`, `CLIENT_NOT_ACTIVE`, `CODE_EXISTS`, `CODE_ROLE_IMMUTABLE`, `CONNECTION_REFERENCED`, `CREDENTIAL_PUBLISHING_ALREADY_ENABLED`, `CREDENTIAL_PUBLISHING_LINKED`, `CREDENTIAL_PUBLISHING_NOT_CONFIDENTIAL`, `DEVICE_REVOKED`, `DOMAINS_STILL_MAPPED`, `DOMAIN_ALREADY_CONFIGURED`, `DOMAIN_ALREADY_MAPPED`, `DOMAIN_EXISTS`, `EMAIL_EXISTS`, `FILES_MISSING`, `FILE_MISSING`, `FILTER_MATCH_CHANGED`, `HAS_SUBSCRIPTIONS`, `IDENTIFIER_EXISTS`, `INGESTION_CODE_EXISTS`, `INGESTION_CONFIG_NOT_READY`, `INGESTION_CONFIG_NOT_SET`, `INGESTION_FAILURE_DISMISSED`, `INGESTION_NOT_LIVE`, `INGESTION_SECRET_MISSING`, `INGESTION_SET_OWNED`, `INGESTION_TARGET_INVALID`, `INGESTION_VERSION_CONFLICT`, `INSTALL_LINK_EXISTS`, `INVALID_STATE`, `LEASE_NOT_HELD`, `LINK_EXISTS`, `MAPPING_EXISTS`, `NOTHING_TO_ROLL_BACK`, `NOT_A_USER`, `NOT_CONFIDENTIAL`, `NOT_EDITABLE`, `NOT_FINALISING`, `NOT_LATEST_UPDATE`, `NO_BINARY_FOR_RUNTIME_VERSION`, `NO_PREVIOUS_UPDATE`, `ORIGIN_ALREADY_EXISTS`, `PACKAGE_MISMATCH`, `PHOTOS_DISABLED_FOR_CLIENT`, `PLATFORM_MISMATCH`, `POLICY_MEMBER_LOCKED`, `POOL_ARCHIVED`, `RELEASE_IS_DEBUGGABLE`, `RELEASE_SIGNED_WITH_DEBUG_KEY`, `RETIRE_IN_USE`, `ROLE_EXISTS`, `ROLE_NOT_ADMIN_CREATED`, `ROLLOUT_IN_PROGRESS`, `ROUTE_TAKEN`, `RUNTIME_ID_IN_USE`, `RUNTIME_KIND_NOT_CARRIED`, `SELF_RESTRICTION_REQUIRES_CONFIRMATION`, `SIGNING_CERTIFICATE_CHANGED`, `STATUS_CHANGED`, `STILL_FINALISING`, `UPDATE_URL_MISMATCH`, `VERSION_CODE_TAKEN`, `VERSION_EXISTS`, `ZONE_EXISTS`, `ZONE_OVERLAP`

</details>

<details>
<summary>Business rule, 409</summary>

`ALIAS_NOT_FOUND`, `APPLICATION_ACTIVE`, `APPLICATION_INACTIVE`, `APPLICATION_SERVICE_ACCOUNT_REQUIRED`, `CERTIFICATES_UNAVAILABLE`, `CREDENTIAL_PUBLISHING_NOT_ENABLED`, `CREDENTIAL_PUBLISHING_REMOVAL_PENDING`, `DELETE_NOT_ALLOWED`, `DISPATCH_TARGET_UNAVAILABLE`, `DOMAIN_IN_USE`, `GRANT_EXISTS`, `INTERNAL_IDP_PROTECTED`, `LAST_ALL_APPLICATIONS_ADMIN`, `NOT_AN_UPDATE`, `NOT_ASSIGNABLE`, `NOT_A_DEVELOPER`, `NOT_A_USER`, `NOT_DEVELOPER`, `NOT_PARTNER_SCOPE`, `NO_NEXT_CERTIFICATE`, `NO_SIGNING_ACCOUNT`, `PROCESS_ARCHIVED`, `PROCESS_NOT_ARCHIVED`, `ROLE_HAS_ASSIGNMENTS`, `ROUTE_HOST_NOT_CLAIMED`, `RUNTIME_MISMATCH`, `SCHEMAS_NOT_DEPRECATED`, `SETTINGS_MISSING`, `VERSION_NOT_READY`, `WORKER_CODES_EXHAUSTED`

</details>

<details>
<summary>Internal, 500</summary>

`APK_PARSE`, `ARTIFACT_STORE`, `ATTESTATION_ENCODE`, `AUDIT`, `AUDIT_WRITE`, `CERTIFICATE_GENERATE`, `CODE_GENERATE`, `CODE_MISSING`, `CONFIG`, `DESIRED_ETAG`, `DISPATCH_JOB_INVALID`, `DISPATCH_JOB_UNSUPPORTED`, `DISPATCH_JOB_WRITE`, `DISPATCH_UNWIRED`, `DOCS`, `EMAILER`, `EMAILER_NOT_CONFIGURED`, `ENCRYPT`, `EVENT_INSERT_MISSING`, `EVENT_WRITE`, `HASH`, `HEARTBEAT_MARSHAL`, `IDENTITY`, `IDP`, `INGESTION_APPLICATION_MISSING`, `INGESTION_SET_ARCHIVE_UNAVAILABLE`, `INVITES_NOT_WIRED`, `INVITE_DELIVERY_FAILED`, `INVITE_EMAIL`, `INVITE_LINK`, `MARSHAL`, `MFA`, `MFA_NOT_CONFIGURED`, `MINT_FAILED`, `OIDC_EXCHANGE`, `OIDC_RESOLVE_FAILED`, `OIDC_STATE`, `OPENAPI`, `PAYLOAD_STORE_UNAVAILABLE`, `PAYLOAD_UNAVAILABLE`, `PERSIST`, `PHOTO_PROCESS`, `PIN_GENERATE`, `PLAN`, `PLAN_UNAVAILABLE`, `PORTAL_APP`, `PORTAL_APPS`, `PORTAL_DISABLED`, `PORTAL_REDIRECT`, `PRINCIPAL`, `PROFILE`, `PUSH`, `REDEEM_INVALID`, `REPO`, `REQUEUE_INTERRUPTED`, `REVEAL`, `ROLES`, `ROUTER_CONFIG_ETAG`, `SCOPE`, `SECRET`, `SEED`, `SERVICE_ACCOUNTS`, `SERVICE_ACCOUNT_CREDS`, `TOKEN`, `TOKEN_GENERATE`, `TOKEN_MISSING`, `TOKEN_UNWIRED`, `TX_BEGIN`, `TX_COMMIT`, `UPDATE_STORE`, `USECASE_MISCONFIGURED`, `USECASE_NIL_PLAN`, `WEBAUTHN`, `WIRING`, `WORKER_CODE_GENERATE`

</details>

## Codes with defined behaviour

A few codes carry behaviour a client should handle deliberately.

| Code | Status | What to do |
|---|---|---|
| `FILTER_MATCH_CHANGED` | 409 | A requeue-by-filter would reset more jobs than the `confirmCount` the caller previewed. Re-run the preview. `details` carries the counts. |
| `NOT_CANCELLABLE` | 409 | The dispatch job is already `COMPLETED`, `CANCELLED` or `EXPIRED`. |
| `NOT_FAILED` | 409 | `complete` applies to `FAILED` jobs only. |
| `POOL_ARCHIVED` | 409 | A job or subscription names an archived dispatch pool. |
| `POOL_LACKS_RUNTIME` | 409 | A function version was promoted whose runtime no live runner of the pool advertises. |
| `RUNTIME_ID_IN_USE` | 409 | Another live ingestor process polls as the same runtime id. |
| `PERMISSION_ABOVE_CALLER` | 403 | A role change adds or removes a permission the caller does not hold. |
| `ROLE_APP_FORBIDDEN` | 403 | A role belongs to another application than the credential's. |
| `APPLICATION_ACCESS_REQUIRED` | 403 | The credential is not bound to the job's or record's application. |
| `INVALID_WINDOW`, `WINDOW_TOO_LARGE` | 400 | A dispatch-job list or requeue time window is reversed or wider than `FC_DISPATCH_JOB_MAX_WINDOW_DAYS`. |
| `CRON_INVALID_SHAPE` | 400 | A cron expression does not have six fields. See [Cron syntax](/reference/cron/). |
| `FILTER_NOT_SUPPORTED` | 400 | An event-type binding `filter` was sent; no filter syntax exists. |
| `INVALID_IDEMPOTENCY_KEY` | 400 | A dispatch-job idempotency key longer than 100 characters. |
| `PIN_RESET_REQUIRED` | 403 | A field worker's PIN (on sign-in, change PIN or act-as) was set under an app key that has been removed, so it cannot be checked. It is not a wrong guess: no failure is recorded and there is no lockout. A supervisor resets the PIN. See [Field protocol](/reference/field-protocol/) and [Rotating the app key](/operations/runbooks/key-rotation/#the-app-key). |
| `FIELD_IDENTITY_UNCONFIGURED` | 503 | The platform has no `FLOWCATALYST_APP_KEY`, so the field plane and PIN hashing refuse to run. |
| `DISPATCH_SIGNER_NOT_ALLOWED` | 403 | A function declares a dispatch through a connection whose service account the function may not sign as. A function may name only a connection whose account belongs to its own application or is the function's own account. An account of another application, or one that belongs to no application, is refused, at publish and on every `/control/functions/dispatch-jobs` call. Nothing is written. See [Function control-plane protocol](/reference/functions/control-plane/). |
| `RUNTIME_ID_NOT_OWNED` | 403 | An ingestor runtime id was first registered by another service account. A runtime id belongs to the account whose poll registered it, and every `/api/ingestion-runtime/v1/*` route refuses it to any other account. See [Ingestor runtime contract](/reference/ingestion/runtime-contract/). |
| `INVALID_LINK` | 422 | `PUT /api/field-workers/{id}/link` (link a worker to a platform user): the user does not exist, is a service account, is inactive, or cannot access the worker's client. |
| `APP_UPDATES_UNCONFIGURED` | 503 | An `/app-updates/*` route was called while no manifest-signing key is configured. |
| `WEBHOOK_SECRET_PENDING` | 503 | A function webhook endpoint has no signing secret yet. Retry after `Retry-After`. |

## SDK error types

Each SDK parses this envelope into a typed error. The Go SDK returns `*client.APIError` for every
non-2xx response (branch on `StatusCode` or `Code()`), `*usecase.Error` from domain operations
(with `HTTPStatus()` mapping the kind to the table above), and sentinel errors from the `auth` and
`webhook` packages (`auth.ErrTokenExpired`, `auth.ErrInvalidToken`, `webhook.ErrBadSignature`,
and others). The full list of exported sentinels is in `pkg/fcsdk/ERRORS.md` in the platform
repository.
