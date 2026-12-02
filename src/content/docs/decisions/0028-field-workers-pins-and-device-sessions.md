---
title: "Field workers: platform-held PINs and device-bound sessions"
description: "Why field-worker sign-in moved from per-application PINs into a separate platform identity plane with device-bound tokens."
sources:
  - "go:docs/field-worker-identity-design.md (sections 3, 9, 10)"
  - "go:docs/field-worker-identity-p1-spec.md"
  - "go:internal/platform/fieldidentity"
  - "go:internal/platform/fieldauth"
---

## Status

Accepted. Built and released in the server and the SDKs in November 2026.

## Date

2026-10-19 (design committed and the six decisions ruled that day).

## Context

Drivers, pickers and yard-gate staff signed in with PINs that each application held for itself. Every application had to reimplement hashing, lockout, reset and device logic. With four-digit PINs that usually meant no hard lock and no defence against guessing across accounts. A leaver had to be disabled in each application, there was no identity shared by a worker who both picks and drives, and no device binding or audit.

Field workers also differ from office users. They often have no email address, they use shared handhelds or kiosks as well as personal phones, they wear gloves, and coverage at their sites is patchy.

## Decision

Six decisions were ruled together.

1. **A new identity plane.** `field_identities` (`fwu_`), one row per (client, worker code). Field workers are not platform principals (global unique email, tokens that carry platform authority) and not portal identities (keyed by email, no refresh tokens, browser redirects). The same reasoning as [the portal plane](/decisions/0026-separate-portal-identity-plane/) applies: the failure mode of separation is credential duplication, which is benign.
2. **The platform-owned client library takes the PIN.** The library calls `/field/*` directly. This is a narrow, deliberate exception to the portal rule that credentials are entered only on platform pages. The application backend still never sees a PIN, and hosted pages in a browser tab are hostile to gloves and kiosks.
3. **Platform-issued, device-bound field tokens** that application backends verify, rather than the portal pattern of exchanging an id_token for an application session. Revocation, device binding and shift caps stay central. A token carries `token_use: "field"`, and is bound to the device key through a `cnf.jkt` confirmation, with a DPoP-style proof and server nonce on each call (device clocks are unreliable, so replay protection cannot rest on `iat`).
4. **No offline login in v1.** A session started online continues offline; signing in while offline is a later, per-client phase to build only after a measured need.
5. **No biometrics or unlock keys on SHARED devices.** SHARED devices use worker code plus PIN (or badge plus PIN); a 15-minute idle limit and a hand-over action are mandatory.
6. **PIN policy.** Six digits by default (four by client opt-in, with a hard lock at five), a hard lock at 10 cumulative failures, supervisor unlock, peppered hashing, and rehash of imported legacy hashes on first success.

Devices are enrolled with a short-lived single-use code, shown as a QR code, and each has a mode (`PERSONAL` or `SHARED`) with different rules. A grant from identity to application gates sign-in, as on the portal plane, and grant failures are reported only after the PIN check so a wrong guess learns nothing.

## Consequences

Good:

- One hardened implementation of hashing, back-off, lockout, audit and events for all applications.
- A leaver is disabled once. A worker has one identity across applications.
- A stolen token is useless without the device key.

Bad:

- Platform availability becomes critical at shift start. Continuation of existing sessions is the only hedge until offline login exists.
- Five server SDKs and a client library had to be built and kept in step.
- Old rugged devices may lack attestation or hardware-backed keys; attestation is recorded and enforced only by policy.
- Taking PINs in a library, not on a platform page, is an accepted weakening of the portal rule.

## Alternatives considered

| Alternative | Why not |
|---|---|
| Keep PINs in each application | Costs nothing to build but duplicates every control and gives no shared identity. Worth replacing once a second application adopts the plane. |
| Field workers as platform principals or portal identities | Wrong keys (email), wrong authority model, no refresh tokens. |
| A hosted PIN page | Poor on gloves and kiosks; adds a browser hop to every shift start. |
| Offline login in v1 | Large surface for a need not yet measured. |

## Links

- [Field workers](/concepts/field-workers/)
- [Field protocol reference](/reference/field-protocol/)
- [Field workers API](/reference/http-api/field-workers/)
- [Field overview guide](/guides/field/overview/)
- [Field sign-in options](/decisions/0029-field-sign-in-options/)
