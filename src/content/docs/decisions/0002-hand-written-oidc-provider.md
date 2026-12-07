---
title: "A hand-written OIDC provider instead of a library"
description: "The platform's OAuth 2.0 and OpenID Connect provider side is written in-house; libraries are used only for the client side (bridging to external identity providers) and for JWT and WebAuthn primitives."
sources:
  - "go:docs/architecture.md (Auth)"
  - "go:docs/adr/0001-session-token-vs-oauth.md (Update 2026-05-28)"
  - "go:internal/platform/auth/oauthapi, authservice, grantstore"
  - "go:docs/oidc-security-audit.md"
  - "go: git history: de75e4ac and the preceding oauthapi ports, 2026-05-28"
---

## Status

Accepted. The decision was taken one day after [ADR 0001](/decisions/0001-session-tokens-owned-by-sessiontoken/)
anticipated it, and no OAuth library has been in the dependency list since.

## Date

2026-05-28

## Context

FlowCatalyst is an OAuth 2.0 and OpenID Connect **provider**. It issues access, refresh and ID tokens
to SDK consumers (`client_credentials`) and to people (`authorization_code` with PKCE), and it
publishes discovery and a JWKS document. The first implementation composed a general-purpose OAuth
library for those endpoints.

The platform's needs pulled against that library's model:

- Tokens carry **platform-specific claims**: `tier`, `scope` (granted permissions), `clients`, `roles`,
  `applications`, `all_applications` and `token_use`. Each is computed from the principal at mint time.
- Signing keys **rotate**, and the JWKS document must publish the current key and the previous one so
  tokens signed just before a rotation still verify.
- Public clients need PKCE, with rules the platform sets itself (for instance `S256` only at
  `/oauth/authorize`).
- Clients have **per-client behaviour**: rate limits, application confinement, loopback redirects for a
  command-line client, and an absolute refresh-family lifetime.
- The wire shape of every endpoint is a contract (see
  [ADR 0003](/decisions/0003-openapi-lockfile-is-the-compat-authority/)), so the platform needs exact control over
  status codes, error bodies and headers.

The library was storage-backed and opinionated about sessions and claims. Each platform rule meant
bending it through hooks, and ADR 0001 had already shown one place where the shapes simply did not
match.

## Decision

Write the provider side by hand, one endpoint at a time, and remove the library.

- `auth/oauthapi` serves token, authorize, introspect, revoke and userinfo, plus
  `/.well-known/openid-configuration` and the JWKS document.
- `auth/authservice` mints and validates the JWTs and builds the JWKS.
- `auth/grantstore` persists authorization codes, refresh tokens and pending-authorisation state in
  the `oauth_oidc_payloads` table.
- `auth/sessiontoken` keeps the cookie path from ADR 0001.

Libraries are still used where they are primitives or a client:

- `golang-jwt/jwt/v5` for JWT encoding and decoding;
- `coreos/go-oidc` and `golang.org/x/oauth2` for the OIDC **bridge**, where FlowCatalyst is a *client*
  of an external identity provider (see [Federation](/concepts/federation/));
- `go-webauthn` for passkeys and `x/crypto/argon2` for password hashing.

The port was done in a sequence of small commits on one day (foundation, token, introspect and revoke,
discovery and JWKS, authorize, then removal), each leaving the tree working.

## Consequences

**Good**

- Full control of the wire contract and of claim computation, in code that reads top to bottom.
- Multi-key JWKS rotation, the platform's PKCE rules and per-client limits are ordinary code rather
  than library extensions.
- A smaller dependency graph for the most security-sensitive part of the platform.
- The one deliberate exception to client credentials (a developer user minting a token as themselves) is
  an explicit branch in the token handler, re-checked on each mint.

**Bad**

- The platform owns protocol correctness. A library's years of review do not come for free, so the
  platform carries its own security audit and tests of the provider endpoints. Defects found since have been in the platform's code, such as refresh rotation having to be
  made atomic.
- New protocol features (for instance a new grant type) are written rather than enabled.
- A reader must know OAuth and OIDC well to review the provider.

## Alternatives considered

- **Keep the library and patch around it.** Rejected for the reasons above: every platform rule
  needed a workaround and the storage model did not fit stateless tokens.
- **Another OAuth server library.** Any storage-backed provider framework has the same shape.
- **A separate identity product in front of the platform.** This would put claim computation
  (roles, applications, tier) in a second system that has to read the platform's data.

## Links

- [Tokens](/concepts/tokens/) and [Federation](/concepts/federation/)
- [Platform security](/platform/security/)
- [ADR 0001: session tokens are owned by sessiontoken](/decisions/0001-session-tokens-owned-by-sessiontoken/)
- [ADR 0021: id_token as an assertion, access token as a credential](/decisions/0021-id-token-assertion-access-token-credential/)
