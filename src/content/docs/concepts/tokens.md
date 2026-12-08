---
title: "Tokens: identity and authority"
description: "The id_token as an assertion to the application, the access token as a credential, token_use and apiAccess, the claims tier, scope and applications, and why a relayed user token cannot act as the user."
sources:
  - "go:docs/jwt-signing-keys.md"
  - "go:internal/platform/auth/signingkeys/"
  - "notes:plans-archive/token-claims-followups.md"
  - "go:docs/published/30-identity-and-access.md"
  - "go:docs/wire-contract.md (Authentication)"
  - "go:docs/environment-variables.md (token lifetimes)"
  - "go:internal/platform/auth/authservice/authservice.go"
  - "go:internal/platform/auth/oauthapi/token.go"
  - "go:internal/platform/auth/oauthapi/token_apiaccess.go"
  - "go:internal/platform/auth/oauthapi/authorize.go (PKCE)"
  - "go:internal/platform/auth/oauthapi/userinfo.go"
  - "go:internal/platform/auth/sessiontoken/sessiontoken.go"
  - "go:internal/platform/auth/entity.go (OAuthClient.APIAccess)"
  - "go:internal/server/wire_services.go (id_token lifetime)"
---

FlowCatalyst is an OAuth 2.0 and OpenID Connect provider. It issues tokens for two different jobs,
and it keeps them apart on purpose:

- An **id_token** tells an application **who signed in** and what that person holds inside the
  application. It is an assertion **to the application**.
- An **access token** lets its holder **call the platform API**. It is a **credential**.

Most of the design on this page follows from not letting one do the other's job.

## Which grant gives which token

```mermaid
flowchart TB
  cc["client_credentials<br/>(service account or developer credential)"]
  ac["authorization_code + PKCE<br/>(a person signs in to an app)"]
  rt["refresh_token<br/>(interactive logins only)"]
  api["API access token<br/>token_use = api<br/>tier, roles, scope, applications"]
  idt["Identity access token<br/>token_use = identity<br/>no authority, refused by the API"]
  idtok["id_token (with openid)<br/>5 minutes, roles narrowed to the app"]
  ac -- "default client" --> idt
  ac -- "apiAccess client" --> api
  ac --> idtok
  rt --> idt
  rt --> api
  rt --> idtok
  cc --> api
```

The diagram shows that machines always get an API access token, while a person signing in to an
application gets an id_token plus an access token that carries no authority, unless that
application's OAuth client is explicitly allowed API access.

## The id_token: an assertion to the application

When someone signs in to an application through FlowCatalyst (authorization code with PKCE, `S256`
only), the application receives an **id_token** if it asked for the `openid` scope.

- **Audience.** Its `aud` is the application's OAuth `client_id`. It is meant for that application
  and nobody else.
- **Short-lived.** It lives for **5 minutes**, a fixed lifetime independent of the access token's. An
  application reads it once, at sign-in, and starts its own session from it. Nothing should keep it
  around as a credential.
- **Scoped to the application.** When the OAuth client is limited to one or more applications, the
  `roles` claim keeps only the roles of those applications, and the `applications` claim is cut down
  to them. An application never learns which roles its users hold in other applications.
- **Roles, not permissions.** The id_token carries role names such as `orders:dispatcher`. Mapping a
  role to its permissions is the application's own business: it declared that mapping itself
  ([permissions and roles](/concepts/permissions-and-roles/)).
- **Honest timing.** `auth_time` is when the person actually signed in, carried through refreshes,
  so an application can apply its own maximum session age.

It also carries the person's `sub` (their `prn_` id), `name`, `email`, `type`, `tier`, home client
(`client_id`, when they have one) and `clients`.

## The access token: a credential

An access token is a signed JWT (RS256 by default) that the platform API accepts as a bearer token. Its default
lifetime is one hour (`FC_JWT_ACCESS_TOKEN_TTL_SECS`). Every access token carries a `token_use`
claim that puts it in one of two classes:

| `token_use` | Issued to | Carries | Accepted by the API |
|---|---|---|---|
| `api` | The client-credentials grant (service accounts, developer credentials); interactive logins through an OAuth client flagged `apiAccess` | `tier`, `clients`, `roles`, `applications`, granted permissions in `scope` | Yes |
| `identity` | Interactive logins through any other OAuth client | Who the person is; empty authority claims | **No**, refused by the API |

The API's check is an allowlist: only `api` (or the absent marker of a console session or a legacy
token) is admitted. Any other class, including `identity` and the tokens of the
[field-worker](/concepts/field-workers/) plane, is refused, so a future token class is closed to the
API by default.

An identity access token still has uses: it satisfies the OAuth requirement that a token response
contain an access token, and it can call `/oauth/userinfo`, which answers with the same confinement
the application's id_token had.

### Why a relayed user token cannot act as the user

Suppose a person signs in to a third-party reporting application through FlowCatalyst. If the access
token that application received could call the platform API, the application could act as that
person: read everything they can read, change everything they can change. A leaked browser token
would do the same.

FlowCatalyst closes that door. An interactive login gets an identity token by default, so whatever an
application does with it, it cannot drive the platform API. When an application needs the platform
API, it calls as **itself**, with its own service account and its own, narrower permissions.

### `apiAccess`: the explicit exception

A trusted first-party application, such as an operator console built on FlowCatalyst, may need to
call the API as the signed-in person. Its OAuth client can be flagged **`apiAccess`**. Its interactive
logins then receive `token_use=api` tokens, **narrowed to the client**: only the roles of the client's
applications, the person's applications intersected with the client's, and permissions derived from
those narrowed roles. An application-scoped client can never mint authority beyond its own
applications, however broad the person's own access is.

## The authority claims

| Claim | Holds |
|---|---|
| `tier` | `ANCHOR`, `PARTNER` or `CLIENT`: how far the principal reaches across clients ([tenancy](/concepts/tenancy/)) |
| `clients` | `["*"]` for an anchor, otherwise `id:identifier` pairs for each client reached |
| `applications` | `["*"]` for every application, otherwise `id:code` pairs ([applications](/concepts/applications/)) |
| `all_applications` | The older boolean form of `"*"` in `applications`. Deprecated, still emitted |
| `roles` | The principal's role names |
| `scope` | The **granted permissions**, space-separated |
| `type` | `USER` or `SERVICE` |
| `azp` | The OAuth client the token was minted through, when there is one |

`scope` is a real OAuth scope: a list of permission codes. By default it is the principal's whole
permission ceiling, flattened from its roles. A caller can ask for less by sending `scope` on the
token request; it receives the intersection with its ceiling, never more. Permissions it does not hold
are dropped. If a client-credentials request asks only for permissions the principal does not hold, the
answer is `invalid_scope`. The OpenID scopes (`openid`, `profile`, `email`, `offline_access` and so on)
are not permissions and are not counted.

**Why narrow.** A job that only publishes events can hold a token that only publishes events. If that
token leaks, the damage is bounded by what was asked for, not by everything the service account may
do.

## Refresh tokens

Only interactive logins that ask for `offline_access` get a refresh token; the client-credentials
grant never does, because the client can simply ask again.

- **Rotated on every use.** Each refresh returns a new refresh token and retires the old one.
- **Replays revoke the family.** Presenting a retired refresh token revokes the whole family of tokens
  descended from the same sign-in. Of two concurrent presentations of one token, exactly one wins.
- **Bound to its client.** Only the OAuth client it was issued to can use it.
- **Absolute deadline.** A family dies a fixed time after the original sign-in (`OIDC_REFRESH_TOKEN_TTL`,
  7 days by default). Rotation never extends it.
- **Fresh authority.** The new tokens are derived from the principal as it is **now**, so a role
  removed since sign-in is gone after the next refresh, and a deactivated account cannot refresh.

## Signing keys

When `FLOWCATALYST_APP_KEY` is set, the platform keeps its signing keys in the database (`FC_JWT_KEY_STORE=database`, the default) and rotates them on its own. It holds a key for each algorithm: RS256, EdDSA (Ed25519) and ML-DSA-65 for tokens, and a separate HS256 key for session cookies. The asymmetric keys rotate every 90 days and the HS256 key every 30. A new key is published at `/.well-known/jwks.json` for a day (five minutes for HS256) before it signs, so relying parties' cached key sets pick it up, and a retired key keeps verifying until the longest token it could have signed has expired. Discovery is at `/.well-known/openid-configuration`.

A first start adopts the RSA key already in configuration as the active RS256 key under its existing `kid`, so tokens in circulation stay valid. Session cookies are HS256 and never appear in the key set. An operator can list keys, rotate one at once or expire one with `fc-server signing-keys list | rotate | expire`; the runbook is [Rotate the signing keys](/operations/runbooks/key-rotation/). With `FC_JWT_KEY_STORE=config` the platform keeps the older behaviour: the configured key is used as is and never rotated. The platform refuses to start with no key at all.

Access tokens are RS256 unless the operator sets `FC_JWT_ACCESS_TOKEN_ALG=EdDSA`. Do that only when every SDK that verifies your access tokens supports EdDSA. Field tokens and client assertions stay RS256.

:::note[Not released yet]
The switch for ML-DSA-65, the per-client access-token algorithm, the `ML-DSA-65` value of `FC_JWT_ACCESS_TOKEN_ALG` and the opaque session cookie described below are on the development line and are not in a released version yet (checked 2026-12-03). In a released version the key set always holds an ML-DSA-65 key and the rules above apply as written.
:::

**ML-DSA-65 is off unless the deployment sets `FC_JWT_MLDSA_ENABLED=true`.** ML-DSA-65 (FIPS 204, a post-quantum signature; in JOSE it is RFC 9964, with JWS `alg` `ML-DSA-65` and JWK `kty` `AKP`) is an option you turn on, not a default. The switch is a boolean and defaults to `false`. Set it the same on every process.

- Off: no ML-DSA-65 key is generated, loaded, published in the key set or advertised in discovery. Creating or updating an OAuth client with `ML-DSA-65` is refused with the validation code `SIGNING_ALG_NOT_ENABLED`, the console form does not offer it, `fc-server signing-keys rotate --alg ML-DSA-65` refuses, and `FC_JWT_ACCESS_TOKEN_ALG=ML-DSA-65` stops startup.
- On: the platform holds an ML-DSA-65 key and publishes it, but nothing is signed with it until an OAuth client selects it. Access tokens stay RS256 by default.

**Access-token algorithm per OAuth client.** An OAuth client chooses the algorithm of its access tokens with `access_token_signed_response_alg`, next to `id_token_signed_response_alg`: `RS256` or `ML-DSA-65`, or unset to follow the platform default. EdDSA is not offered per client. The setting applies to every access token minted for a request bound to that client: the authorization-code grant and its refreshes, and the `client_credentials` grant of the client's service account. Tokens minted with no client in hand (the dashboard client switch, `/auth/refresh`, a developer credential, the service-account admin token mint) use the platform default. Field tokens, client assertions and session cookies are not affected. A client set to `ML-DSA-65` on a server with no ML-DSA-65 key gets `server_error` from `/oauth/token`; the platform never falls back to an RS256 token. Discovery lists the algorithms access tokens can be signed with in `access_token_signing_alg_values_supported`.

**The platform default.** `FC_JWT_ACCESS_TOKEN_ALG` accepts `RS256` (the default), `EdDSA` and `ML-DSA-65`; any other value stops startup. A configured algorithm with no signing key fails token requests with `server_error` instead of falling back to RS256. Leave it on `RS256`. The `ML-DSA-65` value makes every client that has not chosen an algorithm, and every token minted with no client in hand, use ML-DSA-65; it is a switch for the case where RSA is broken, not a step in a rollout. `EdDSA` is not a step towards post-quantum signatures: Ed25519 is as exposed to a quantum computer as RSA.

### Moving a client to ML-DSA-65

1. Set `FC_JWT_MLDSA_ENABLED=true` on every process and restart. The first API process generates the ML-DSA-65 key, or adopts the configured one.
2. Check every service that verifies the client's tokens. Each must be able to verify ML-DSA-65 (see the table below), and the request path must carry a token that is about 4 KB larger (see the sizes and limits below).
3. Set the client's `access_token_signed_response_alg` (and `id_token_signed_response_alg`) to `ML-DSA-65`. A client that has not chosen keeps getting RS256.

An ML-DSA-65 signature is 4.4 KB in a token whatever the token holds, so every token is about 4 KB larger than its RS256 form:

| Access token for | RS256 | ML-DSA-65 |
|---|---|---|
| 1 role, 1 client, 1 application | 1.1 KB | 5.2 KB |
| 5 roles, 3 clients, 2 applications | 1.4 KB | 5.5 KB |
| 40 roles, 20 clients, 10 applications | 4.2 KB | 8.3 KB |
| 150 roles, 60 clients, 20 applications | 12.3 KB | 16.4 KB |

Check what the tokens pass through before a client moves:

| Where | Limit |
|---|---|
| AWS Application Load Balancer | 16 K for one header, 64 K for all request headers; fixed. Over it: `413` |
| The platform, and Go services | 1 MiB of request headers (`net/http` default) |
| Node services | 16 KB for all request headers together (`--max-http-header-size`) |
| Java framework services | 32 KiB for all request headers together |
| nginx, Apache in front of a relying party | commonly 8 KB for one header line by default |
| A browser cookie | 4096 bytes: a session kept in a cookie cannot hold such a token |

A relying party that keeps tokens in a cookie must move to a server-side session first.

Which SDKs and framework verifiers accept ML-DSA-65:

| Verifier | RS256 | EdDSA | ML-DSA-65 |
|---|---|---|---|
| Go SDK | yes | yes | yes |
| TypeScript SDK | yes | yes | needs Node.js 24.7.0 or later and `jose` 6.1.0 or later; elsewhere refused with an error that names the missing support |
| PHP SDK (Laravel) | yes | yes (`ext-sodium`) | only where PHP's OpenSSL extension can verify it; tested on PHP 8.4.28 and 8.6.0, not on 8.2 or 8.3; elsewhere refused and logged |
| Rust SDK (feature `auth`) | yes | no, refused | yes |
| Java SDK | no platform-token verifier | | |
| Python SDK | no platform-token verifier | | |
| Application framework (Go and Java) | yes | no | yes |

A Java application that must verify platform tokens uses the application framework. The verifiers accept an explicit list of algorithms; HS*, ES*, PS* and `none` are refused everywhere.

**ID-token algorithm per OAuth client.** An OAuth client chooses the algorithm of its ID tokens with `id_token_signed_response_alg`, in the console's OAuth client form or through the API: `RS256` (the default), `EdDSA` or `ML-DSA-65`. The key set always holds a key for every algorithm, so a client can switch without an operator step, and discovery lists all three. A relying party must support the algorithm it picks.

:::note[Not released yet]
With the ML-DSA-65 switch on the development line, `ML-DSA-65` is available only when `FC_JWT_MLDSA_ENABLED=true`; with it off the key set and discovery list `RS256` and `EdDSA` only (checked 2026-12-03).
:::

## Console sessions

The console uses a session cookie rather than a bearer token. The cookie carries an authority-bearing
session token and is only honoured for state-changing requests from the platform's own origin, which
closes cross-site request forgery. It is the platform's own session and is never handed to an
application.

:::note[Not released yet]
On the development line the session cookie (`__Host-fc_session` where it is Secure, `fc_session` otherwise) carries an opaque handle instead of a signed token: 32 random bytes, base64url, 43 characters. The session is kept on the server in the `iam_sessions` table, keyed by the SHA-256 of the handle. Sign-out, a password change and session invalidation delete the rows. Cookies issued before the change keep working until they expire, for at most one session lifetime (`OIDC_SESSION_TTL`). A handle is never accepted as an API bearer. This is not in a released version yet (checked 2026-12-03).
:::

## Read next

- [Token claims reference](/reference/tokens-and-claims/): every claim of every token.
- [Use FlowCatalyst as your app's identity provider](/guides/apps/oidc-login/)
- [Call the platform API as a service account](/guides/apps/call-the-api/)
- [Decision: id_token as an assertion, access token as a credential](/decisions/0021-id-token-assertion-access-token-credential/)
- [Decision: session tokens are owned by sessiontoken](/decisions/0001-session-tokens-owned-by-sessiontoken/)
- [OAuth and OIDC routes outside the OpenAPI document](/reference/http-api/non-openapi/)
