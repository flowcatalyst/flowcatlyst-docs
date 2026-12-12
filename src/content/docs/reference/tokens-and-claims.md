---
title: "Token claims"
description: "Every token the platform issues and every claim in it: the access token, the id_token, the session cookie, the portal tokens, the field access token, the userinfo response, lifetimes, signing and the checks a verifier must make."
sources:
  - "go:internal/platform/auth/authservice/authservice.go"
  - "go:internal/platform/auth/authservice/fieldtoken.go"
  - "go:internal/platform/auth/sessiontoken/sessiontoken.go"
  - "go:internal/platform/auth/mfatoken/mfatoken.go"
  - "go:internal/platform/auth/oauthapi/token.go"
  - "go:internal/platform/auth/oauthapi/token_apiaccess.go"
  - "go:internal/platform/auth/oauthapi/portal_token.go"
  - "go:internal/platform/auth/oauthapi/userinfo.go"
  - "notes:plans-archive/token-claims-followups.md"
  - "go:docs/wire-contract.md (Authentication; Token spelling; Signing algorithms and keys; Field identity)"
  - "go:docs/jwt-signing-keys.md"
  - "go:internal/platform/fieldidentity/unlock_key.go"
  - "go:docs/environment-variables.md"
---

This page lists the claims. For why the tokens are split the way they are, and how to choose which
one to use, read [Tokens: identity and authority](/concepts/tokens/).

## Signing and common rules

| Property | Value |
|---|---|
| Algorithm | By token. Access tokens: `RS256`, or `EdDSA` (Ed25519) when the operator sets `FC_JWT_ACCESS_TOKEN_ALG=EdDSA`. id_tokens: the OAuth client's `id_token_signed_response_alg`, which is `RS256` (default), `EdDSA` or `ML-DSA-65`. Field access tokens and client assertions: `RS256` always. Session cookies: `HS256`, verified by the platform only. A verifier must accept only the algorithms it expects and refuse any other `alg` (the field token path pins `RS256` explicitly). A verifier must not accept an `alg` from the token without checking it against the key's type. |
| Header | `alg`, `kid` (the key id), `typ`. Field access tokens use `typ: fc-field+jwt`. |
| Keys | A rotating keyring held in the database (the default whenever the app key is set; `FC_JWT_KEY_STORE=config` keeps a single configured key instead). RS256, EdDSA and ML-DSA-65 keys rotate every 90 days and are published a day before they sign; the HS256 cookie key rotates every 30 days. Every token names its key in `kid`. The public keys are published at `/.well-known/jwks.json`: RSA (`kty=RSA`), Ed25519 (`kty=OKP`) and ML-DSA (`kty=AKP`). A verifier that sees an unknown `kid` should refetch the set. See [Key rotation](/operations/runbooks/key-rotation/). |
| `iss` | The platform's public base URL (`FC_JWT_ISSUER`). |
| `aud` | A bare string, never an array. Access tokens carry the platform audience; id_tokens carry the relying party's `client_id`; field tokens carry the application **code**. |
| Timestamps | `exp`, `iat`, `nbf` are Unix seconds (NumericDate), unlike the RFC 3339 strings elsewhere in the API. |
| `jti` | An untyped TSID on access and field tokens. |

:::note[Not released yet]
On the development line, access tokens follow the OAuth client's `access_token_signed_response_alg` (`RS256` or `ML-DSA-65`) when it is set, else the platform default `FC_JWT_ACCESS_TOKEN_ALG` (`RS256`, `EdDSA` or `ML-DSA-65`). `ML-DSA-65` (FIPS 204; RFC 9964 in JOSE, JWS `alg` `ML-DSA-65`, JWK `kty` `AKP`) is available only when the deployment sets `FC_JWT_MLDSA_ENABLED=true`, which defaults to `false`. With it off, no ML-DSA-65 key is published, discovery omits the algorithm, and the JWKS has no `AKP` key. An ML-DSA-65 token is about 4 KB larger than the RS256 one (about 5 KB for a caller with one role). The platform accepts RS256, EdDSA and ML-DSA-65 on an API bearer when the algorithm is enabled. Discovery lists the algorithms access tokens can be signed with in `access_token_signing_alg_values_supported`. See [Tokens](/concepts/tokens/#moving-a-client-to-ml-dsa-65) for the sizes, limits and verifier support. These changes are not in a released version yet (checked 2026-12-03).
:::

An id_token can be signed with the same key as an access token, so the platform API accepts a bearer
only if its `aud` includes the platform audience and its `token_use` is allowed. An id_token (whose
`aud` is a relying party) therefore cannot be replayed as an API credential.

**Token spelling.** Every signed token the platform verifies must be spelled exactly as RFC 7515 base64url:
three segments of the URL-safe alphabet only, no `=` padding, no `+` or `/`, no whitespace or line break,
and the spare low bits of each segment's last character zero. Anything else is refused as an invalid token
(`invalid_token`, or `invalid_dpop_proof` for a DPoP proof), even when it decodes to the bytes of a valid
one, so a token has one spelling. The platform's own tokens are always canonical. Send a token exactly as
you received it. The same rule covers the `x` and `y` of a public key in a proof header or at device
enrolment. ID tokens from external identity providers are not covered. See
[Wire conventions](/reference/wire-conventions/).

## Lifetimes

| Token | Default | Setting |
|---|---|---|
| Access token | 3600 s | `FC_JWT_ACCESS_TOKEN_TTL_SECS` (alias `OIDC_ACCESS_TOKEN_TTL`) |
| id_token | 300 s, fixed | not configurable |
| Session cookie token | 86400 s | `OIDC_SESSION_TTL` |
| Refresh token | 604800 s (7 d), absolute for the family | `OIDC_REFRESH_TOKEN_TTL` |
| Field access token | 600 s | `FC_FIELD_ACCESS_TOKEN_TTL_SECS` |

Refresh tokens are opaque, not JWTs. Rotation carries the family's original deadline forward, so a
family dies a fixed time after first issuance whatever its activity. The token response also carries
`refresh_expires_in` (seconds to that deadline) when it carries a refresh token. See
[Environment variables](/reference/environment/) for the full list.

## The token classes

`token_use` says what a token may be used for.

| `token_use` | Where it comes from | Accepted by the platform API |
|---|---|---|
| `api` | `client_credentials`; an authorization-code login through an OAuth client flagged `apiAccess` | Yes |
| `identity` | An interactive login (authorization code and its refresh) through an ordinary OAuth client | No: the API middleware refuses it |
| `field` | A field-worker sign-in | No: never an API credential |
| absent | Session cookies and tokens minted before the marker existed | Yes |

The API middleware uses an allow-list (`api` or absent). A token class added later is closed to the
API by default. A relying party should authenticate its user from the id_token and run its own
session; the identity access token exists to satisfy the OAuth response shape and to call
`/oauth/userinfo`.

## Access token (`token_use: api` and `identity`)

| Claim | Type | Meaning |
|---|---|---|
| `iss`, `sub`, `exp`, `iat`, `nbf`, `jti` | | Standard. `sub` is the principal id (`prn_...`). |
| `aud` | string | The platform audience (default `flowcatalyst`). |
| `type` | string | `USER` or `SERVICE`. |
| `tier` | string | Tenancy tier: `ANCHOR`, `PARTNER` or `CLIENT`. This was the `scope` claim in older tokens; `scope` now holds permissions. |
| `scope` | string | Granted permission codes, space-delimited. Omitted on unscoped tokens (`client_credentials` or unscoped interactive logins) so large role sets never exceed load-balancer header limits (the platform middleware and applications resolve permissions from `roles`). Populated when permission scopes were explicitly requested at `/oauth/token`, or on single-app RFC 8707 `resource` / app-scoped `apiAccess` tokens. Requests for permissions the principal lacks are dropped, never granted; an explicit request that leaves nothing is `invalid_scope`. |
| `email` | string | Omitted for service accounts. |
| `name` | string | Display name. |
| `clients` | string[] | `["*"]` for an anchor; otherwise `"<clt_ id>:<identifier>"` pairs (the bare id when the identifier is not known). Always present. |
| `roles` | string[] | Assigned role names (canonical `app:role` form). Always present. |
| `applications` | string[] | `"<app_ id>:<code>"` entries the principal may reach, or `["*"]` for every application. Always present. |
| `all_applications` | boolean | Deprecated mirror of `applications: ["*"]`, still emitted. Consumers should read the sentinel; the Go SDK reads either. |
| `azp` | string | The OAuth client the token was minted through. Absent for session tokens and for `client_credentials`, where the client is the principal. `/oauth/userinfo` uses it to confine its answer. |
| `token_use` | string | `api` or `identity`. |

An `identity` access token carries only identity: `type`, `tier`, `email`, `name` and `azp`, with
empty `clients`, `roles` and `applications`, and no `scope`.

When an OAuth client is flagged `apiAccess`, an interactive login gets an `api` token instead,
narrowed to the client: only roles bound to the client's applications, `applications` limited to the
intersection of the user's and the client's, `all_applications` forced false, and `scope` derived from
the narrowed roles. A client with no applications keeps the full role set.

### Opaque platform bearer tokens (`fcdev-cli`)

Interactive logins through the built-in `fcdev-cli` client receive a 49-character opaque bearer
token (`fc_at_<43-char-base64url>`) stored hashed (SHA-256) in `iam_access_tokens` rather than a
JWT. Keeping the credential opaque keeps the `Authorization` header fixed at 49 bytes regardless of
how many roles or permissions a user holds. On each request the platform resolves live roles,
permissions, clients, and applications through its in-process authority cache (`FC_AUTH_CACHE_TTL_SECS`,
default 30 s, invalidated across replicas via PostgreSQL `LISTEN/NOTIFY` on `fc_auth_invalidate`),
intersected with any explicit `scope_mask`. Role updates, deactivations, and `/oauth/revoke` (either
on the `fc_at_...` token directly or on its refresh token) take effect immediately. `fc_at_...`
tokens are accepted on `Authorization: Bearer`, `/oauth/introspect`, `/oauth/userinfo`, and
`GET /auth/me`, and are refused in the `fc_session` cookie.

## id_token

Issued when the `openid` scope is requested. Signed with the algorithm the OAuth client chose
(`RS256` by default, `EdDSA` or `ML-DSA-65`); `aud` is the relying party's `client_id`.

| Claim | Type | Meaning |
|---|---|---|
| `iss`, `sub`, `aud`, `exp`, `iat` | | Standard. No `nbf` or `jti`. |
| `auth_time` | number | When the user signed in (not when the token was minted), for `max_age` checks. |
| `nonce` | string | Echoed from the authorisation request when sent. |
| `azp` | string | The client the token is for. |
| `name`, `email` | string | `email` omitted when the principal has none. |
| `email_verified` | boolean | Present whenever `email` is. **It is always `true` and does not reflect real verification** (the platform has no verification state yet). Do not rely on it to skip your own verification. |
| `updated_at` | number | The principal's last modification, not the login time. |
| `type`, `tier` | string | As above. |
| `client_id` | string | The principal's home client (`clt_...`); omitted for none. |
| `roles` | string[] | Narrowed to the OAuth client's applications, so a relying party sees only roles relevant to its own application. A client with no applications gets the full list. Always present. |
| `applications`, `clients` | string[] | As above. Always present. |
| `all_applications` | boolean | As above. |
| `portal_app_code`, `portal_app_id`, `portal_client_id` | string | On portal logins through an app-linked portal OAuth client: which portal the user signed in to. |

`acr` and `amr` are not emitted on platform id_tokens.

## Session cookie token

The `fc_session` cookie holds an `HS256` JWT, verified by the platform only (cookies minted before the
keyring are `RS256` and keep verifying until they expire; with `FC_JWT_KEY_STORE=config` new cookies are
`RS256`), with `iss`, `sub`, `iat`, `nbf`, `exp`, `tier`, `email`,
`clients`, `roles`, `applications`, `all_applications` and `scope` (granted permissions,
space-delimited). It has no `aud`. It is for the console and BFF routes; applications should not read it.

:::note[Not released yet]
On the development line the session cookie (`__Host-fc_session` where it is Secure, `fc_session` otherwise) no longer holds a token. It holds an opaque handle: 32 random bytes, base64url, 43 characters. The platform keeps the session in the `iam_sessions` table, keyed by the SHA-256 of the handle. Sign-out, a password change and session invalidation delete the rows. Session tokens issued before the change keep verifying until they expire, at most one session lifetime (`OIDC_SESSION_TTL`). A handle is never accepted as an API bearer. The claims listed above then describe only those older cookies. This is not in a released version yet (checked 2026-12-03).
:::

## Portal tokens

A portal identity is a separate identity plane. Its tokens prove identity and carry no authority.

| Token | Notes |
|---|---|
| Portal access token | `token_use: identity`, `sub` is the portal identity id (`ptu_...`), `type` is `USER`, empty `clients`, `roles` and `applications`, `azp` the portal OAuth client. |
| Portal id_token | `sub` is `ptu_...`; `roles` is empty (portal roles are portal-side data); `portal_client_id` names the tenant client, and `portal_app_code` / `portal_app_id` name the portal app when the OAuth client is linked to one. |

`tier` is the empty string on portal tokens. That is deliberate: a portal identity is not a platform
principal and has no tier. Treat a missing or empty `tier` as "not applicable" and never default it
to `CLIENT`. See [Portal identity](/concepts/portal-identity/).

## Field access token

Minted by `/field/auth/*`. JOSE header `typ: fc-field+jwt`. See [Field identity protocol](/reference/field-protocol/)
for the sign-in flows and the proof that must accompany it.

| Claim | Meaning |
|---|---|
| `iss`, `sub`, `aud`, `exp`, `iat`, `nbf`, `jti` | Standard. `sub` is the worker id (`fwu_...`); `aud` is the application code. |
| `token_use` | Always `field`. |
| `client_id`, `client_identifier` | The tenant client id and its identifier. |
| `worker_code`, `name` | The worker. |
| `device_id` | The enrolled device; omitted for an unenrolled key. |
| `device_mode` | `PERSONAL`, `SHARED` or `UNENROLLED`. |
| `sid` | The login family id. |
| `amr` | How the worker signed in: `["pin"]`, `["badge","pin"]`, `["badge"]`, `["hwk","uv"]` (an unlock key: a hardware-held key and a user-verifying biometric, on a personal device), `["pin","imp"]` or `["code","imp"]`. |
| `auth_time` | When the worker signed in. |
| `cnf` | `{jkt}`: the RFC 7638 thumbprint of the device key the token is bound to. |
| `pcr` | `true` only while a PIN change is required. Accepted only at the PIN-change route. |
| `act` | `{sub, typ, name}` when someone else is signed in as the worker; `typ` is `field_worker` or `principal`. |
| `test` | `true` for a test identity. |
| `shared` | `true` for a shared device-pool account (enrolled devices only, admin-managed PIN, 24-hour session cap). |
| `linked_principal_id` | The platform user the worker is linked to. Audit correlation only; grants nothing. |

A field token has no roles, scope, applications or clients claims.

## `/oauth/userinfo`

`GET` or `POST` with a bearer access token. The answer is recomputed from the principal and confined
to the token's `azp` the same way the id_token was, so it is "the id_token's claims, as of now". It
carries `sub`, `name`, `tier`, `type`, `scope`, `clients`, `roles` and `applications`, plus `email`
and `client_id` when present. Without an `azp` (a session token or `client_credentials`) it falls back
to the token's own claims.

## Internal tokens

Other tokens exist for the platform's own use and are not part of the contract: the short-lived
HS256 tokens that carry a half-finished sign-in between steps (second-factor challenge; claims `iss`,
`sub`, a `prp` purpose claim, `iat`, `nbf`, `exp`), and opaque refresh, enrolment and badge tokens.

## What a verifier must check

For a platform access token: the signature against the JWKS (matching `kid`, and an `alg` you accept: `RS256`, plus `EdDSA` if the operator mints access tokens with it), and on the development line `ML-DSA-65` for an OAuth client that selects it; accept it only if your verifier supports it), `iss`, `aud` including
your expected audience, `exp`, and `token_use` (accept `api`; refuse `identity` and `field`). For an
id_token: signature, `iss`, `aud` equal to your `client_id`, `exp`, and the `nonce` you sent; the signature `alg` is whatever the client's `id_token_signed_response_alg` says, so accept that one only.
For a field token: `typ`, signature, `iss`, `exp` (required), `token_use` `field`, `aud`, no `pcr`,
and the proof binding. Use the SDK's validator rather than writing this by hand: every SDK has one.
