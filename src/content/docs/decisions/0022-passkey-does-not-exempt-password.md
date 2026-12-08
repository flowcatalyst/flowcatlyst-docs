---
title: "2FA: a passkey does not exempt the password path"
description: "Why a domain that requires a second factor still challenges password sign-ins from users who also hold a passkey, and how reset treats strong factors."
sources:
  - "notes:plans-archive/2fa-implementation-plan.md"
  - "notes:plans-archive/auth-hardening-plan.md"
---

## Status

Accepted.

## Date

2026-06-05 (the 2FA plan was started that day). The password-reset refinements in `auth-hardening-plan.md` followed on 2026-06-06 and were adjusted later.

## Context

Internal users (those authenticated by the platform itself rather than by a federated identity provider) can sign in with a password or with a passkey. An administrator can require a second factor per email domain, choosing email PIN, a TOTP authenticator, or both.

A passkey sign-in is passwordless and phishing-resistant, so it is inherently multi-factor. The question is what a passkey on file means for the *password* route. If owning a passkey exempted the user from the second factor, then anyone who steals a password could sign in as that user and skip the challenge, even though the user's own habit is to use the passkey.

## Decision

- Signing in **with a passkey** is never challenged.
- A passkey does **not** exempt the password path. If the domain requires 2FA and the user chooses a password, they complete the second factor even if they have a passkey registered. Only the passkey-login route bypasses 2FA.
- Federated users are out of scope. They have no password and never traverse these flows.
- Users not yet enrolled when a domain turns 2FA on are forced to enrol at their next password login. The password verifies, but no session is granted until a factor exists.
- Recovery codes are issued at enrolment: single use, shown once, hashed at rest, regenerable.
- Optional per-domain "remember this device" uses a hardened cookie (`__Host-`, HttpOnly, Secure, SameSite=Strict), revoked on password change or 2FA reset.
- Password reset is strength-aware. Users without a second factor reset by email. Users with TOTP or a passkey confirm the reset with that factor; an email PIN never authorises a reset. A passkey counts as a strong factor for this purpose. An approval queue for resets (`FC_PASSWORD_RESET_REQUIRE_STRONG_FACTOR`) is opt-in and off by default.

## Consequences

Good:

- A stolen password is not enough on a domain that requires 2FA, whatever other credentials the user holds.
- The rule is easy to state to users: use the passkey and you are done, use a password and you confirm a second factor.
- Reset cannot be used to downgrade protection, because it asks for the strongest factor the user has.

Bad:

- A user with a passkey who types a password still gets a challenge, which can feel redundant.
- Enrolment on first password login is a one-off interruption when a domain starts requiring 2FA.
- More states (interstitial enrolment, remembered devices, recovery codes) to test and support.

## Alternatives considered

| Alternative | Why not |
|---|---|
| Exempt users who own a passkey from the password challenge | Opens a bypass for anyone who knows the password. |
| Disable password sign-in once a passkey exists | Too disruptive; some devices cannot use passkeys. |
| Require 2FA after passkey sign-in as well | Adds friction to the strongest method with no security gain. |

## Links

- [Second factors](/concepts/second-factors/)
- [Principals](/concepts/principals/)
- [Platform security](/platform/security/)
- [WebAuthn API](/reference/http-api/webauthn/)
- [Reset approvals API](/reference/http-api/reset-approvals/)
