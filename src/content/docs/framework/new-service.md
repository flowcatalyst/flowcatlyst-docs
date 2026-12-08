---
title: "Start a service with fw new"
description: "The fw command writes a new Go, Java or Rust service the way the framework says a service should look: one aggregate, an API, the platform, tests, CI and the agent skills."
sources:
  - "fw:docs/contracts/application-template.md"
  - "fw:go/fwcli"
  - "fw:go/fwcli/_template/go-service"
  - "fw:go/fwcli/_template/java-service"
  - "fw:go/fwcli/_template/rust-service"
  - "fw:skills/flowcatalyst-application-layout/SKILL.md"
---

A team that starts a service by copying one of the framework's examples copies its history too: a
port of a Java demo, a fake platform, parity checks. Working out which half of each file is the
framework's advice takes days, and the result drifts. The agent skills get copied by hand, from
whichever version was at hand.

`fw new` writes a new **Go** (default), **Java** (`--lang java`), or **Rust** (`--lang rust`)
service the way the framework says a service should look. It builds, passes its own checks and runs
on the day it is written. After that the code is yours: `fw` never edits it again. The only thing it
replaces later is the framework's skills.

## When to use it, and when not

Use it to start a new service on the framework. It gives you one aggregate wired end to end, so a
second one is a copy of a pattern you can already see working.

| You want to | Use instead | Why |
|---|---|---|
| Add an aggregate to a service you already have | the skill `flowcatalyst-application-layout`, or write it by hand | `fw` writes a new service only; it never changes an existing one |
| Upgrade a generated service to a new framework version | an ordinary dependency update, then `fw skills update` | generated code belongs to the application; there is no upgrade command |
| Start with flags, live pages, long runs, object stores or MCP tools | `fw new`, then the capability's skill | the template has none of them, so every service starts small and adds what it needs |
| Register the application on the platform | an operator, or `fcdev init --framework` locally | `fw` calls no platform API |

## What you get

All three templates wire one aggregate end to end with use cases, checked SQL, typed HTTP operations with
a committed OpenAPI document, admin overview, roles, the `sync` command, integration tests against
PostgreSQL 18, `AGENTS.md`, `CLAUDE.md`, and every framework skill:

### Go service (`--lang go`, default)

One aggregate with three use cases (**Open** with a 7-day durable timer, **Close** with idempotent no
change, and **Flag** driven by the timer receiver), checked SQL (`sqlc`), typed JSON operations with
`web/openapi.json`, server-rendered pages (`templ` + Datastar), `i18n/en.json`, the admin area with
platform sections and one of the service's own, roles, `sync`, embedded-PG tests, a GitHub Actions
workflow, `fwvet` + NilAway lint, and all framework skills.

```
main.go            the commands: serve, sync, openapi, list, routes, config-schema
app/               declaration, the one build function, roles, tests through HTTP and deliveries
<aggregate>/       record, events, commands, use cases, repository, receiver, API, pages, admin
sql/, internal/dbq/, .fw/schema/   checked queries and their generated code
config/            settings; secrets.local.example.yaml lists the secret keys
web/openapi.json   the API document, compared in a test
```

The service requires the framework's Go modules (`go/v0.8.1`, `go/ui/v0.10.0`, `go/flowcatalyst/v0.6.0`,
`go/ui/fwui/v0.4.0`), with the `go.sum` the framework tested against those versions.

### Java service (`--lang java`)

A Java 25 Maven service inheriting `io.flowcatalyst.framework:framework-app-parent:0.7.0` (which wires
`framework-bom`, Error Prone, NullAway, all five `framework-errorprone` guardrails, Surefire, and
`framework-sql-maven-plugin`), with Maven wrapper (`./mvnw`) and `.mvn/jvm.config`:

- One aggregate with **Open** and **Close** use cases (idempotent no-change on closing twice),
  optimistic locking, and transactional outbox events;
- Checked SQL (`src/main/sql/` -> committed `src/main/java-generated/`, verified with embedded
  PostgreSQL 18 — zero Docker);
- Typed JSON operations (`LIST`, `GET`, `OPEN`, `CLOSE`, and an admin overview) with a committed
  `web/openapi.json` checked by `OpenApiTesting.assertCommitted`;
- Linear `Application.java` (`App.create` -> `declareAll` -> `Boot` -> `Running<Services>`);
- End-to-end integration tests (`ApplicationTest.java`) using `framework-testing` (`PostgresFixture`,
  `TestClient`, `AuthTesting`, `OutboxTesting`);
- `Makefile`, `config/`, `AGENTS.md`, `CLAUDE.md`, and every framework skill.

```
pom.xml            inherits framework-app-parent:0.7.0; depends on framework-flowcatalyst + framework-testing
.mvn/jvm.config    JDK 25 flags for Error Prone and NullAway
src/main/java/     Application.java, aggregate, events, repository, use cases, typed API
src/main/sql/      checked SQL queries (generated into src/main/java-generated/)
src/main/resources/db/migration/   Flyway-style SQL migrations
src/test/java/     ApplicationTest.java against embedded PostgreSQL 18
config/            application.yaml, application-local.yaml, secrets.local.example.yaml
web/openapi.json   the committed OpenAPI document, checked in ./mvnw verify
```

### Rust service (`--lang rust`)

A Rust 1.98 (edition 2024) Tokio + Axum + `sqlx` service pinned to framework git tag `rust-v0.1.0`
(`git = "https://github.com/flowcatalyst/framework", tag = "rust-v0.1.0"`, not crates.io) with
strict workspace lints (`deny(unsafe_code)`, Clippy
`unwrap_used`/`expect_used`/`panic`/`await_holding_lock`):

- One aggregate with **Open** and **Close** use cases (typestate `Valid`/`Authorized`, `Fresh`/`Loaded`,
  optimistic locking, and transactional outbox events);
- Checked SQL: every repository query uses `sqlx::query!` / `sqlx::query_as!` against the committed
  `.sqlx/` offline cache (`.cargo/config.toml` sets `SQLX_OFFLINE = "true"` so ordinary builds need
  no database; `fw new` recomputes every `.sqlx/query-<sha256>.json` hash and filename after token
  substitution, and `fw-sql.toml` configures `cargo fw sql prepare` / `cargo fw sql check`);
- Typed JSON operations (`#[derive(ApiSchema)]`, `OperationSpec`, `Router::operation`) with a
  committed `web/openapi.json` drift test;
- Linear `AppBuilder` -> `launch(app, args, build)` wiring (`serve`, `sync`, `openapi`, `list`,
  `routes`, `config-schema`);
- Integration tests against PostgreSQL 18 via `fw-test`;
- `Makefile`, `config/`, `AGENTS.md`, `CLAUDE.md`, and all 17 framework skills.

```
Cargo.toml         pins fw-core, fw-db, fw-usecase, fw-http, fw-auth, fw-admin, fw-flowcatalyst, fw-ui, fw-test to git tag rust-v0.1.0
.cargo/config.toml sets SQLX_OFFLINE = "true" so ordinary builds read .sqlx/ without a database
fw-sql.toml        configures migration sets for cargo fw sql prepare|check
.sqlx/             committed offline query cache for sqlx::query! / sqlx::query_as!
rust-toolchain.toml  pins Rust 1.98 with clippy and rustfmt
src/               main.rs, lib.rs, aggregate, events, repository, use cases, typed API
migrations/        embedded SQL migrations (V0001__...)
tests/             integration tests on fw-test PostgreSQL 18
config/            application.yaml, application-local.yaml, secrets.local.example.yaml
web/openapi.json   the committed OpenAPI document, checked in tests
```

## Writing a service

`fw` is the module `github.com/flowcatalyst/framework/go/fwcli`, released with tags
`go/fwcli/vX.Y.Z`. Run the version you want with `go run`; nothing needs installing:

**Go service (default):**

```sh
go run github.com/flowcatalyst/framework/go/fwcli/cmd/fw@v0.4.0 new ~/src/work-orders \
  --module example.com/acme/work-orders --app work-orders --title "Work Orders" \
  --aggregate work-order --plural work-orders
```

**Java service (`--lang java`):**

```sh
go run github.com/flowcatalyst/framework/go/fwcli/cmd/fw@v0.4.0 new ~/src/work-orders \
  --lang java --group com.acme.workorders --app work-orders --title "Work Orders" \
  --aggregate work-order --plural work-orders
```

**Rust service (`--lang rust`):**

```sh
go run github.com/flowcatalyst/framework/go/fwcli/cmd/fw@v0.4.0 new ~/src/work-orders \
  --lang rust --app work-orders --title "Work Orders" \
  --aggregate work-order --plural work-orders
```

The answers:

- `--lang` selects the language: `go` (default), `java`, or `rust`.
- `--module` is the Go module path (for `--lang go`). Its first element is a domain.
- `--group` is the Maven `groupId` and Java package prefix (for `--lang java`; optional, defaults to
  `com.example.<app>`).
- `--app` is the application code on the platform (`[a-z][a-z0-9-]*`).
- `--title` is the name people read.
- `--aggregate` and `--plural` name the aggregate in kebab case. The plural is asked, never guessed.
- `--subdomain` is the event types' second segment. It defaults to the plural.
- `--port` is the local HTTP port. It defaults to **8092** (avoiding `fcdev`'s ingestor on 8091); 8080
  and 15432 are refused because they belong to `fcdev`.

`fw new` writes only into a new or empty directory, needs no network and runs no `git` command. It
prints the next steps.

`fw version` prints the framework module versions its templates require.

## Running it locally

**Go service:**

```sh
git init && git add . && git commit -m "fw new"
make check
fcdev start
fcdev init --framework --code work-orders --name "Work Orders" --app-url http://localhost:8092
make run
go run . sync
```

`make check` runs what CI runs: formatting, lint with the framework's profile, `go vet` with `fwvet`'s
analyzers, NilAway, the tests, the checked SQL, templ's output and the `CLAUDE.md` copy. It needs
`sqlc` 1.31.1 on `PATH`, but no Docker and no platform.

**Java service:**

```sh
git init && git add . && git commit -m "fw new"
./mvnw verify
fcdev start
fcdev init --framework --code work-orders --name "Work Orders" --app-url http://localhost:8092
make run
make sync
```

`./mvnw verify` runs what CI runs: JDK 25 compile with Error Prone, NullAway, and
`framework-errorprone`, all integration tests against embedded PostgreSQL 18, OpenAPI drift check,
and checked-SQL verification — with no Docker and no platform. Make sure `~/.m2/settings.xml` has your
`github` server token with `read:packages` for GitHub Packages.

**Rust service:**

```sh
git init && git add . && git commit -m "fw new"
make check
fcdev start
fcdev init --framework --code work-orders --name "Work Orders" --app-url http://localhost:8092
make run
cargo run -- sync
```

`make check` runs `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`
(against `FW_TEST_DATABASE_URL` or Testcontainers PostgreSQL 18), OpenAPI drift check, and the
`CLAUDE.md` check — reading `.sqlx/` offline via `.cargo/config.toml`. When you change a migration
or a `sqlx::query!` / `sqlx::query_as!` query, run `make sql-prepare` (and `make sql-check`, which
CI also runs) using `fw-sql.toml`, `cargo-fw` (`--tag rust-v0.1.0`), and `sqlx-cli`.

`fcdev init --framework` does the platform side of a local run for any language:

- creates the application, its service account and a public login client for
  `http://localhost:8092/auth/callback`;
- creates a database of the application's own in fcdev's PostgreSQL;
- writes every value the service needs to the git-ignored `config/secrets.local.yaml`.

`config/application-local.yaml` switches the platform on for `make run`. Give yourself a role of the
application on the console after the first sync.

## On a platform environment

`fw new` registers nothing. Before the first deploy an operator creates the application, its service
account and its login client, and the deployment sets the values as environment variables. Every
deploy runs `<app> sync`. The list and the setting each value fills are in
[what the platform needs before the first sync](/framework/flowcatalyst/module/#what-the-platform-needs-before-the-first-sync).

## Keeping the skills current

The skills in `.agents/skills/` and `.claude/skills/` describe the framework version in `go.mod`,
`pom.xml`, or `Cargo.toml`. After moving to a new version, run the matching `fw`'s `fw skills update`
(`go run github.com/flowcatalyst/framework/go/fwcli/cmd/fw@v0.4.0 skills update`). It:

- replaces every `flowcatalyst-*` folder;
- removes the ones that version no longer has;
- leaves your own skills alone.

It refuses when `go.mod` requires a different framework version than that `fw`'s, so a skill never
names an API you do not have. `fw skills install` does the same for a repository that has no
framework skills yet.

## Common mistakes

- **Editing a `flowcatalyst-*` skill.** The next update overwrites it. Put your rules in the
  "This application's rules" section of `AGENTS.md` (and copy it to `CLAUDE.md`, which CI compares),
  or in a skill with another prefix.
- **Editing generated files.** `*_templ.go`, `internal/dbq/`, `.fw/schema/` (Go),
  `src/main/java-generated/` (Java), `.sqlx/` (Rust, regenerated by `make sql-prepare`), and
  `web/openapi.json` are regenerated by `make generate` / `make openapi`; CI fails when they are
  stale.
- **Port 8091 and fcdev's ingestor.** fcdev's ingestor runtime listens on 8091 by default, which is
  why `fw new` defaults to 8092. If you pass `--port 8091`, start fcdev with `--ingestor-port`.
- **An old fcdev.** `fcdev init --framework` is newer than fcdev 0.37.0.

## Not built

- The phone app type (`--phone-app`).
- A browser test in the generated service.
- A server-rendered sign-out helper (the Go template posts to `/auth/logout` from a form).

The specification is the
[application template contract](https://github.com/flowcatalyst/framework/blob/main/docs/contracts/application-template.md).
