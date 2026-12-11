// The site map: the single source for the sidebar (astro.config.mjs) and for the stub pages
// (scripts/scaffold-stubs.mjs). 
//
// A page is { slug, title, purpose, sources, ext? }. `slug` is relative to src/content/docs/.
// A group is { label, items: [...] } and maps to a nested sidebar group.
// A section is { label, dir, auto?, items, stubs? }. `auto: true` uses Starlight autogenerate.
// Pages with `external: true` are listed in the sidebar but not stubbed (another author owns them).

import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const p = (slug, title, purpose, sources = [], ext = 'md') => ({ slug, title, purpose, sources, ext });

const words = (s) => s.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
// Pages whose title is derived from the slug.
const q = (dir, slugs, purpose, sources = [], ext = 'md') =>
	slugs.map((s) => p(`${dir}/${s}`, s === 'index' ? 'Overview' : words(s), purpose, sources, ext));

export const sections = [
	{
		label: 'Overview',
		dir: 'overview',
		items: [
			{ slug: 'overview', title: 'Overview', external: true },
			{ slug: 'overview/what-is-flowcatalyst', title: 'What is FlowCatalyst', external: true },
			{ slug: 'overview/architecture', title: 'Architecture overview', external: true },
			{ slug: 'overview/components', title: 'Components at a glance', external: true },
			{ slug: 'overview/family', title: 'The FlowCatalyst family', external: true },
			{ slug: 'overview/maturity', title: 'Status and maturity', external: true },
			{ slug: 'overview/glossary', title: 'Glossary', external: true },
		],
	},
	{
		label: 'Getting started',
		dir: 'start',
		items: [
			p('start', 'Getting started', 'Tutorials for new developers: install the local platform, publish a first event, sign users in, run a function and build a first service.'),
			p('start/install-fcdev', 'Install and run fcdev', 'Install script (macOS, Linux, Windows), first start, the console at :8080, embedded Postgres, where data lives, and fcdev fresh.', ['go:README.md', 'go:cmd/fcdev']),
			p('start/first-event', 'Your first event, end to end', 'Create an application, sync an event type and a subscription from code, publish through the outbox, receive the webhook, verify the signature and see the dispatch job in the console.', ['SDK READMEs (outbox, sync, webhook sections)', 'go:docs/published/20'], 'mdx'),
			p('start/sign-in-users', 'Sign users in with FlowCatalyst', 'OIDC login for a web app with roles in the token. Go, Java, TypeScript and PHP.', ['Laravel SDK README (auth)', 'TypeScript SDK README', 'go:docs/published/30'], 'mdx'),
			p('start/first-function', 'Your first function', 'fcdev fn init, fcdev fn dev, send a request, deploy. Tabs: TypeScript, Go, Rust, Java.', ['go:docs/fcdev-fn-dev.md', 'fn-* READMEs', 'go:ingestor/examples/function-hello', 'go:docs/published/60'], 'mdx'),
			p('start/first-service', 'Your first service on the framework', 'Modules, a use case, a typed operation, a receiver and the SPA, using a shortened orders example.', ['fw:go/orders-showcase.md', 'fw:examples/orders-demo'], 'mdx'),
		],
	},
	{
		label: 'Concepts',
		dir: 'concepts',
		items: [
			p('concepts', 'Concepts', 'Explanation pages: what each thing is, why it is shaped that way and how it relates to the others.'),
			{
				label: 'Tenancy and access',
				items: [
					p('concepts/tenancy', 'Tenancy: clients, anchors and partners', 'Clients as tenants, the tiers ANCHOR, PARTNER and CLIENT, anchor domains, partner grants, client configs and entitlements.', ['go:docs/published/10', 'go:docs/published/30', 'go:docs/published/50', 'go:docs/wire-contract.md (partner users)']),
					p('concepts/applications', 'Applications and integrations', "An application's footprint, application or integration, application service accounts, entitlement per client and app-scoped credentials.", ['go:docs/published/50', 'java-handoff code-first connections']),
					p('concepts/principals', 'Principals: users, service accounts and OAuth clients', 'Kinds of principal, home client, prn_ and sac_ ids, developer self-service credentials, application-managed users and invitations.', ['go:docs/published/30', 'go:docs/java-sdk-invitation-handover.md', 'go:docs/wire-contract.md (Application admin)']),
					p('concepts/tokens', 'Tokens: identity and authority', 'The id_token as an assertion to the app, the access token as a credential, token_use, apiAccess, and the claims tier, scope and applications.', ['go:docs/token-claims-followups.md', 'go:docs/published/30', 'go:docs/wire-contract.md (Authentication)']),
					p('concepts/permissions-and-roles', 'Permissions and roles', 'Four-segment permissions, canonical role names, app-scope confinement, roles synced from code, delegation to client administrators and profile-only access.', ['go:docs/published/30', 'go:docs/wire-contract.md (SDK sync: roles)', 'go:docs/portal-apps-and-access-gate.md']),
					p('concepts/federation', 'Sign-in and federation', 'Password, passkey, organisation SSO through the OIDC bridge, email-domain mappings with explicit scope, IdP role sync and per-client login themes.', ['go:docs/published/30', 'go:docs/oidc-security-audit.md', 'java-handoff idp-mapping-scope']),
					p('concepts/second-factors', 'Second factors and password policy', 'TOTP, email PIN, passkeys, why a passkey does not exempt the password path, reset approvals, login backoff and the password policy.', ['go:docs/2fa-implementation-plan.md', 'go:docs/auth-hardening-plan.md', 'go:docs/environment-variables.md']),
					p('concepts/portal-identity', 'Portal identity', "A separate identity plane for a client's customers, and portal apps with per-app grants.", ['go:docs/published/40', 'go:docs/portal-identity-plan.md', 'go:docs/portal-apps-and-access-gate.md']),
					p('concepts/field-workers', 'Field-worker identity', 'Platform-held PINs, device-bound sessions, optional enrolment, badges, biometrics as unlock only, impersonation and the threat model in brief.', ['go:docs/field-worker-identity-design.md', 'go:docs/field-worker-sign-in-options-spec.md', 'go:docs/field-native-session-spec.md']),
				],
			},
			{
				label: 'The messaging model',
				items: [
					p('concepts/messaging-overview', 'The messaging pipeline', 'Producer, ingest, outbox, stream processor, router, dispatch job, pool and consumer; at-least-once delivery and where each guarantee comes from.', ['go:docs/published/20', 'go:docs/router-architecture.md']),
					p('concepts/events', 'Events and event types', 'Event shape, type, source, subject, correlationId and messageGroup; event types and schemas (documentation, not enforced); the application prefix rule.', ['go:docs/published/20', 'go:docs/wire-contract.md (batch ingest)']),
					p('concepts/outbox', 'The transactional outbox', 'Why producers write events in their own transaction, how the SDK outbox relays them, the positional batch API and idempotency.', ['SDK READMEs (outbox)', 'go:docs/published/20'], 'mdx'),
					p('concepts/subscriptions-and-connections', 'Subscriptions and connections', 'A subscription binds event types to a connection; application-owned connections, code-first sync by code, and the connection service account that signs deliveries.', ['java-handoff code-first connections', 'java-handoff delivery credentials', 'go:docs/published/20']),
					p('concepts/dispatch-jobs', 'Dispatch jobs', 'Lifecycle and statuses, attempts, the job code, jobs created through the API or by functions, requeue and redrive, and time-windowed reads.', ['go:docs/published/20', 'go:docs/wire-contract.md (dispatch jobs)'], 'mdx'),
					p('concepts/pools', 'Dispatch pools and back-pressure', 'Concurrency and rate limits per pool, why one slow consumer cannot starve others, deferral when a pool is full, and the invisible rate-limiter wait.', ['go:docs/router-architecture.md (3a, 5)', 'java-handoff router-hol-deferral']),
					p('concepts/ordering', 'Ordering and message groups', 'FIFO within a message group, where ordering is enforced, and BLOCK_ON_ERROR.', ['go:docs/router-architecture.md (4)', 'go:docs/published/20']),
					p('concepts/delivery', 'Delivery: envelopes, signatures and acknowledgement', 'Envelope or data-only body, headers, HMAC signature, bearer token, retries and backoff, and ack=false as deferral.', ['go:docs/published/20', 'go:docs/wire-contract.md (Webhook signatures)', 'go:docs/router-architecture.md (3)'], 'mdx'),
					p('concepts/scheduled-jobs', 'Scheduled jobs', 'Six-field cron (seconds first), exactly one firing per tick in HA, signed firings, instances, acknowledgement and retention.', ['go:docs/published/20', 'go:internal/platform/scheduledjob/cron.go', 'go:docs/wire-contract.md (scheduled jobs)']),
					p('concepts/processes', 'Processes', 'Process definitions, diagrams and instances, and what they are for.', ['go:docs/published/20']),
				],
			},
			{
				label: 'Capabilities',
				items: [
					p('concepts/functions', 'Functions', 'First-party code run by the platform: addresses, versions and aliases, endpoints, declared subscriptions and schedules, runtimes and the trust model.', ['go:docs/published/60', 'go:docs/function-stability-contract.md', 'go:docs/function-runtime-decision-2026-10-25.md']),
					p('concepts/function-stability', 'The function stability promise', 'What will not change under a function author, and the change process (items in force only).', ['go:docs/function-stability-contract.md']),
					p('concepts/ingestion', 'Ingestion', 'Bringing outside data in: sources, split, target, settings per environment, definition files and sets, versions, runtimes and leases.', ['go:docs/published/80', 'go:docs/ingestion-design.md', 'go:ingestor/README.md']),
					p('concepts/push', 'Push to clients', 'Server-sent events to browsers, apps and field devices; a push is a signal, not state; topics, rules, tickets and log drivers.', ['fw:docs/contracts/push.md', 'go:docs/push-gateway-spec.md']),
					p('concepts/app-updates', 'App updates', 'Over-the-air updates for Expo phone apps served by the platform: updates, branches, staged rollout and rollback, signed manifests, Android binaries and install links.', ['go:docs/published/65-app-updates.md', 'go:docs/app-updates-design.md', 'go:internal/platform/appupdate/']),
					p('concepts/feature-flags', 'Feature flags', 'Strictly typed BOOL and closed ENUM flags: evaluation precedence, deterministic percentage rollouts, domain pinning, and two-tier governance.', ['fw:docs/contracts/flags.md', 'go:internal/platform/featureflag/']),
					p('concepts/configuration-and-secrets', 'Platform configuration and secrets', 'Section and property values, global or per client, plain or secret, encryption at rest, the audited reveal and external references.', ['go:docs/published/70', 'go:docs/external-secret-references.md']),
					p('concepts/observability-model', 'Audit, traces and logs', 'Audit log, login attempts, gated and time-boxed traces, and failure pacing.', ['go:docs/function-trace-design.md', 'go:docs/ingestion-trace-design.md', 'go:docs/ingestor-failure-pacing.md']),
					p('concepts/identifiers', 'Identifiers', 'TSIDs: sortable, typed prefixes, platform-generated, and why.', ['go:docs/published/50', 'go:docs/wire-contract.md']),
					p('concepts/api-surfaces', 'API surfaces and compatibility', '/api, /bff, /oauth, /portal, /field and the ingest listener; the wire contract promise and what counts as breaking.', ['go:docs/conventions.md', 'go:docs/wire-contract.md']),
					p('concepts/write-path', 'The write path: use cases', 'One business operation is one use case: validate, authorize, execute into a plan, applied in one transaction with events and audit rows.', ['go:docs/usecase-pattern.md', 'fw:docs/contracts/write-path.md'], 'mdx'),
				],
			},
		],
	},
	{
		label: 'Platform',
		dir: 'platform',
		items: [
			p('platform', 'Platform components', 'Map of the running parts of the platform, linking to the components overview.'),
			p('platform/fc-server', 'fc-server and subsystems', 'The single binary, subsystem toggles, ports, start-up order and leader election.', ['go:docs/environment-variables.md', 'go:internal/server/{run,subsystems}.go', 'go:docs/architecture.md']),
			p('platform/api-and-console', 'API server and console', 'The /api server, the /ui console, the frozen SPA, CSRF, CORS, rate limiting and the outbound delivery guard.', ['go:docs/conventions.md', 'go:docs/ui/README.md', 'go:docs/environment-variables.md']),
			p('platform/outbox-processor', 'Outbox processor', 'Reads producer outboxes, the group distributor, the HTTP dispatcher, and 4xx and 429 handling.', ['go:internal/outbox/*', 'go:docs/architecture.md']),
			p('platform/stream-processor', 'Stream processor', 'Projections, fan-out, the partition manager and leader-gating.', ['go:internal/stream/*', 'go:docs/db-index-plan.md']),
			p('platform/router', 'Message router', 'A poller, not a server: manager, consumers, pools, mediator, circuit breaker, rate limits, outcomes, deferral, ordering and queue backends.', ['go:docs/router-architecture.md', 'java-handoff router-hol-deferral']),
			p('platform/dispatch-scheduler', 'Dispatch scheduler', 'How pending jobs become queued messages: lanes, per-group FIFO in HA, group-filled batches and the paused filter.', ['go:internal/platform/dispatch', 'go:internal/platform/dispatchjob']),
			p('platform/scheduled-job-scheduler', 'Scheduled-job scheduler', 'Cron evaluation, locking, firing and retention.', ['go:internal/platform/scheduler', 'go:docs/published/20']),
			p('platform/functions-runtime', 'Function runners and engines', 'Control plane, engines, JVM functions in the ingestor, deadlines and memory budget, and public routes.', ['go:docs/function-runner-plan.md', 'go:docs/function-runtime-decision-2026-10-25.md', 'go:docs/function-runtime-deadlines.md', 'go:docs/jvm-functions-in-ingestor.md']),
			p('platform/ingestor', 'Ingestor runtime', 'The Java and Camel runtime: contract, kinds, leases and fencing, shutdown, idempotency, extensions and the HTTP listener.', ['go:ingestor/README.md', 'go:docs/ingestion-design.md', 'go:docs/ingestor-failure-pacing.md']),
			p('platform/push-gateway', 'Push gateway', 'Platform-hosted SSE gateway for apps: log driver, auth and tickets, namespaces, quotas and observability.', ['go:docs/push-gateway-spec.md']),
			p('platform/fcdev', 'fcdev', 'What the dev binary bundles: embedded Postgres, every subsystem, an ingestor child, seeded credentials, profiles and isolation.', ['go:README.md', 'go:docs/fcdev-ingestor.md', 'go:docs/fcdev-profiles.md']),
			p('platform/mcp', 'MCP server', 'Read-only MCP for LLM clients: what it exposes, auth, and fcdev mcp.', ['go:internal/mcp', 'SDK READMEs (MCP sections)']),
			p('platform/data-model', 'Data model and storage', 'Table families, write tables against read projections, partitioning and retention, and why there are no foreign keys.', ['go:migrations', 'go:docs/db-index-plan.md', 'go:docs/foreign-key-removal-plan.md']),
			p('platform/security', 'Security model', 'One page that links the threat models: tokens, signing keys, webhook signatures, the OIDC bridge, field devices, function trust, secrets at rest, outbound guard and CSRF.', ['go:docs/oidc-security-audit.md', 'go:docs/field-worker-identity-design.md', 'go:docs/function-stability-contract.md']),
		],
	},
	{
		label: 'Guides',
		dir: 'guides',
		items: [
			p('guides', 'Guides', 'How-to guides grouped by task. Every code sample uses synced language tabs.'),
			{
				label: 'Building applications',
				items: [
					p('guides/apps/register-application', 'Register an application and get credentials', 'Create an application and obtain service-account credentials.', ['go:docs/published/50', 'SDK READMEs']),
					p('guides/apps/publish-events', 'Publish events with the outbox', 'Write events in your own transaction and let the SDK relay them.', ['SDK READMEs (outbox)', 'go:docs/wire-contract.md (batch ingest)'], 'mdx'),
					p('guides/apps/sync-definitions', 'Declare definitions in code', 'Declare event types, subscriptions, connections, roles, scheduled jobs, processes and docs in code.', ['SDK READMEs (sync)', 'java-handoff code-first connections', 'go:docs/published/50'], 'mdx'),
					p('guides/apps/receive-webhooks', 'Receive deliveries and verify signatures', 'Accept dispatch deliveries and verify the HMAC signature.', ['go:docs/wire-contract.md (Webhook signatures)', 'SDK webhook sections'], 'mdx'),
					p('guides/apps/scheduled-jobs', 'Run work on a schedule', 'Receive firings, acknowledge them, and fire jobs on demand.', ['go:docs/published/20', 'go:pkg/fcsdk/scheduledjobs'], 'mdx'),
					p('guides/apps/call-the-api', 'Call the platform API as a service account', 'Client credentials and token caching.', ['SDK auth sections', 'developer self-service credentials'], 'mdx'),
					p('guides/apps/oidc-login', "Use FlowCatalyst as your app's identity provider", 'OIDC login, sessions and the session guard.', ['Laravel SDK README (auth)', 'TypeScript SDK session guard'], 'mdx'),
					p('guides/apps/permissions-in-code', 'Define and check permissions in code', 'Define permissions and roles in code and check them.', ['Laravel SDK (#[AsPermission])', 'go:docs/wire-contract.md (roles)'], 'mdx'),
					p('guides/apps/users-and-invitations', 'Create users and invitations from your app', 'Application-managed users and invitations.', ['go:docs/java-sdk-invitation-handover.md', 'SDK READMEs'], 'mdx'),
					p('guides/apps/app-admin-pages', "Show your application's own events, jobs and users", 'Application-scoped reads for admin pages.', ['go:docs/wire-contract.md (Application admin)', 'Java SDK README'], 'mdx'),
					p('guides/apps/portal', 'Build a customer portal', 'A portal for a client\'s customers (TypeScript and PHP).', ['go:docs/portal-implementation-guide.md'], 'mdx'),
					p('guides/apps/platform-config', 'Read configuration and secrets from code', 'Read platform configuration and secrets in an application.', ['go:docs/published/70', 'SDK config sections'], 'mdx'),
					p('guides/apps/app-updates', 'Ship over-the-air updates to a phone app', 'Create a signing key and certificate, publish an Expo update with fcdev, stage a rollout, roll back or republish, publish Android binaries, and hand out an install link.', ['go:cmd/fcdev/updates.go', 'go:docs/published/65-app-updates.md'], 'mdx'),
					p('guides/apps/feature-flags', 'Use feature flags from code', 'Declare, sync, cache and evaluate BOOL and ENUM feature flags across Go, Java, TypeScript and PHP.', ['fw:docs/contracts/flags.md', 'go:pkg/fcsdk/flags/', 'go:clients/laravel-sdk/src/Flags/', 'go:clients/typescript-sdk/src/flags/'], 'mdx'),
					p('guides/apps/e2e-platform', 'Run an isolated platform for end-to-end tests', 'Spin up an isolated platform for tests.', ['go:docs/e2e-platform.md']),
				],
			},
			{
				label: 'Field-worker apps',
				items: [
					p('guides/field/overview', 'Choosing a field library', 'Web, WebView, React Native or native Android.', ['go:docs/field-mobile-libraries-spec.md', 'go:docs/field-native-session-spec.md']),
					p('guides/field/enrol-and-sign-in', 'Enrol a device and sign in', 'Enrol a device and sign in with a PIN or badge.', ['field-js, field-android and field-react-native READMEs', 'go:docs/field-worker-sign-in-options-spec.md'], 'mdx'),
					p('guides/field/backend', 'Verify field tokens in your backend', 'Verify field tokens and use the fixtures.', ['go:pkg/fcsdk/auth/field.go'], 'mdx'),
					p('guides/field/admin', 'Manage workers, devices, badges and impersonation', 'Administering field workers.', ['go:docs/wire-contract.md (field admin API)']),
					p('guides/field/push', 'Live job updates for field devices', 'Push updates to field devices.', ['field-js README (push)']),
				],
			},
			{
				label: 'Functions',
				items: [
					p('guides/functions/write', 'Write a function', 'Write a function in TypeScript, Go, Rust or Java.', ['fn-* READMEs', 'go:docs/function-examples-go-rust.md'], 'mdx'),
					p('guides/functions/local-loop', 'Develop locally with fcdev fn dev', 'Build, serve, watch and send requests.', ['go:docs/fcdev-fn-dev.md']),
					p('guides/functions/declare', 'Declare endpoints, auth, subscriptions and schedules', 'The describe document.', ['go:docs/published/60'], 'mdx'),
					p('guides/functions/deploy', 'Publish, promote and use aliases', 'Publish, promote and use aliases across environments.', ['go:docs/published/60', 'go:docs/fcdev-profiles.md']),
					p('guides/functions/dispatch', 'Create a dispatch job from a function', 'Use fn.dispatch.', ['go:docs/java-handoff-2026-10-15-function-dispatch.md', 'fn-rust README'], 'mdx'),
					p('guides/functions/platform-token', 'Call another service with a platform token', 'The host-minted platform token.', ['go:docs/function-platform-token.md'], 'mdx'),
					p('guides/functions/trace', 'Switch on trace logs and read them', 'Gated, time-boxed function traces.', ['go:docs/function-trace-design.md', 'go:docs/published/60']),
					p('guides/functions/secrets', 'Give a function secrets and config', 'Secrets and config for functions.', ['go:docs/published/60']),
				],
			},
			{
				label: 'Ingestion',
				items: [
					p('guides/ingestion/first-ingestion', 'Define, test and go live with an ingestion', 'A first ingestion end to end.', ['go:docs/published/80']),
					p('guides/ingestion/http', 'Accept data over HTTP', 'Auth, accept, headers and rate limits for HTTP ingestions.', ['go:docs/published/80']),
					p('guides/ingestion/definitions-and-sets', 'Definition files and sets for many clients', 'Manage ingestions for many clients with definition files and sets.', ['go:docs/published/80']),
					p('guides/ingestion/camel-routes', 'Custom Camel routes', 'Write custom Camel routes.', ['go:ingestor/docs/camel-routes.md']),
					p('guides/ingestion/kamelets', 'Use Camel Kamelets', 'Add typed source kinds using standalone Apache Camel 4.24 source Kamelets.', ['go:ingestor/docs/kamelets.md']),
					p('guides/ingestion/extensions', 'Write an extension', 'A new source kind.', ['go:ingestor/docs/extensions.md']),
					p('guides/ingestion/troubleshoot', 'Troubleshoot ingestion', 'Failures, notices and traces.', ['go:docs/published/80', 'go:docs/ingestion-trace-design.md', 'go:docs/ingestor-failure-pacing.md']),
					p('guides/ingestion/fcdev', 'Ingestion under fcdev', 'fcdev ingest and the ingestor child.', ['go:docs/fcdev-ingestor.md', 'go:docs/published/80']),
				],
			},
			{
				label: 'Push',
				items: [
					p('guides/push/publish-and-subscribe', 'Push from a use case and listen in the browser', 'Publish a push and subscribe to it (Go, Java, TypeScript).', ['field-js'], 'mdx'),
					p('guides/push/topics-and-tickets', 'Topics, rules and tickets', 'Topic rules and tickets, with a playground.', ['fw:docs/contracts/push.md', 'push conformance vectors']),
				],
			},
			{
				label: 'Administering a platform',
				items: [
					p('guides/admin/clients-and-applications', 'Onboard a client and entitle applications', 'Onboard a client and entitle applications.', ['go:docs/published/10', 'go:docs/published/50', 'go:docs/ui/README.md']),
					p('guides/admin/users-and-roles', 'Users, roles and delegation', 'Users, roles and delegation to client administrators.', ['go:docs/published/30', 'go:docs/auth-hardening-plan.md']),
					p('guides/admin/identity-providers', "Connect an organisation's SSO", 'IdP, domains and role sync.', ['federation sources', 'java-handoff idp-mapping-scope']),
					p('guides/admin/dispatch-operations', 'Find, requeue, redrive, cancel and edit dispatch jobs', 'Operate on dispatch jobs from the console.', ['go:docs/published/20']),
					p('guides/admin/pools-and-connections', 'Configure pools and connections', 'Pools and connections.', ['go:docs/published/20', 'go:docs/router-architecture.md (5)']),
					p('guides/admin/export-import', 'Copy definitions between environments', 'Definition export and import.', ['go:docs/ui/definition-export-import.md']),
					p('guides/admin/platform-config', 'Manage configuration and reveal secrets', 'Platform configuration in the console.', ['go:docs/published/70']),
					p('guides/admin/credential-publishing', 'Publish credentials to AWS Parameter Store', 'Have the platform write a service account or OAuth client credential to AWS Parameter Store when it is created or rotated.', ['go:docs/credential-publishing.md', 'go:internal/platform/credentialpublish/']),
					p('guides/admin/feature-flags', 'Manage feature flags', 'Kill switches, global targeting rules, per-client overrides, locks, simulator and hygiene in the console.', ['go:internal/ui/pages/flags.go', 'go:internal/platform/featureflag/']),
				],
			},
			{
				label: 'Local development',
				items: [
					p('guides/local/fcdev-everyday', 'fcdev day to day', 'Start, fresh, outbox, logs and upgrade.', ['go:README.md', 'go:cmd/fcdev']),
					p('guides/local/postgis', 'Add PostGIS to the embedded Postgres', 'PostGIS under fcdev.', ['go:docs/embedded-postgres-postgis.md']),
					p('guides/local/remote-profiles', 'Work against a remote platform', 'fcdev profiles.', ['go:docs/fcdev-profiles.md']),
				],
			},
		],
	},
	{
		label: 'SDKs and libraries',
		dir: 'sdks',
		items: [
			p('sdks', 'SDK overview', 'What every SDK does, a feature matrix per language, install lines and versions.', ['go:docs/releasing.md', 'SDK READMEs'], 'mdx'),
			{ label: 'Go', items: q('sdks/go', ['index', 'use-cases', 'outbox', 'sync', 'flags', 'client-and-auth', 'webhooks', 'scheduled-jobs', 'locks-and-cache', 'errors', 'changelog'], 'Go SDK (github.com/flowcatalyst/go-sdk).', ['go:pkg/fcsdk/README.md', 'go:pkg/fcsdk/ERRORS.md']) },
			{ label: 'Java', items: q('sdks/java', ['index', 'auth', 'outbox', 'declarations', 'flags', 'users', 'ingestions', 'config', 'field', 'webhooks', 'errors'], 'Java SDK.', ['clients/java-sdk/README.md']) },
			{ label: 'TypeScript', items: q('sdks/typescript', ['index', 'client', 'sync', 'flags', 'fastify', 'effect', 'portal', 'field', 'errors', 'mcp'], 'TypeScript SDK.', ['clients/typescript-sdk/README.md']) },
			{ label: 'PHP (Laravel)', items: q('sdks/php', ['index', 'config', 'auth', 'permissions', 'control-plane', 'flags', 'portal', 'field', 'outbox', 'webhooks', 'database', 'testing', 'mcp'], 'Laravel SDK.', ['clients/laravel-sdk/README.md']) },
			{ label: 'Rust', items: [p('sdks/rust', 'Rust SDK', 'Rust SDK.', ['clients/rust-sdk/README.md', 'go:docs/rust-sdk.md'])] },
			{ label: 'Python', items: [p('sdks/python', 'Python SDK', 'Python SDK (preview, unpublished).', ['clients/python-sdk/README.md'])] },
			{ label: 'Function SDKs', items: q('sdks/functions', ['typescript', 'go', 'rust', 'java'], 'Function guest SDK: API, build target and testing.', ['fn-* READMEs', 'go:ingestor function-api']) },
			{ label: 'Field libraries', items: q('sdks/field', ['field-js', 'field-react-native', 'field-android'], 'Field library: install, API and the WebView bridge.', ['field READMEs', 'go:docs/field-mobile-libraries-spec.md']) },
			{ label: 'UI packages', items: q('sdks/ui', ['ui-package', 'api-runtime'], 'Front-end packages for applications.', ['fw:ui/README.md', 'fw:docs/ui/nuxt-native.md']) },
		],
	},
	{
		label: 'Application framework',
		dir: 'framework',
		items: [
			p('framework', 'What the framework is', 'Business services next to the platform. Java is the reference, Go is an interchangeable implementation, Rust and TypeScript are parked.', ['fw:docs/framework-plumbing.md', 'fw:docs/contracts/']),
			p('framework/principles', 'Principles and design patterns', 'Use cases, direct queries vs reference tables vs projections, why no ORM or query builder, and process managers.', ['fw:docs/framework-plumbing.md', 'fw:docs/contracts/write-path.md']),
			p('framework/getting-started', 'Getting started with the framework', 'Install (BOM or Go modules) and a first app.', ['fw:framework-bom', 'fw:go/go.mod'], 'mdx'),
			p('framework/new-service', 'Start a service with fw new', 'The fw command writes a new Go service the way the framework says a service should look: one aggregate, pages, an API, the platform, tests, CI and the agent skills.', ['fw:docs/contracts/application-template.md', 'fw:go/fwcli']),
			p('framework/status', 'Framework status', 'Milestones and known gaps.', ['fw:docs/STATUS.md']),
			p('framework/coding-agents', 'Skills for coding agents', 'The skills an application copies into its repository so that a coding agent knows how to do each task.', ['fw:skills/README.md']),
			{ label: 'Core', items: q('framework/core', ['modules-and-lifecycle', 'config', 'context', 'database-and-redis', 'locks', 'object-stores', 'partitions', 'write-path', 'events-and-outbox', 'long-running-operations', 'workflows', 'process-managers', 'checked-sql', 'background-and-metrics', 'tracing-and-logging', 'secrets', 'data-protection', 'file-signing', 'client-lifecycle', 'client-settings', 'feature-flags', 'money-and-units'], 'Framework capability page (Java, Go, Rust tabs).', ['fw:docs/contracts/*.md'], 'mdx') },
			{
				label: 'Web',
				items: [
					...q('framework/web', ['http', 'http-client', 'rate-limiting', 'static-assets-and-spa', 'typed-operations-and-openapi'], 'Framework capability page (Java, Go, Rust tabs).', ['fw:docs/contracts/*.md'], 'mdx'),
					p('framework/web/mcp-tools', 'MCP tools for agents', 'Typed operations served to an agent as Model Context Protocol tools (Go; Java to follow).', ['fw:docs/contracts/mcp.md', 'fw:go/mcp'], 'mdx'),
					...q('framework/web', ['sessions-and-login', 'admin', 'field-workers', 'push'], 'Framework capability page (Java, Go, Rust tabs).', ['fw:docs/contracts/*.md'], 'mdx'),
				],
			},
			{ label: 'FlowCatalyst integration', items: q('framework/flowcatalyst', ['module', 'receivers', 'platform-config', 'platform-flags'], 'Connect to the platform, sync, and receive dispatch jobs and firings.', ['fw:docs/contracts/flowcatalyst.md'], 'mdx') },
			{ label: 'UI', items: q('framework/ui', ['overview', 'components', 'ui-package', 'forms', 'charts', 'server-rendered', 'i18n', 'ui-kit'], 'Framework UI choices and how-to.', ['fw:ui/README.md'], 'mdx') },
			{ label: 'Testing', items: q('framework/testing', ['testing', 'e2e-kit'], 'Testing a framework service.', ['fw:examples', 'fw:go/fwtest']) },
			{ label: 'Tutorials', items: q('framework/tutorials', ['orders', 'support-tickets'], 'A worked service.', ['fw:go/orders-showcase.md'], 'mdx') },
			{
				label: 'Specifications',
				items: q('framework/specs', [
					'core', 'config-and-code', 'database-and-redis', 'migrations', 'locks', 'object-stores',
					'partitions', 'write-path', 'checked-sql', 'long-running-operations', 'workflows', 'process-managers',
					'background-and-metrics', 'tracing', 'secrets', 'data-protection', 'file-signing', 'tenant-lifecycle',
					'client-settings', 'flags', 'measure',
					'http', 'http-client', 'rate-limiting', 'resilience', 'static-assets-and-spa',
					'openapi', 'mcp', 'sessions-and-login', 'token-spelling', 'admin', 'admin-ui',
					'platform-config', 'flowcatalyst', 'push', 'mail', 'document-links', 'metering',
					'i18n', 'server-rendered-ui', 'application-template', 'build', 'go-build', 'rust-build',
				], 'Normative, language-neutral framework contract.', ['fw:docs/contracts/*.md']),
			},
			p('framework/conformance', 'Conformance vectors', 'How the vectors work (Java writes, others compare) and how to add one.', ['fw:conformance/README.md']),
		],
	},
	{
		label: 'Reference',
		dir: 'reference',
		auto: true,
		items: [
			p('reference', 'Reference', 'Exact facts. Generated from the source repositories wherever possible.'),
			p('reference/http-api', 'HTTP API', 'All /api operations by tag, with schemas and errors. Generated from the OpenAPI lockfile.', ['go:api/openapi.lock.json'], 'mdx'),
			p('reference/http-api/non-openapi', 'Routes outside the OpenAPI document', 'OAuth and OIDC endpoints, the /auth surface, /portal/*, /field/* and the ingest listener.', ['go:docs/wire-contract.md']),
			p('reference/wire-conventions', 'Wire conventions', 'Timestamps, nulls, empty collections, enums, pagination, the error envelope and breaking-change rules.', ['go:docs/wire-contract.md']),
			p('reference/errors', 'Error codes', 'Error envelope codes by status.', ['go:api/openapi.lock.json', 'go:pkg/fcsdk/ERRORS.md']),
			p('reference/webhook-signatures', 'Delivery and webhook signatures', 'Headers, the signing string, the algorithm, data-only headers and test vectors.', ['go:docs/wire-contract.md (Webhook signatures)', 'go:docs/published/20'], 'mdx'),
			p('reference/tokens-and-claims', 'Token claims', 'Every claim of the id_token, access token, portal and field tokens.', ['go:docs/wire-contract.md', 'go:docs/token-claims-followups.md']),
			p('reference/permissions', 'Permissions catalogue', 'Every platform permission, grouped by context, with the roles that hold it. Generated.', ['go:internal/platform/seed/permissions.go', 'go:internal/platform/seed/roles.go'], 'mdx'),
			p('reference/roles', 'Built-in roles', 'Each built-in role with its permissions. Generated.', ['go:internal/platform/seed/roles.go']),
			p('reference/platform-events', 'Platform event types', 'Events the platform itself emits, with JSON schemas. Generated.', ['go:internal/platform/seed/event_types.go']),
			// reference/environment.md is generated by `pnpm generate`; not stubbed.
			p('reference/fcdev-cli', 'fcdev CLI', 'Every fcdev command and flag. Generated.', ['go:cmd/fcdev']),
			p('reference/mcp-tools', 'MCP tools', 'The MCP tools, arguments and results. Generated.', ['go:internal/mcp/tools.go']),
			p('reference/metrics', 'Metrics', 'Prometheus metrics: name, type, labels, meaning and subsystem. Generated.', ['go:internal (Prometheus registrations)']),
			p('reference/identifiers', 'ID prefixes', 'Prefix to entity, plus a TSID decoder.', ['go:docs/published/50', 'go:internal/ids'], 'mdx'),
			p('reference/cron', 'Cron syntax', 'Six-field cron: fields, ranges, examples and the day-of-week convention.', ['go:internal/platform/scheduledjob/cron.go']),
			p('reference/functions/describe', 'Function describe document and ABI', 'Describe fields, ABI v1 and limits.', ['go:docs/function-runner-plan.md', 'go:docs/published/60']),
			p('reference/functions/control-plane', 'Function control-plane protocol', 'Desired state, heartbeat, capabilities, emit and dispatch.', ['go:docs/wire-contract.md', 'go:docs/function-runner-plan.md']),
			p('reference/ingestion/definition', 'Ingestion definition format', 'Every field of a definition file.', ['go:docs/published/80', 'go:docs/ingestion-design.md']),
			p('reference/ingestion/runtime-contract', 'Ingestor runtime contract', 'The runtime API: leases, jobs and instance release.', ['go:docs/wire-contract.md', 'go:ingestor/README.md']),
			p('reference/field-protocol', 'Field identity protocol', '/field/*, proofs and the WebView bridge protocol.', ['go:docs/wire-contract.md', 'go:docs/field-mobile-libraries-spec.md']),
			p('reference/push-wire', 'Push wire format', 'SSE frames, topics, tickets and replay.', ['fw:docs/contracts/push.md', 'go:docs/push-gateway-spec.md']),
			p('reference/conformance-vectors', 'Conformance vectors', 'Index: area, file, what it pins, who writes and who compares. Generated.', ['fw:conformance/', 'go:api/field-fixtures/']),
			p('reference/framework-config', 'Framework configuration keys', 'Every config key per framework module. Generated, later.', ['framework code']),
			p('reference/packages', 'Packages and versions', 'Artifact, registry, install line and current version.', ['go:docs/releasing.md', 'VERSION files']),
		],
	},
	{
		label: 'Operations',
		dir: 'operations',
		items: [
			p('operations', 'Operations', 'Deploy, run, scale, monitor and upgrade the platform. Cloud-neutral, with AWS and Google Cloud notes in synced tabs.'),
			p('operations/requirements', 'Requirements', 'PostgreSQL, a queue, Redis, a JRE for the ingestor, and the wasm and JS runners.', ['go:README.md', 'go:docs/environment-variables.md']),
			p('operations/topologies', 'Deployment topologies', 'All-in-one, split by subsystem, HA, separate runner and ingestor fleets, and the push gateway.', ['go:docs/environment-variables.md', 'go:Dockerfile'], 'mdx'),
			p('operations/container-images', 'Images and binaries', 'The fc-server image, the ingestor image, fcdev releases and verifying artifacts.', ['go:Dockerfile', 'go:ingestor/README.md']),
			p('operations/configuration', 'Configuring a deployment', 'The app key, JWT signing keys and rotation, database secrets, SMTP, WebAuthn, CORS, rate limits and the outbound guard.', ['go:docs/environment-variables.md']),
			p('operations/database', 'Database operations', 'Migrations and bootstrap, large-table changes, partitions and retention, and read projections.', ['go:docs/migration-bootstrap.md', 'go:docs/large-table-schema-changes.md']),
			p('operations/scaling', 'Scaling and capacity', 'Router throughput, pools and concurrency, ingest write-path throughput, push capacity and what is leader-gated.', ['go:docs/router-scaling-results.md']),
			p('operations/monitoring', 'Monitoring and alerting', 'Health endpoints, the metrics port, key metrics and suggested alerts.', ['reference/metrics']),
			p('operations/ingestor-fleet', 'Running ingestor runtimes', 'Fleet sizing, leases and failover, rolling restarts, extensions and secrets.', ['go:ingestor/README.md']),
			p('operations/function-runners', 'Running function runners', 'Runner URLs per runtime, scaling and the JVM in the ingestor.', ['go:docs/published/60', 'go:docs/environment-variables.md']),
			p('operations/security-hardening', 'Security hardening checklist', 'TLS, keys, CORS, CSRF, login backoff, rate limits, the outbound guard and IdP secret rotation.', ['go:docs/oidc-security-audit.md'], 'mdx'),
			p('operations/upgrades', 'Upgrades and compatibility', 'Release cadence per line, wire stability, SDK compatibility and a pre-upgrade checklist.', ['go:docs/releasing.md', 'go:docs/wire-contract.md']),
			{
				label: 'Runbooks',
				items: q('operations/runbooks', ['stuck-dispatch-jobs', 'pool-draining-slowly', 'requeue-and-redrive', 'ingestion-silent', 'function-failing', 'leader-failover', 'key-rotation', 'idp-login-failures', 'database-growth'], 'Runbook: symptom, diagnosis, action.', ['go:docs/published/20', 'go:docs/router-architecture.md']),
			},
			p('operations/backup-and-dr', 'Backup and disaster recovery', 'Backup, restore and disaster recovery.', []),
		],
	},
	{
		label: 'Decisions',
		dir: 'decisions',
		auto: true,
		items: [
			p('decisions', 'Decisions', 'Architecture decision records: context, decision, consequences, alternatives, status, date and evidence.'),
			...[
				['session-tokens-owned-by-sessiontoken', 'Session tokens are owned by sessiontoken', ['go:docs/adr/0001-session-token-vs-oauth.md']],
				['hand-written-oidc-provider', 'A hand-written OIDC provider instead of a library', ['go:docs/architecture.md (Auth)']],
				['openapi-lockfile-is-the-compat-authority', 'The OpenAPI lockfile and the wire contract are the compatibility authority', ['go:docs/wire-contract.md']],
				['one-binary-subsystem-toggles', 'One binary with subsystem toggles; configuration only from the environment', ['go:docs/environment-variables.md']],
				['go-for-the-platform', 'Go for the platform', ['go:docs/router-implementation-comparison.md']],
				['sqlc-and-goose', 'sqlc and goose over an ORM or DSL', ['go:docs/sqlc.md']],
				['no-foreign-keys', 'No foreign keys: invariants live in the domain', ['go:docs/foreign-key-removal-plan.md']],
				['online-schema-changes', 'Online schema changes on large tables', ['go:docs/large-table-schema-changes.md']],
				['no-postgres-extensions', 'No PostgreSQL extensions; partitioning in process', ['go:README.md']],
				['tsids-with-typed-prefixes', 'TSIDs with typed prefixes', ['go:docs/published/50']],
				['use-case-is-one-domain-operation', 'A use case is one domain operation', ['go:docs/usecase-pattern.md']],
				['transactional-outbox', 'Transactional outbox on the producer side', ['go:docs/published/20']],
				['event-schemas-not-enforced', 'Event schemas are documentation, not enforced at ingest', ['go:docs/published/20']],
				['router-is-a-poller', 'The router is a poller; a full pool defers instead of blocking the queue', ['go:docs/router-architecture.md']],
				['ack-false-means-deferral', 'ack=false means deferral, not failure', ['go:docs/router-architecture.md']],
				['block-on-error', 'BLOCK_ON_ERROR: the router ACKs untried siblings and the platform owns the re-queue', ['go:docs/router-architecture.md']],
				['leader-gated-processors', 'Leader-gated stream processor and dispatch scheduler for per-group FIFO in HA', ['go:docs/published/20']],
				['connection-service-account-signs', "The connection's service account signs deliveries", ['java-handoff delivery credentials']],
				['application-owned-connections', 'Application-owned connections and code-first sync by code', ['java-handoff code-first connections']],
				['time-windowed-dispatch-reads', 'Dispatch-job list reads are time-windowed', ['go:docs/wire-contract.md']],
				['id-token-assertion-access-token-credential', 'id_token as an assertion, access token as a credential', ['go:docs/token-claims-followups.md']],
				['passkey-does-not-exempt-password', 'A passkey does not exempt the password path', ['go:docs/2fa-implementation-plan.md']],
				['idp-mappings-explicit-scope', 'IdP domain mappings need an explicit scope', ['java-handoff idp-mapping-scope']],
				['out-of-scope-principals-404', 'Out-of-scope principals answer 404', ['java-handoff principal-by-id-scope']],
				['canonical-role-names', 'Canonical role names with application-scope confinement', ['go:docs/wire-contract.md']],
				['separate-portal-identity-plane', 'A separate portal identity plane', ['go:docs/portal-identity-plan.md']],
				['profile-only-access-for-zero-role-users', 'Zero-role users are profile-only', ['go:docs/portal-apps-and-access-gate.md']],
				['field-workers-pins-and-device-sessions', 'Field workers: platform-held PINs and device-bound sessions', ['go:docs/field-worker-identity-design.md']],
				['field-sign-in-options', 'Field sign-in: optional enrolment, badges, impersonation', ['go:docs/field-worker-sign-in-options-spec.md']],
				['functions-are-first-party', 'Functions are first-party code; the sandbox is for fault isolation', ['go:docs/function-stability-contract.md']],
				['one-function-contract-several-engines', 'One function contract, several engines', ['go:docs/function-runtime-decision-2026-10-25.md']],
				['javascript-deadlines', 'JavaScript deadlines without a runtime-wide interrupt cost', ['go:docs/function-runtime-deadlines.md']],
				['jvm-functions-in-the-ingestor', 'JVM functions are hosted by the ingestor runtime', ['go:docs/jvm-functions-in-ingestor.md']],
				['function-platform-token', "A function's platform token is its application's service account", ['go:docs/function-platform-token.md']],
				['ingestion-is-a-platform-capability', 'Ingestion is a platform capability with a separate runtime', ['go:docs/ingestion-design.md']],
				['http-ingestions-replace-ingest-functions', 'HTTP ingestions replace ingest functions', ['go:docs/ingestion-http-and-event-target.md']],
				['failures-are-paced-and-visible', 'Failures are paced and stay visible', ['go:docs/ingestor-failure-pacing.md']],
				['tracing-is-gated-and-time-boxed', 'Tracing is gated and time-boxed', ['go:docs/function-trace-design.md']],
				['external-secret-references', 'External secret references are resolved at read time', ['go:docs/external-secret-references.md']],
				['platform-config-secrets-encrypted', 'Platform-config secrets are encrypted at rest with an audited reveal', ['go:docs/published/70']],
				['console-templ-and-datastar', 'The console moves to templ and Datastar; the SPA is frozen', ['go:docs/ui-templ-migration-plan.md']],
				['definition-export-import', 'Definition export and import: codes not ids, UI only', ['go:docs/ui/definition-export-import.md']],
				['push-over-sse', 'Push over SSE: a signal not state', ['fw:docs/contracts/push.md', 'go:docs/push-gateway-spec.md']],
				['framework-java-reference-go-interchangeable', 'Framework: Java is the reference, Go is interchangeable', ['fw:go/design.md']],
				['framework-config-vs-code', 'Framework: settings are configuration, many-instance things are code', ['fw:docs/contracts/config-and-code.md']],
				['framework-ui-nuxt-primary', 'Framework UI: Nuxt UI primary, server-rendered optional', ['fw:docs/contracts/server-rendered-ui.md']],
				['money-and-units', 'Money as an object with a string amount; UN/ECE Rec 20 units', ['fw:docs/contracts/measure.md']],
				['i18n-flat-json', 'i18n: flat JSON, named placeholders, CLDR plurals', ['fw:docs/contracts/i18n.md']],
				['conformance-java-writes-others-compare', 'Conformance vectors: Java writes, others compare', ['fw:conformance/README.md']],
				['embedded-postgres-for-local-dev', 'Embedded PostgreSQL for local development', ['go:README.md']],
				['sign-the-received-bytes', 'Sign the received bytes; never re-serialise before signing', ['go:docs/wire-contract.md']],
			].map(([slug, title, sources], i) =>
				p(`decisions/${String(i + 1).padStart(4, '0')}-${slug}`, title, 'Architecture decision record (candidate).', sources),
			),
		],
	},
];

// ---- helpers used by the sidebar and the scaffolder ----

/** Flatten a section's items (descending into groups) to leaf pages. */
export function leaves(items) {
	return items.flatMap((i) => (i.items ? leaves(i.items) : [i]));
}

// `external` pages are written by someone else. Until their file exists, list them as plain links
// so the build does not fail on a missing slug; once the file lands they become normal slug items.
function exists(slug) {
	const base = fileURLToPath(new URL(`./content/docs/${slug}`, import.meta.url));
	return ['.md', '.mdx', '/index.md', '/index.mdx'].some((ext) => existsSync(base + ext));
}

function sidebarItems(items) {
	return items.map((i) => {
		if (i.items) return { label: i.label, collapsed: true, items: sidebarItems(i.items) };
		const slug = i.slug.replace(/\/index$/, '');
		if (i.external && !exists(slug)) return { label: i.title, link: `/${slug}/` };
		return { slug, label: i.title };
	});
}

export function buildSidebar() {
	return sections.map((s) => {
		if (s.auto) {
			return { label: s.label, collapsed: true, items: [{ autogenerate: { directory: s.dir } }] };
		}
		return { label: s.label, collapsed: s.label !== 'Overview' && s.label !== 'Getting started', items: sidebarItems(s.items) };
	});
}
