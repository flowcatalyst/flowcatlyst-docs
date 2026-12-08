---
title: "Session tokens are owned by sessiontoken"
description: "The session-cookie JWT lives in its own small package, separate from the OAuth endpoints, so the cookie path does not depend on a storage-backed OAuth library."
sources:
  - "go:docs/jwt-signing-keys.md"
  - "go:docs/adr/0001-session-token-vs-oauth.md"
  - "go:internal/platform/auth/sessiontoken/sessiontoken.go"
  - "go:docs/architecture.md (Auth)"
  - "go:docs/wire-contract.md (Authentication)"
---

## Status

Accepted. The OAuth-library half of the original record is moot: it was overtaken by
[ADR 0002](/decisions/0002-hand-written-oidc-provider/), which removed the library entirely. The
package split this record introduced still stands.

:::note[Update, 2026-12-02]
The signing described below has changed since this record. With `FLOWCATALYST_APP_KEY` set, the platform keeps its signing keys in a database keyring and rotates them itself, and the session cookie is signed with HS256, no longer with the RS256 key pair that signs access tokens. The package split in this record still stands, and the OAuth endpoints and `sessiontoken` still read their keys from one shared source (the keyring). `FC_JWT_KEY_STORE=config` keeps the older behaviour: one configured RSA key, RS256 for every token, session cookies included. See [key rotation](/operations/runbooks/key-rotation/#the-jwt-signing-key).
:::

:::note[Update, 2026-12-03, not released yet]
A further change is on the development line and is not in a released version yet (checked 2026-12-03). The session cookie (`__Host-fc_session` where Secure, `fc_session` otherwise) no longer holds a signed token. It holds an opaque handle of 32 random bytes, base64url, 43 characters, and the session is kept server-side in the `iam_sessions` table, keyed by the SHA-256 of the handle. Sign-out, a password change and session invalidation delete the rows. Cookies issued before the change keep working until they expire, at most one session lifetime (`OIDC_SESSION_TTL`), and a handle is never accepted as an API bearer. The `sessiontoken` package keeps verifying the older signed cookies for that period and the HS256 session key signs nothing new. The reasons this record gives for a separate package (a stateless token minted outside any grant) no longer describe new sessions; the package split itself is unchanged. See [tokens](/concepts/tokens/#console-sessions).
:::

## Date

2026-05-27

## Context

The platform signs JWTs in two places that look alike but behave differently:

1. **OAuth access tokens**, returned by `POST /oauth/token` and checked at `POST /oauth/introspect`.
   These are the machine-to-machine and OpenID Connect surface.
2. **Session-cookie tokens**, minted by `POST /auth/login` (and by the OIDC bridge callback after a
   single sign-on round trip), set as the `fc_session` cookie, and validated by the authentication
   middleware on every later request.

Both paths first went through one third-party OAuth library. The OAuth endpoints fitted it. The
cookie path did not. The library assumes every token comes out of a *grant flow* that writes the
token to storage and later validates it by looking it up. A session cookie is a stateless,
self-contained JWT minted outside any grant. There is nothing in storage to look up.

The mismatch showed up as workarounds:

- minting a session token meant building a synthetic access request and granting a scope through it,
  because the library overwrote the token's `exp`, `scope` and `aud` claims from the request;
- introspecting a token that was not in storage failed early in a way that stopped any stateless
  validator from running, so adding one beside the storage-backed one did not help.

These were not bugs in the library. It is built to be storage-backed and the cookie path wanted to be
stateless.

## Decision

Split the JWT layer along the boundary it actually follows.

- The **OAuth surface** (`/oauth/*`, discovery, JWKS) is one component with its own client storage and
  token strategy.
- **`sessiontoken`** is a small standalone package that handles session-cookie and bearer-token JWTs
  end to end: `Mint` and `Validate`, built directly on `golang-jwt/jwt/v5`. It depends on nothing else
  in the authentication area.

Both sign with the same RS256 key pair, so a signature verifies on either side of the line. The
*shape* of each token is owned in exactly one place. `sessiontoken` writes the platform's standard
claim set (`iss`, `sub`, `iat`, `exp`, `nbf`, `tier`, `scope`, `email`, `clients`, `roles`,
`applications`) and the middleware reads the same names, so a session token and an OAuth-minted token
are interchangeable to anything downstream. See [Tokens](/concepts/tokens/) and
[Tokens and claims](/reference/tokens-and-claims/).

## Consequences

**Good**

- Minting and validating a session token are one call each. The package says honestly what it does.
- The authentication middleware needs only a public-key validator, not an OAuth provider object.
- Adding a claim means editing one struct and two functions, with no library session plumbing.
- The package is where token-class rules live. `IsAPICredential` is an allowlist on the `token_use`
  claim: an `api` marker (or none, for cookies) is admitted and any other value is refused, so a
  new token class is closed to the API by default.

**Bad**

- The platform owns session-cookie security: algorithm choice, claim validation and expiry checks.
  The surface is small and covered by unit and fuzz tests, but it is ours.
- The OAuth endpoints and `sessiontoken` must keep using the same signing key. They do, because both
  take it from the same source.
- The package grew past the "about 120 lines" the first record gave as its size, because later work
  added `token_use`, `all_applications`, principal type and `iat` handling. It remains one file with
  no dependencies on the rest of the authentication code.

## Alternatives considered

- **Keep both paths in the OAuth library.** Rejected: it forced a synthetic grant for every cookie and
  broke stateless introspection.
- **Store session tokens like grants.** This would have made the cookie path fit the library, at the
  cost of a database lookup per request and a table to prune. Stateless validation was the point.
- **Wait and fix it inside the library.** The friction was structural, not a defect, so there was
  nothing to fix.

## Links

- [Tokens](/concepts/tokens/): token classes, the claims they carry and how they are checked.
- [Tokens and claims reference](/reference/tokens-and-claims/)
- [ADR 0002: a hand-written OIDC provider](/decisions/0002-hand-written-oidc-provider/)
- [ADR 0021: id_token as an assertion, access token as a credential](/decisions/0021-id-token-assertion-access-token-credential/)
