---
title: "Use Camel Kamelets"
description: "Add typed ingestion source kinds using standalone Apache Camel 4.24 source Kamelets without Kubernetes: schema mapping, platform config and secret injection, deployment via directory or S3 manifest, payload identity and permissions."
sources:
  - "go:ingestor/docs/kamelets.md"
  - "go:ingestor/examples/kamelet-example"
  - "go:ingestor/README.md (Configuration, Kinds)"
---

An Apache Camel **source Kamelet** (`*-source.kamelet.yaml`) adds a new typed source kind to the
[ingestor runtime](/platform/ingestor/) without writing Java. Kamelets run standalone inside the
runtime's `CamelContext` — **no Kubernetes cluster is required**.

Use a Kamelet when a built-in kind does not cover a protocol (for example Kafka, Debezium PostgreSQL
CDC, SMB, SOAP, MLLP or ActiveMQ) and you want a reusable, form-driven kind with platform
configuration and client-scoped secrets. Prefer a built-in kind when one fits; write a Java
[extension](/guides/ingestion/extensions/) when a source needs bespoke Java state or a vendor SDK;
use a [custom Camel route](/guides/ingestion/camel-routes/) only for an anchor-authored one-off.

## How a Kamelet maps to a source kind

At start-up the runtime parses each `*-source.kamelet.yaml`
(`metadata.labels["camel.apache.org/kamelet.type"] == "source"`; sink and action Kamelets are
refused) and reports its schema to the platform as a `RuntimeKind`:

| Kamelet YAML | FlowCatalyst setting |
|---|---|
| `metadata.name` (for example `kafka-source`) | Kind type `kamelet-<name>` (`kamelet-kafka-source`, up to 50 characters) |
| `spec.definition.title` | Display name in the console |
| `spec.definition.description` | First paragraph (Camel 4.24's one-line summary), up to 500 characters |
| Property with `format: password` | `SECRET` — password input in the console, bound to a client secret, rotated automatically and redacted from traces |
| Property with `enum: [...]` | `CHOICE` |
| `type: boolean` | `BOOLEAN` |
| `type: integer` or `long` | `INTEGER` (with `minimum` / `maximum` bounds) |
| `type: binary` | `MULTILINE` |
| `type: string` | `TEXT` (with `pattern` when set) |
| Hyphenated property name (for example `personal-token`) | Mapped to camelCase (`personalToken`) in FlowCatalyst settings and back to the Kamelet property at runtime |

In a definition file, write `kind: kamelet-<name>` with inline settings or reference a per-environment
configuration entry with `config:` so URLs, topics and client secrets stay out of the definition file:

```yaml
application: partner-ingest
client: acme
code: partner-feed
name: Partner feed
source:
  kind: kamelet-http-feed-source
  config: partner-feed
split:
  kind: json
  arrayPath: $.items
target:
  kind: EVENT
  code: partner-ingest:feed:item:received
  batchSize: 100
```

## Deploying Kamelets

Kamelets use the exact same deployment paths as Java [extensions](/guides/ingestion/extensions/):

1. **Standalone `*.kamelet.yaml` file** in `INGEST_EXTENSIONS_DIR` (or listed in
   `INGEST_EXTENSIONS_MANIFEST` in S3 with its SHA-256). Use this when every Camel component the
   Kamelet needs (`timer`, `http`, `ftp`/`sftp`, `aws2-s3`, `aws2-sqs`, `jackson3`, `log`, `direct`)
   is already in `ingestor-runtime`.
2. **Kamelet bundle JAR** in `INGEST_EXTENSIONS_DIR` or `INGEST_EXTENSIONS_MANIFEST`. Package one or
   more `META-INF/kamelets/*-source.kamelet.yaml` files alongside the extra Camel components they
   require (such as `camel-kafka`, `camel-smb` or `camel-debezium-postgres`), shaded into a JAR whose
   manifest declares `Ingestor-Extension-Api: 1`. No Java classes are required (a JAR may carry
   Kamelets, Java `IngestExtension`s, or both). See `ingestor/examples/kamelet-example` in the
   repository.
3. **Class path** (`META-INF/kamelets/*.kamelet.yaml`), when building a custom runtime image.

At start-up the runtime checks that every `camel:<component>` listed in `spec.dependencies` is
present on the class path or inside a bundle JAR and **refuses to start** if anything is missing.
Remote Kamelet fetching (`github:...`) and runtime Maven downloads are switched off.

## Secrets, outbound checks and permissions

- **Secrets never enter URIs.** Every `SECRET` setting is fetched from the platform's runtime secrets
  API (or `env:` fallback) and injected via `KameletComponent`'s per-route properties keyed by
  `<ingestionId>-source`. Secrets are re-checked on `INGEST_SECRETS_CACHE_TTL` (rebuilding the route
  when rotated), redacted from traces, and wiped from memory when the route stops.
- **Outbound address checks.** Before starting a Kamelet route — and during Test connection — every
  setting value that parses as an absolute URL or `jdbc:` URL is checked against the runtime's
  outbound guard (refusing loopback outside `local`/`test`, link-local and cloud metadata addresses).
- **Permissions.** By default a Kamelet kind uses the same permissions as a Java extension (including
  `bind-secrets` whenever secrets or addresses change). Set `INGEST_KAMELETS_REQUIRED_PERMISSION` on
  the runtime (for example `platform:ingestion:ingestion:route`), or annotate a specific Kamelet with
  `flowcatalyst.io/required-permission`, to require an additional permission.
- **Test connection.** Running a connection test validates settings, checks URL settings against the
  outbound guard and resolves every bound secret without starting the Kamelet consumer, answering
  `NOT_SUPPORTED` with the verification steps.

## Idempotency identity

Annotate a custom Kamelet with `flowcatalyst.io/payload-identity` (a Camel Simple expression) so each
payload carries a deterministic identity hashed into every record's 7-day `externalId`:

```yaml
apiVersion: camel.apache.org/v1
kind: Kamelet
metadata:
  name: http-feed-source
  labels:
    camel.apache.org/kamelet.type: "source"
  annotations:
    flowcatalyst.io/payload-identity: "http-feed|${header.ETag}"
```

Built-in identity defaults are included automatically for `kafka-source` (topic, partition and
offset), `smb-source` (UNC path, modified time and length) and `debezium-postgresql-source` (table,
key and LSN) unless overridden by the annotation.

## Read next

- [Write an extension](/guides/ingestion/extensions/) when a source needs Java code or a vendor SDK.
- [Custom Camel routes](/guides/ingestion/camel-routes/) for one-off YAML routes.
- [Ingestor runtime](/platform/ingestor/) and [running ingestor runtimes](/operations/ingestor-fleet/).
