---
title: "Skills for coding agents"
description: "Seventeen short instruction files that tell a coding agent how to do each common task in an application built on the framework, what they cover, and how to add them to an application's repository."
sources:
  - "fw:skills/README.md"
  - "fw:skills"
  - "fw:go/internal/skillscheck/skills_test.go"
---

A coding agent that works in your application's repository reads your code. It can see that a use
case exists and copy its shape. What it cannot see is the judgement the framework expects: that a
deadline is a durable timer and not a timer in the process, that a file for a browser goes by a
signed URL and that the URL must never be logged, that a repeated delivery is "no change" and not an
error. Those rules are written on this site, where an agent only finds them if it goes looking, and
at the moment it writes the code it usually does not.

A **skill** closes that gap. It is a short file, kept in the application's repository, that an agent
loads by itself when the task in front of it matches. This page says what the framework's skills
cover and how to add them to an application.

## What a skill is

A skill is a folder holding one file, `SKILL.md`. The file starts with a name and a description
that says when to use it ("Use when adding or changing anything that writes business data"). The
rest is the instruction: what to do first, the choices as a table, the rules with the reason for
each, and what "done" means.

An agent reads only the descriptions when it starts. It loads a skill's body when the task matches
the description, so thirteen skills cost almost nothing until one is needed. This is different from a
rules file such as `AGENTS.md`, which is read in full on every task and therefore has to stay short.

## The skills

Each skill is about one task a developer does, not about one package. Where a capability exists in
Go only, the skill says so.

| Skill | The agent loads it when the task is |
|---|---|
| `flowcatalyst-use-case` | anything that writes business data: a command, a change to an aggregate, an event, a rule |
| `flowcatalyst-http-operation` | adding or changing a JSON endpoint: the typed operation, its permission, validation, errors, the OpenAPI document |
| `flowcatalyst-events-and-dispatch` | telling another system that something happened, reacting to an event, work after the commit, something later |
| `flowcatalyst-long-run` | work a caller waits minutes for: an export, an import, a bulk change |
| `flowcatalyst-object-store` | storing, serving, uploading or downloading a file |
| `flowcatalyst-protected-field` | storing personal data that should be encrypted with a key per client |
| `flowcatalyst-mcp-tool` | letting an AI agent call one of the application's operations as a tool |
| `flowcatalyst-metering` | recording usage a client is billed or limited by, and checking a quota before expensive work (Go) |
| `flowcatalyst-mail` | sending mail from a use case and handling its outcomes (Go; nothing is sent until the platform's half exists) |
| `flowcatalyst-client-lifecycle` | what happens when a client arrives, is suspended or leaves: the registry, the gate, hooks, export and purge (Go) |
| `flowcatalyst-schema` | changing the database: a migration, a query, a table that only grows |
| `flowcatalyst-flags-and-settings` | adding a value that changes behaviour, and deciding whether it is configuration, a secret, a client setting or a feature flag |
| `flowcatalyst-testing` | writing or fixing tests: which test kit, and what a test must assert |
| `flowcatalyst-ui-theme` | the kit's look: the design tokens, the application's theme, a client's override |
| `flowcatalyst-document-link` | a link in a mail that gives a document without a sign-in |
| `flowcatalyst-application-layout` | where a change goes in a service made by [`fw new`](/framework/new-service/); a second aggregate |
| `flowcatalyst-admin-pages` | the admin area of a server-rendered application: mounting the framework's admin pages, adding the application's own section |

A skill does not repeat the page for its capability. It gives the decision and the rules, and links
to the page for the detail.

## Adding them to an application

A service written by [`fw new`](/framework/new-service/) has every skill already, in both places
agents look:

- `.agents/skills/`, which several agent tools read;
- `.claude/skills/`, which Claude Code reads.

In another repository, run `fw skills install` once and commit the folders.

A skill describes the framework at the version it was released with, so skills from a newer version
can name an API your version does not have. After moving to a new framework version, run that
version's `fw skills update`. It replaces the `flowcatalyst-*` folders, removes the ones the version
no longer has, and refuses when your `go.mod` requires another framework version than its own.

## Your own rules

Do not edit the copied skills: the next copy overwrites them. Rules that belong to your application
(its naming, its domain, how it is deployed) go in your own `AGENTS.md` or in a skill of your own
with another name. The prefix `flowcatalyst-` is the framework's.

## How the skills are kept correct

A document that tells an agent to call a function that does not exist does more harm than no
document. A test in the framework's repository therefore reads every skill and fails when one:

- names a function, a type or a method of a framework package that the Go code does not have, or a
  member of a Java class that the class does not have;
- refers to another skill that does not exist;
- links to a page of this site that does not exist;
- has a description an agent's tooling could not read, or is longer than about 150 lines.

The test cannot know that a rule is still the right advice. A change to a rule on this site is also
a change to the skill that states it.

## Not built

- An install and update command (planned with the application template).
- Skills for the Rust implementation.
- Skills for the platform's SDKs.
