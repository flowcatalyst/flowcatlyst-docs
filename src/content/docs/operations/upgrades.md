---
title: "Upgrades and compatibility"
description: "What is released and how, what stays compatible across versions (the wire contract, the runtime contracts, the database), the order to upgrade the parts of a deployment in, a pre-upgrade checklist, verification afterwards and what rollback means with forward-only migrations."
sources:
  - "go:docs/jwt-signing-keys.md (Upgrading a deployment)"
  - "go:docs/environment-variables.md (Turning payload storage on)"
  - "go:docs/payload-offload-design.md (section 10)"
  - "go:docs/releasing.md (Published artifacts; Java SDK (GitHub Packages))"
  - "go:docs/releasing.md"
  - "go:docs/wire-contract.md (What counts as a breaking change, How it's enforced)"
  - "notes:client-specific/production-deploy-checklist-2026-10.md (pattern only)"
  - "go:docs/large-table-schema-changes.md (expand and contract)"
  - "go:internal/migrate/migrate.go"
  - "go:ingestor/README.md (Contract version 2)"
  - "go:docs/router-architecture.md (config document, settled hook)"
  - "go:scripts/ops/"
  - "go:cmd/fc-server/main.go"
---

## What is released, and how

| Line | Versioned how | Current |
|---|---|---|
| Platform (`fc-server`) | Image `ghcr.io/flowcatalyst/fc-server:X.Y.Z` and `:latest`, published with each `fcdev` release (same tag and commit); or build from a commit of the platform repository, in which case `GET /health` reports the commit you stamped as `VERSION` | the `fcdev` release version, from v0.17.0 |
| fcdev | Tags `fcdev/vX.Y.Z`, with GitHub release archives | v0.44.1 |
| Go SDK | Tags, served by the Go module proxy | v0.13.0 (from v0.1.0 it needs Go 1.27; `auth.JwksCache.Get` now returns jwx v4's `jwk.Set`) |
| TypeScript, Laravel SDKs | Tags in their split repositories | v0.35.0, v0.33.0 |
| Java SDK | Tags `java-sdk/vX.Y.Z`; the jar is published to GitHub Packages (Maven) from 0.0.30 | 0.5.0 |
| Ingestor runtime | Tags `ingestor/vX.Y.Z`: image `ghcr.io/flowcatalyst/ingestor:X.Y.Z` and `:latest`, and the jar on a GitHub Release | 0.6.1 |
| Ingestor API (what Java functions and extensions compile against) | Tags `ingestor-api/vX.Y.Z`, released only when the API changes; a build installs it from the tag | 1.3.1 |
| Function SDKs, field libraries | Their own tags | see [SDKs](/sdks/) |

Each line is released on its own, when it changes. The platform moves continuously; treat each
deployment of a new commit as an upgrade and use the checklist below.

## What stays compatible

### The HTTP API

The platform's HTTP API is a stable wire contract. Renaming a field, changing an enum value, changing
a status code for an error, adding or removing a response field, changing an operation id or a
pagination shape are all breaking changes, and the build refuses them: the committed OpenAPI lockfile
must match the server, and replay tests check status, headers and bodies. Breaking changes are made
deliberately, as new versions of an operation, never as a side effect. See
[the OpenAPI lockfile](/decisions/0003-openapi-lockfile-is-the-compat-authority/) and
[wire conventions](/reference/wire-conventions/).

The practical consequence: **upgrading the platform does not require upgrading applications or
SDKs.** Upgrade the platform first, then applications one at a time.

### Between the platform's own parts

| Contract | Rule |
|---|---|
| Platform ↔ ingestor runtime | Contract version 2, with additions only. A platform ignores fields it does not know; a runtime treats an endpoint an older platform lacks (`404`) as "not supported" and carries on. A definition a runtime cannot read is reported as a failed route, not a failed poll |
| Platform ↔ router | The router-config document and the delivery callback. The settled-group hook is optional; without it the platform's reaper recovers within 2 minutes |
| Platform ↔ function runners | The control plane is versioned by runtime and capability; runners advertise what they run |
| Scheduler ↔ API tier | Both sign and verify dispatch messages with a key derived from `FLOWCATALYST_APP_KEY`; keep the key identical during an upgrade |

### The database

Migrations are forward-only. The policy for schema changes is **expand and contract**: a change that
the running code depends on (renaming or dropping a column) is split across releases so that the
previous code keeps working against the new schema during a rolling deploy. Data migrations are
idempotent. A release that needs more (an online index build on a large table, a re-keying script)
ships an ops script in `scripts/ops/` whose header says whether to run it before or after the deploy.

## Upgrade order

```mermaid
flowchart LR
  B[Back up the database] --> P[Run pre-deploy ops scripts]
  P --> M["Start one platform process<br/>(migrations run)"]
  M --> A[Roll the API tier]
  A --> W[Roll the worker tier]
  W --> R[Roll the router]
  R --> F[Roll runners and ingestors]
  F --> X[Run post-deploy ops scripts]
  X --> S[Upgrade SDKs and applications, one at a time]
```

1. **One platform process first.** Migrations run when a database-backed process starts and take no
   lock across processes, so let a single process apply them (`migrations applied` in its log) before
   the rest start.
2. **The API tier next**, because everything else talks to it and it accepts older callers.
3. **Then the worker tier** (scheduler, stream processor, scheduled jobs, outbox). With standby, roll
   the standby first, then the leader; leadership moves once.
4. **Then the router**, the same way. Give it a stop timeout above `FC_DRAIN_TIMEOUT_SECONDS`.
5. **Then function runners and ingestor runtimes**, one replica at a time, waiting for readiness.
6. **Then applications and SDKs**, separately and one at a time, so a problem has one cause.

A single-image, all-in-one deployment collapses steps 2 to 5 into one restart.

### Release notes worth planning for

**The signing keyring.** A release with the signing keyring (migration 132, `FC_JWT_KEY_STORE`) changes how
tokens are signed when `FLOWCATALYST_APP_KEY` is set, which is the default for a production deployment:

- The first API process to start adopts the RSA key from configuration as the `ACTIVE` RS256 key, under the
  `kid` it already had, and generates the other keys. Tokens already issued, and relying parties' cached
  JWKS, stay valid. The adopted key is rotated away after 90 days; remove it from configuration after
  `fc-server signing-keys list` shows it `EXPIRED`.
- **New session cookies are signed with HS256**, not RS256. The new release still accepts the RS256 cookies
  minted before the upgrade until they expire. The mixed-version roll has not been tested: this page states
  only what the new code does. Check how a process still on the earlier release treats an HS256 cookie in
  a non-production environment before you rely on a rolling deploy, and expect that some people may be asked
  to sign in again during the roll or after a rollback.
- Every process that signs or verifies needs `FLOWCATALYST_APP_KEY`, because the private keys are sealed with
  it. To keep the previous behaviour (configured key, never rotated, RS256 cookies), set
  `FC_JWT_KEY_STORE=config`.

See [key rotation](/operations/runbooks/key-rotation/#the-jwt-signing-key).

:::note[Not released yet]
Three changes are on the development line and are not in a released version yet (checked 2026-12-03).

- **ML-DSA-65 is off by default.** `FC_JWT_MLDSA_ENABLED` defaults to `false`. A deployment that has not set it behaves as if the algorithm did not exist: no ML-DSA-65 key is generated, loaded, published in the JWKS or advertised in discovery. An existing ML-DSA-65 row in `jwt_signing_keys` is left as it is and loads unchanged when the switch is turned on. If an OAuth client already signs ID tokens with `ML-DSA-65`, its token requests fail with `server_error` after the upgrade until `FC_JWT_MLDSA_ENABLED=true` is set. Creating or updating a client with `ML-DSA-65` while it is off is refused with `SIGNING_ALG_NOT_ENABLED`, even when the client already holds that value and the same value is sent again.
- **Per-client access-token algorithm.** OAuth clients gain `access_token_signed_response_alg` (`RS256`, `ML-DSA-65` or unset). `FC_JWT_ACCESS_TOKEN_ALG` accepts `ML-DSA-65` as well as `RS256` and `EdDSA`, and an unknown value stops startup. A configured algorithm with no signing key fails token requests with `server_error` instead of falling back to RS256. Before a client opts in, every service verifying its tokens must verify ML-DSA-65 and its request path must carry a token about 4 KB larger; see [tokens](/concepts/tokens/#moving-a-client-to-ml-dsa-65).
- **Opaque session cookie.** Migration 175 adds the `iam_sessions` table. New sessions are an opaque handle (32 random bytes, base64url) kept server-side, keyed by its SHA-256; sign-out, a password change and session invalidation delete the rows. Session cookies issued by the previous release keep working until they expire, at most one session lifetime (`OIDC_SESSION_TTL`), so the HS256 session key is retired one session lifetime after every replica runs the new release. A handle is never accepted as an API bearer.
:::

**The payload table.** Migration 123 adds a table that holds event and dispatch-job payloads and, optionally,
offloads large payloads to object storage. Turn it on in two steps, in this order:

1. Deploy the release everywhere with `FC_PAYLOAD_TABLE_WRITES` off (the default). Nothing is written to the
   new table yet, and every instance learns to read both row shapes. Rolling back is still safe.
2. Set `FC_PAYLOAD_TABLE_WRITES=true` only once **every** instance of the deployment, including the scheduler
   and any separate worker or ingestion tier, runs that release. An instance from before it reads a row of the
   new shape as having no payload and delivers an empty body. Once rows are written in the new shape, rolling
   back to a release older than this one is unsafe; rolling back to this release with the switch off is safe.

Offloading to object storage (`FC_PAYLOAD_STORE`) is a third, optional step. See
[the payload table and payload store](/operations/database/#the-payload-table-and-payload-store).

## Pre-upgrade checklist

Before the window:

- [ ] Note the image or commit you run now, so you can redeploy it.
- [ ] Read what changed since that commit: migrations (`internal/migrate/sql/`), ops scripts
      (`scripts/ops/`), new or changed environment variables, and behaviour changes that make writes
      stricter.
- [ ] Find your database's last applied migration (`SELECT max(version_id) FROM goose_db_version WHERE
      is_applied`) and list every migration after it.
- [ ] **Back up the database** and prove the backup restores.
- [ ] Restore that backup into a scratch database and start the new build against it. Watch the
      migrations finish, and time them.
- [ ] For each migration or ops script touching a large table, check the table's actual size and
      decide whether to run the ops script first.
- [ ] Run the new build in a non-production environment with your applications on their **current**
      SDK versions: password and SSO sign-in, an OAuth code flow with refresh, a client-credentials
      token, each application's definition sync, a console write, an event published and delivered,
      a function invoked if you use functions, an ingestion run if you use ingestion.
- [ ] Decide the rollback trigger in advance (for example, sign-ins failing for more than N minutes).
- [ ] Pick a quiet window and tell the people who depend on the platform.

During the deploy:

- [ ] Take a final backup or note the point-in-time recovery position.
- [ ] Run any pre-deploy ops scripts.
- [ ] Start one process; watch for `migrations failed` and other `ERROR` lines.
- [ ] Roll the rest in the order above.
- [ ] Do not upgrade applications or SDKs in the same window.

After the deploy, in this order, stopping at the first failure:

1. [ ] `GET /health` reports the new version on every process; the console loads.
2. [ ] Password sign-in with a second factor; SSO sign-in through each identity provider you use.
3. [ ] A client-credentials token, used against the API by a service account consumer.
4. [ ] Dispatch flows: `fc_scheduler_pending_oldest_age_seconds` stays low, jobs complete, the
      router's pools drain.
5. [ ] One application's definition sync (dry run first).
6. [ ] Watch logs and dispatch metrics for 15 to 30 minutes: new `400` responses with validation
      codes mean an application sends something the platform now refuses.

## Rollback

Migrations are forward-only, so "roll back" means one of two things:

- **Code only.** Redeploy the previous image against the migrated database. This works when the
  release's migrations were additive (the expand half of expand and contract), which is the rule, but
  check the release's notes: a data migration may leave rows the old code misreads.
- **Code and data.** Restore the database from the pre-deploy backup and redeploy the previous image.
  Writes made after the backup are lost: events accepted, jobs delivered, sign-ins and configuration
  changes. See [backup and disaster recovery](/operations/backup-and-dr/#what-a-restore-means).

## fcdev

Developers upgrade their local tool with `fcdev upgrade` (`--check` to look only). A newer fcdev
migrates its embedded database forward the same way the server does. Keep fcdev reasonably close to
the platform version you deploy, so local behaviour matches.

## Read next

- [Database operations](/operations/database/#migrations).
- [Packages and versions](/reference/packages/): every release line and its current version.
- [Backup and disaster recovery](/operations/backup-and-dr/).
