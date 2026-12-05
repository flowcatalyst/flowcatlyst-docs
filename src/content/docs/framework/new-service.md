---
title: "Start a service with fw new"
description: "The fw command writes a new Go service the way the framework says a service should look: one aggregate, pages, an API, the platform, tests, CI and the agent skills."
sources:
  - "fw:docs/contracts/application-template.md"
  - "fw:go/fwcli"
  - "fw:go/fwcli/_template/go-service"
  - "fw:skills/flowcatalyst-application-layout/SKILL.md"
---

A team that starts a service by copying one of the framework's examples copies its history too: a
port of a Java demo, a fake platform, parity checks. Working out which half of each file is the
framework's advice takes days, and the result drifts. The agent skills get copied by hand, from
whichever version was at hand.

`fw new` writes a new Go service the way the framework says a service should look. It builds, passes
its own checks and runs on the day it is written. After that the code is yours: `fw` never edits it
again. The only thing it replaces later is the framework's skills.

:::note[Go only]
`fw new` writes Go services. A Java template and a phone app for field workers are planned and not
built.
:::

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

One aggregate with three use cases:

- **Open** creates a record and sets a durable timer: a dispatch job to the service's own named
  endpoint `<plural>-review`, scheduled seven days ahead with an idempotency key. It commits with the
  record.
- **Close** loads the record and closes it. Closing a closed record is "no change", not an error.
- **Flag** is what the timer runs. It loads the record and decides from the state it finds, because a
  timer cannot be taken back.

Around them:

- checked SQL (sqlc);
- the receiver on the named endpoint;
- two typed JSON operations (list and open) with the committed OpenAPI document;
- server-rendered pages: list, open form, detail, close;
- an `i18n/en.json` catalog;
- the admin area with the platform's sections and one of the service's own;
- roles;
- the `sync` command;
- tests against an embedded PostgreSQL;
- a GitHub Actions workflow;
- `AGENTS.md` and `CLAUDE.md`;
- every framework skill.

```
main.go            the commands: serve, sync, openapi
app/               declaration, the one build function, roles, tests through HTTP and deliveries
<aggregate>/       record, events, commands, use cases, repository, receiver, API, pages, admin
sql/, internal/dbq/, .fw/schema/   checked queries and their generated code
config/            settings; secrets.local.example.yaml lists the secret keys
web/openapi.json   the API document, compared in a test
```

The service requires the framework's four Go modules by version, with the `go.sum` the framework
tested against those versions.

## Writing a service

`fw` is the module `github.com/flowcatalyst/framework/go/fwcli`, released with tags
`go/fwcli/vX.Y.Z`. Run the version you want with `go run`; nothing needs installing:

```sh
go run github.com/flowcatalyst/framework/go/fwcli/cmd/fw@v0.1.0 new ~/src/work-orders \
  --module example.com/acme/work-orders --app work-orders --title "Work Orders" \
  --aggregate work-order --plural work-orders
```

The answers:

- `--module` is the Go module path. Its first element is a domain.
- `--app` is the application code on the platform (`[a-z][a-z0-9-]*`).
- `--title` is the name people read.
- `--aggregate` and `--plural` name the aggregate in kebab case. The plural is asked, never guessed.
- `--subdomain` is the event types' second segment. It defaults to the plural.
- `--port` is the local HTTP port. It defaults to 8091; 8080 and 15432 are refused because they
  belong to `fcdev`.

`fw new` writes only into a new or empty directory, needs no network and runs no `git` command. It
prints the next steps.

`fw version` prints the framework module versions its template requires.

## Running it locally

```sh
git init && git add . && git commit -m "fw new"
make check
fcdev start
fcdev init --framework --code work-orders --name "Work Orders" --app-url http://localhost:8091
make run
go run . sync
```

`make check` runs what CI runs: formatting, lint with the framework's profile, `go vet` with the
framework's analyzers, NilAway, the tests, the checked SQL, templ's output and the `CLAUDE.md` copy.
It needs `sqlc` 1.31.1 on `PATH`, but no Docker and no platform.

`fcdev init --framework` does the platform side of a local run:

- creates the application, its service account and a public login client for
  `http://localhost:8091/auth/callback`;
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

The skills in `.agents/skills/` and `.claude/skills/` describe the framework version in `go.mod`.
After moving to a new version, run the matching `fw`'s `fw skills update`
(`go run github.com/flowcatalyst/framework/go/fwcli/cmd/fw@vX.Y.Z skills update`). It:

- replaces every `flowcatalyst-*` folder;
- removes the ones that version no longer has;
- leaves your own skills alone.

It refuses when `go.mod` requires a different framework version than that `fw`'s, so a skill never
names an API you do not have. `fw skills install` does the same for a repository that has no
framework skills yet.

## Common mistakes

- **Editing a `flowcatalyst-*` skill.** The next update overwrites it. Put your rules in the
  "This application's rules" section of `AGENTS.md` (and copy it to `CLAUDE.md`, which `make check`
  compares), or in a skill with another prefix.
- **Editing generated files.** `*_templ.go`, `internal/dbq/`, `.fw/schema/` and `web/openapi.json`
  are regenerated by `make generate`; `make check` fails when they are stale.
- **Port 8091 and fcdev's ingestor.** fcdev's ingestor runtime also listens on 8091 by default when
  it runs. Start fcdev with `--ingestor-port`, or generate the service with `--port`.
- **An old fcdev.** `fcdev init --framework` is newer than fcdev 0.37.0.

## Not built

- A Java template.
- The phone app type.
- A browser test in the generated service.
- A server-rendered sign-out helper (the template posts to `/auth/logout` from a form).
- A tagged release of `fw`.

The specification is the
[application template contract](https://github.com/flowcatalyst/framework/blob/main/docs/contracts/application-template.md).
