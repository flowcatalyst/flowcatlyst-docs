---
title: "Laravel SDK"
description: "What the Laravel SDK covers, how to install it from its split repository, its requirements, artisan commands and where each capability is documented."
sources:
  - "go:clients/laravel-sdk/README.md"
  - "go:clients/laravel-sdk/composer.json"
  - "go:clients/laravel-sdk/VERSION"
  - "go:clients/laravel-sdk/src/FlowCatalystServiceProvider.php"
  - "go:clients/laravel-sdk/src/Console/Commands/"
  - "go:clients/laravel-sdk/src/Auth/Support/JwtSignature.php"
  - "go:docs/jwt-signing-keys.md"
  - "go:docs/releasing.md"
---

The Laravel SDK (`flowcatalyst/laravel-sdk`, current version 0.27.0) lets a Laravel application use
FlowCatalyst as its **identity provider and authorisation layer** and talk to the platform's
**control plane**: write events through the [transactional outbox](/concepts/outbox/), declare roles,
permissions, event types and subscriptions in code, verify signed deliveries, and manage platform
objects through a typed client.

## What is in the box

| Capability | Page |
|---|---|
| Sign users in through OIDC, `auth` middleware, stateless or local-user modes | [Auth](/sdks/php/auth/) |
| Roles and permissions as PHP attributes, `flowcatalyst:sync`, custom permission resolvers | [Permissions](/sdks/php/permissions/) |
| Typed client for event types, subscriptions, pools, roles, applications, ingestions, platform config | [Control plane](/sdks/php/control-plane/) |
| Portal identities (a client's own customers) | [Portal](/sdks/php/portal/) |
| Field-worker token verification | [Field](/sdks/php/field/) |
| Outbox: events, dispatch jobs, audit logs, pushes | [Outbox](/sdks/php/outbox/) |
| Verifying inbound signed deliveries | [Webhooks](/sdks/php/webhooks/) |
| Outbox table requirements per database | [Database](/sdks/php/database/) |
| Test helpers | [Testing](/sdks/php/testing/) |
| MCP server for AI agents | [MCP](/sdks/php/mcp/) |
| Every setting and environment variable | [Config](/sdks/php/config/) |

## Requirements

- PHP 8.1 or later and Laravel 10, 11, 12 or 13 (`composer.json`).
- For the outbox: MySQL 8.0+, PostgreSQL 12+ or MongoDB 4.4+.
- Optional: `spatie/laravel-permission` if you want roles and permissions mirrored into local tables.
- Optional: `ext-sodium` (bundled with PHP) to mint push tickets, and to verify EdDSA tokens (see below).

### Token algorithms

An OAuth client chooses the algorithm that signs its ID tokens (`RS256` by default, `EdDSA` or
`ML-DSA-65`), and the platform can sign access tokens with EdDSA too (`FC_JWT_ACCESS_TOKEN_ALG`; see
[Tokens](/concepts/tokens/)). The Laravel verifiers for **access tokens and ID tokens accept RS256 and
EdDSA** (Ed25519, also written `Ed25519`), each only against a JWKS key of the matching type (RSA for
RS256, OKP/Ed25519 for EdDSA). EdDSA verification needs `ext-sodium`; without it an EdDSA token is
refused. **ML-DSA-65 tokens are refused**: a client that signs in a Laravel application must use `RS256`
or `EdDSA` as its ID-token algorithm. Field-worker tokens stay RS256 only
([Field](/sdks/php/field/)).

:::note[Not released yet]
On the development line the Laravel verifiers (`JwtSignature`) can verify ML-DSA-65, but only where PHP's OpenSSL extension can: the SDK calls `openssl_verify` with a SubjectPublicKeyInfo built from the JWK's 1952-byte `pub`, and has no pure-PHP implementation. Tested: PHP 8.4.28 and 8.6.0 with OpenSSL 4.1.0 verify the shared test vector; PHP 8.2.35 and 8.3.36 with OpenSSL 4.0.3 cannot. A runtime probe (`JwtSignature::mlDsaSupported()`) decides; where it fails the token is refused and a warning names what is missing. Every other algorithm (HS*, ES*, PS*, `none`, ML-DSA-44, ML-DSA-87) is refused. The SDK supports PHP ^8.1, so an OAuth client whose tokens a Laravel application verifies must stay on `RS256` (or `EdDSA`) unless every deployment runs a PHP that passes the probe. This is not in a released version yet (checked 2026-12-03).
:::

## Install

The SDK is developed in the platform mono-repo under `clients/laravel-sdk`. Each release is split to
its own repository, `flowcatalyst/laravel-sdk`, and tagged `vX.Y.Z`. It is installed from that
repository's tags rather than from a package registry. Add the repository to your `composer.json`
and require a tag:

```json
{
  "repositories": [
    { "type": "vcs", "url": "https://github.com/flowcatalyst/laravel-sdk" }
  ],
  "require": {
    "flowcatalyst/laravel-sdk": "^0.27"
  }
}
```

```bash
composer update flowcatalyst/laravel-sdk
php artisan vendor:publish --tag=flowcatalyst-config
```

The service provider is auto-discovered. The publish step copies `config/flowcatalyst.php` into your
application; see [Config](/sdks/php/config/). Outbox migrations are published separately with
`--tag=flowcatalyst-migrations` (see [Outbox](/sdks/php/outbox/)).

## Quick start

Add the connection settings to `.env`:

```env
FLOWCATALYST_BASE_URL=https://your-instance.example.com

# Service account (client_credentials) for the control plane and sync
FLOWCATALYST_CLIENT_ID=your_client_id
FLOWCATALYST_CLIENT_SECRET=your_client_secret
FLOWCATALYST_APP_CODE=blog

# Sign users in with FlowCatalyst
FLOWCATALYST_OIDC_ENABLED=true
FLOWCATALYST_NATIVE_LOGIN=true
FLOWCATALYST_OIDC_CLIENT_ID=your_oauth_client_id
FLOWCATALYST_OIDC_CLIENT_SECRET=your_oauth_client_secret
FLOWCATALYST_OIDC_SCOPE="openid profile email offline_access"
```

Then protect routes the normal Laravel way and call the platform through the facade:

```php
use FlowCatalyst\Facades\FlowCatalyst;

Route::middleware('auth')->get('/dashboard', DashboardController::class);

$eventTypes = FlowCatalyst::eventTypes()->list();
```

## Artisan commands

| Command | Purpose |
|---|---|
| `flowcatalyst:scan` | Find attributed definition classes and cache them (`--clear` empties the cache first). |
| `flowcatalyst:sync` | Push roles, event types, subscriptions, connections, pools, principals, processes, scheduled jobs and push rules to the platform. See [Permissions](/sdks/php/permissions/). |
| `flowcatalyst:session-table` | Widen `sessions.user_id` to a string so the database session driver can store FlowCatalyst principals (`--rollback` reverts). |
| `flowcatalyst:verify-signature` | Check a delivery's timestamp, signature and body against `FLOWCATALYST_SIGNING_SECRET`. See [Webhooks](/sdks/php/webhooks/). |

## Local development

Run the platform locally with [`fcdev`](/platform/fcdev/) and point `FLOWCATALYST_BASE_URL` at it
(`http://localhost:8080` by default). If you use the outbox you also need `fcdev outbox` running,
because the SDK only writes rows; the relay is what forwards them.

## Related

- [Receive webhooks](/guides/apps/receive-webhooks/), [OIDC login](/guides/apps/oidc-login/),
  [Permissions in code](/guides/apps/permissions-in-code/) and
  [Sync definitions](/guides/apps/sync-definitions/) show the same tasks next to the other languages.
- [Permissions and roles](/concepts/permissions-and-roles/) and [Tokens](/concepts/tokens/) explain the
  model the SDK implements.
