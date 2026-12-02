---
title: "Operations"
description: "Deploy, run, scale, monitor and upgrade the platform. Cloud-neutral, with AWS and Google Cloud notes in synced tabs."
sources:
  - "go:README.md (Binaries, Operator notes)"
  - "go:cmd/fc-server/main.go"
  - "go:internal/server/run.go"
  - "go:docs/environment-variables.md"
---

This section is for the team that runs FlowCatalyst: the people who deploy it, keep it healthy,
size it, upgrade it and get paged when something stops moving. It assumes you know what the
platform does (see [Concepts](/concepts/) and [Platform internals](/platform/)) and concentrates on
what you have to provide, what you have to set, what to watch, and what to do when something goes
wrong.

## The shape of a deployment

| Piece | What it is | Needed |
|---|---|---|
| `fc-server` | One Go binary. Every subsystem (platform API and console, dispatch scheduler, stream processor, outbox processor, scheduled-job scheduler, router, push gateway, function runner, MCP) is switched on or off with an `FC_*_ENABLED` variable | Always |
| PostgreSQL | The single system of record: definitions, principals, events, dispatch jobs, audit, ingestion state. No extensions | Always |
| A dispatch queue | SQS FIFO queues, or the built-in Postgres broker in the same database | Always (the Postgres broker needs nothing extra) |
| Redis | Leader election for high availability; optionally the distributed rate-limit store and a push log driver | For HA |
| Ingestor runtime | A separate Java service that reads sources (SFTP, S3, SQS, RabbitMQ, databases, APIs, HTTP pushes) and hosts JVM functions | For ingestion or JVM functions |
| Object storage | Function artifacts (S3, or a shared file system) | For functions |

The same image runs every role. A small installation runs one process with everything on; a larger
one runs several copies of the image with different subsystems switched on. See
[deployment topologies](/operations/topologies/).

## Where to start

1. [Requirements](/operations/requirements/): what the platform needs from your infrastructure.
2. [Deployment topologies](/operations/topologies/): all-in-one, split and highly available, with
   AWS, Google Cloud and generic notes.
3. [Images and binaries](/operations/container-images/): building and verifying what you deploy.
4. [Configuring a deployment](/operations/configuration/): the keys, secrets and settings every
   production deployment sets.
5. [Security hardening checklist](/operations/security-hardening/): go through it before go-live.
6. [Monitoring and alerting](/operations/monitoring/): health endpoints, metrics and suggested alerts.

## Running it

- [Database operations](/operations/database/): migrations, partitions, retention and large-table
  changes.
- [Scaling and capacity](/operations/scaling/): what scales out, what is single-active, and the
  measured numbers with their caveats.
- [Running ingestor runtimes](/operations/ingestor-fleet/) and
  [running function runners](/operations/function-runners/).
- [Upgrades and compatibility](/operations/upgrades/) and
  [backup and disaster recovery](/operations/backup-and-dr/).

## When something is wrong

The runbooks are written symptom first: what you see, how to find the cause, what to do.

| Symptom | Runbook |
|---|---|
| Dispatch jobs sit in `PENDING`, `QUEUED` or `PROCESSING` and do not move | [Stuck dispatch jobs](/operations/runbooks/stuck-dispatch-jobs/) |
| A pool delivers in bursts, or a group is "draining" but nothing is happening | [Pool draining slowly](/operations/runbooks/pool-draining-slowly/) |
| Jobs failed and must go again, or completed jobs must be sent again | [Requeue and redrive](/operations/runbooks/requeue-and-redrive/) |
| An ingestion runs but no jobs appear | [Ingestion silent](/operations/runbooks/ingestion-silent/) |
| A function answers errors, times out or will not load | [Function failing](/operations/runbooks/function-failing/) |
| Background processing stopped after a restart or a Redis problem | [Leader failover](/operations/runbooks/leader-failover/) |
| Rotating the signing key, the app key, database or IdP secrets | [Key rotation](/operations/runbooks/key-rotation/) |
| Single sign-on through a customer's identity provider fails | [IdP login failures](/operations/runbooks/idp-login-failures/) |
| The database keeps growing | [Database growth](/operations/runbooks/database-growth/) |

## Conventions in this section

- **Cloud-neutral first.** Where a step differs by platform, the page shows synced tabs for
  **AWS**, **Google Cloud** and **Generic** (any Kubernetes or VM installation). Some features are
  AWS-only today: SQS dispatch queues, AWS secret references, S3 artifact and extension stores, the
  database secret refresher and load-balancer self-registration. The pages say so where it matters.
- **Every variable** mentioned here is listed with its default and aliases in the
  [environment reference](/reference/environment/); every metric in the
  [metrics reference](/reference/metrics/).
- **No config files.** `fc-server` is configured entirely through environment variables. The
  ingestor runtime reads a YAML file whose every key can also be set from the environment.
