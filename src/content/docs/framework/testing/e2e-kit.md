---
title: "Browser end-to-end kit"
description: "Testing a single-page application in a real browser against its real backend: Playwright, a test sign-in provider, the strict content security policy monitor, control endpoints and axe."
sources:
  - "fw:framework-testing/src/main/java/io/flowcatalyst/framework/auth/E2eLauncher.java"
  - "fw:ui/packages/ui/src/e2e"
  - "fw:go/examples/orders-demo/e2e"
  - "fw:ui/apps/orders/playwright.config.ts"
  - "fw:ui/apps/tickets/playwright.config.ts"
  - "fw:ui/apps/gallery/playwright.config.ts"
---

Some failures only happen when a real browser talks to the real backend. The sign-in round trip
leaves the application for the sign-in provider and comes back through several redirects. A strict Content Security Policy (the header that tells
the browser which scripts, styles and connections a page may use) blocks an inline script or a request
to another origin, and the page breaks silently: no test of the backend or of a component alone shows
it. An accessibility problem shows only in the rendered page. A browser test of a few real user
journeys catches these.

An application with a `web/` single-page application therefore tests it in a real browser against its
real backend: Playwright drives Chromium, the backend is the application itself on a real PostgreSQL
and a test sign-in provider, and the strict Content Security Policy is on. Writing that harness is the
same work in every application, so the framework provides the part that does not depend on the
application: the **kit**. It has two halves:

| Half | Where | What it gives |
|---|---|---|
| Java | `E2eLauncher` in `framework-testing` (plain test-scoped JAR) | the test OIDC provider with your client registered, the standard control endpoints, the `READY` handshake, orderly shutdown |
| TypeScript | `@flowcatalyst/ui/e2e` (`ui/packages/ui/src/e2e`) | `defineE2eConfig`, the CSP monitor (`test`), the control client, `openPage`, `fetchJson`, `axeViolations` |

:::caution[SPA-focused kit]
The TypeScript half (`@flowcatalyst/ui/e2e`) lives in the framework repository and is consumed from a
checkout via `link:` dependencies; the Java half (`E2eLauncher`) is published in `framework-testing`. The
walkthrough below focuses on Java + Nuxt UI SPAs; see [On the Go framework](#on-the-go-framework) for Go
backends.
:::

The orders demo (`ui/apps/orders`, with `OrdersE2e` on the Java side) and the tickets service
(`ui/apps/tickets`, with `TicketsE2e`) are the two example suites; the component gallery uses the CSP monitor and the axe helper without a
backend. Nothing here touches a developer's database or port 8080: the ports are the ones you choose,
the database is an embedded PostgreSQL 18 (zero Docker in both Java and Go) and the platform is a fake.

## When to write a browser test, and when not to

Write a browser test for what only a browser shows: that a journey a person takes (sign in, open the
list, change a record, sign out) works end to end, that no page breaks the Content Security Policy, and
that pages pass axe. Keep the suite to a few such journeys. Business rules, permissions per operation,
conflicts and client isolation belong in the much faster use-case and HTTP tests on
[Testing](/framework/testing/testing/); a browser test that repeats them is slow and fails for reasons
that have nothing to do with the rule.

The pieces fit together like this: Playwright starts the backend through the launcher and waits for it,
then each test resets the data and chooses who signs in through the **control endpoints** (a small HTTP
server on a second port that only tests use), drives the page, and asserts that the CSP monitor saw
nothing.

```mermaid
flowchart LR
  PW[Playwright test] -->|reset, sign-in-as| CTL[Control port]
  PW -->|drives Chromium| APP[Application port]
  CTL --> L[Launcher]
  L --> APP
  L --> OIDC[Test sign-in provider]
  L --> PG[(PostgreSQL)]
  APP -->|sign-in redirect| OIDC
```

The diagram shows the two ports: the test drives the browser against the application's port, and uses
the control port to reset data and choose who signs in; the launcher owns the application, the test
sign-in provider and the database.

## Adding it to an application: five steps

The steps are a package script to run the suite, a Playwright configuration, a launcher that starts
your backend for the tests, a fixtures file with your roles and helpers, and the specs themselves.

**1. The package script** (in the application's `package.json`; the kit needs `@playwright/test` and
`@axe-core/playwright` as dev dependencies, the peer dependencies of `@flowcatalyst/ui`):

```json
"e2e": "vite build && node node_modules/@flowcatalyst/ui/src/e2e/cli.ts playwright test"
```

`vite build` writes the SPA into the module's `web/dist`; Maven copies it into the classes, so the
backend serves the build you just made.

**Run Playwright through the kit, not through your own `playwright` binary.** The kit imports
`@playwright/test`; consumed with `link:` it resolves that import from the framework checkout, while the
application's `node_modules/.bin/playwright` is the application's own copy. Two copies in one process
fail with `did not expect test.beforeEach() to be called here`. The kit therefore ships a runner that
starts the Playwright CLI from the copy it resolves itself and passes every argument through. Any
Playwright subcommand works the same way (`... cli.ts playwright test --headed -g "list"`,
`... cli.ts playwright show-trace trace.zip`); the exit code is the CLI's. In code: `playwrightCliPath()`
and `runPlaywright(args)` from `@flowcatalyst/ui/e2e`.

**2. The configuration** (`playwright.config.ts`). The two ports are yours and must be free of 8080,
15432 and the other applications'. Already taken: 4391 (the gallery), 4392 and 4393 (orders), 4394 and
4395 (tickets), 4396 and 4397 (another application on the kit), and Vite's dev servers on 5173 to 5176. The Go orders suite
(`make e2e-orders`) uses the same 4392 and 4393 as the Java one, so the two cannot run at the same time;
run one, then the other:

```ts
import { defineE2eConfig } from "@flowcatalyst/ui/e2e";

export default defineE2eConfig({
  port: 4392,
  control: 4393,
  backend: { module: "examples/orders-demo", mainClass: "io.flowcatalyst.framework.examples.ordersdemo.OrdersE2e" },
});
```

It sets one worker (the tests share one database), a 30 s test timeout (`timeout` changes it),
Chromium, a trace kept on failure, and the web server: the kit's command builds the module and what it
needs with `./mvnw test-compile` (set `MAVEN_ARGS=-o` to build offline), writes the test classpath, runs
the launcher and waits for `GET /control/ready` on the control port for up to five minutes. It also puts
the control port in `FC_E2E_CONTROL_PORT` for the fixtures.

**3. The launcher** (a class with `main` in the application's test sources, with `framework-testing` on the test
classpath). `OrdersE2e` is the model:

```java
E2eLauncher e2e = E2eLauncher.start(args, "orders-web");
PostgresFixture pg = e2e.own(PostgresFixture.start());
FakePlatform platform = e2e.own(DemoPlatform.start());
e2e.signInAs(E2eLauncher.person("orders-demo:clerk", "Ada Lovelace"));

Map<String, String> env = e2e.environment();
env.put("DATABASE_INSTANCES_MAIN_URL", pg.jdbcUrl());
// ... the application's own entries
e2e.own(OrdersWeb.start(AppOptions.builder().configDirectory(Path.of("config")).environment(env).build()));

e2e.endSessions(() -> pg.execute("DELETE FROM fw_session"))
    .control("/control/reset", q -> {
      pg.execute("TRUNCATE order_lines, orders, outbox_messages CASCADE");
      return "ok";
    })
    .serve();
```

- `start(args, clientId)` reads `<app-port> <control-port> [<public-origin>]`, starts the provider,
  registers the client with the redirect `<origin>/auth/callback`. The provider's own end-session
  endpoint (on its origin, as the contract requires) answers `302` to the `post_logout_redirect_uri`
  when it is on the registered client's origin, so sign-out lands on the SPA's `/signed-out`. A third
  argument is the origin the browser sees when something else fronts the backend (the Vite dev server).
  `start(args, clientId, clock)` makes the provider follow a clock your suite moves (the tickets suite
  does, and passes the same clock to its `App`).
- `environment()` returns a fresh map with `APP_ENV=test`, `HTTP_HOST`, `HTTP_PORT`, `AUTH_ISSUER`,
  `AUTH_CLIENT_ID`, `AUTH_CLIENT_SECRET` (blank) and `AUTH_PUBLIC_BASE_URL`; add the database, platform
  and other entries. The blank secret keeps the run independent of the developer's machine: the kit's
  login client is public, but `APP_ENV=test` still reads `config/secrets.local.yaml`, and a real
  `auth.client-secret` there would make it a confidential client and fail every sign-in
  (`LOGIN_FAILED`). An environment variable beats every file, and a blank `auth.client-secret` means a
  public client ([Sessions and login](/framework/web/sessions-and-login/)), so the file's secret never
  reaches the run. An application that builds its environment without `environment()` sets
  `AUTH_CLIENT_SECRET` to the empty string itself, as the Go launchers do.
- `own(resource)` hands over what must be closed on shutdown (the database fixture, fakes, the `App`);
  they are closed last first, then the provider.
- `control(path, handler)` registers your endpoint under `/control/`. The handler gets the decoded query
  and returns the body of the `200`; an exception becomes a `500` whose body is its message, which the
  TypeScript client puts in its error. Any method is accepted.
- `serve()` starts the control server, prints `READY` and waits; the JVM's shutdown hook closes
  everything.

**4. The fixtures** (`e2e/fixtures.ts`): re-export what the specs use and add the application's roles
and helpers.

```ts
import { control, expect, fetchJson, openPage, signInAs as signIn, test } from "@flowcatalyst/ui/e2e";

export { control, expect, fetchJson, openPage, test };
export const CLERK = "orders-demo:clerk";

export async function signInAs(...roles: string[]): Promise<void> {
  await signIn({ roles });
}

export async function freshData(): Promise<void> {
  await control("/control/reset");
  await signInAs(CLERK);
}
```

**5. A spec.** Every test gets the CSP monitor automatically (the `csp` fixture); `await
csp.expectClean()` asserts no violation, no console message about the policy, no request to another
origin and no uncaught page error. Strict axe is one call:

```ts
import { axeViolations } from "@flowcatalyst/ui/e2e";
import { expect, freshData, openPage, test } from "./fixtures.ts";

test("the list is accessible", async ({ page, csp }) => {
  await freshData();
  await openPage(page, "/orders", "Orders");
  expect(await axeViolations(page)).toEqual([]);
  await csp.expectClean();
});
```

## The standard control endpoints

Served by `E2eLauncher` for every application (the TypeScript names are in `@flowcatalyst/ui/e2e`):

| Endpoint | Effect | TypeScript |
|---|---|---|
| `/control/ready` | `200 ready`; the web server's probe | (used by `defineE2eConfig`) |
| `/control/sign-in-as?roles=a,b&name=&client=&sub=` | the next sign-in is that person; with neither `client` nor `sub`, a person of no client (`E2eLauncher.person(roles, name)`), otherwise one client's user (`person(roles, name, client, sub)`) | `signInAs({ roles, name, client, sub })`, `switchTo(page, who)` |
| `/control/provider-down?value=true` | the provider answers 503 | `providerDown(true)` |
| `/control/authorize-error?value=access_denied` | the provider refuses the next sign-ins (empty value: normal) | `authorizeError(code)` |
| `/control/end-sessions` | registered by `endSessions(action)`: delete every session, as an expiry would | `endSessions()` |

Everything else (truncate and seed, moving a clock, playing the platform's part) is the application's
own, registered with `control(...)` and called with `control(path)` (`control(path, "GET")` for a read).

## The CSP monitor

`test` is Playwright's `test` with an automatic `csp` fixture, installed before any page script runs. A
request to another origin is a failure, except the top-level navigation to the loopback sign-in
provider, which the round trip needs. `createTest()` builds the strict variant for an application with
no backend (the gallery: no request may leave its origin at all). The pure part, `isForeignRequest`, is
unit-tested.

## On the Go framework

The TypeScript half is the same; the backend half is a subcommand of the application. The Go orders
demo runs `orders-demo e2e <app-port> <control-port> [--dist <dir>] [<public-origin>]` (embedded
PostgreSQL, the Go test identity provider `authtest.Provider`, the standard control endpoints and the
orders' own), and its Playwright configuration
(`go/examples/orders-demo/e2e/playwright.config.ts`) is `defineE2eConfig` with the web server replaced by
that command, which sets `AUTH_CLIENT_SECRET` to the empty string in its environment for the reason
given above. `make -C go e2e-orders` builds the SPA and the launcher and runs the shared orders suite
against it. See also [Testing](/framework/testing/testing/).

## What is tested, and what is not

The kit's own tests are unit tests: `E2eLauncherTest` (the endpoints over a real socket, the claims,
closing order) and `ui/packages/ui/test/e2e-kit.test.ts` (the configuration, the control client, the
monitor's classifier, the Maven and Java commands). The integration proof is the orders and tickets
suites, which run on the kit.

Not covered: browsers other than Chromium, a real platform, more than one worker, and npm publishing of
`@flowcatalyst/ui/e2e` (the Java side is published in `framework-testing`, while the TypeScript half is
consumed from a framework checkout via `link:`).

## Common mistakes

- **Running your own `playwright` binary.** With the kit linked from a checkout, two copies of
  `@playwright/test` end up in one process and Playwright fails with `did not expect test.beforeEach()
  to be called here`. Run it through the kit's `cli.ts`, as in step 1.
- **Every sign-in fails with `LOGIN_FAILED`.** A real `auth.client-secret` in
  `config/secrets.local.yaml` made the test client confidential. Build the environment with
  `environment()`, or set `AUTH_CLIENT_SECRET` to the empty string yourself.
- **Running the Java and Go orders suites at the same time.** They use the same two ports (4392 and
  4393). Run one, then the other. For your own application, pick a port pair no other suite uses, and
  never 8080 or 15432.
- **Tests that depend on each other's data.** The suite has one worker and one database; start each
  test from a known state with your reset control endpoint (`freshData()` in the orders fixtures).
- **Repeating business-rule tests in the browser.** They belong in use-case tests; see [When to write a
  browser test](#when-to-write-a-browser-test-and-when-not-to).
