# FlowCatalyst documentation

The documentation site for the FlowCatalyst platform, its SDKs and its application frameworks.
Built with [Astro Starlight](https://starlight.astro.build/) (Astro 7), Pagefind search, Mermaid
diagrams and a few Vue components. It is published at <https://docs.flowcatalyst.tech> by
`.github/workflows/deploy.yml` on every push to `main`. Writing conventions are in [`WRITING.md`](WRITING.md).

## Commands

Use `pnpm`.

| Command | What it does |
|---|---|
| `pnpm install` | Install dependencies |
| `pnpm dev` | Dev server at `http://localhost:4321` (an agent should use `astro dev --background`, see `AGENTS.md`) |
| `pnpm build` | Production build into `dist/`. Also builds the Pagefind index and validates every internal link and anchor |
| `pnpm preview` | Serve `dist/` |
| `pnpm generate` | Regenerate generated reference pages from the platform repository |
| `pnpm generate:check` | Fail if regeneration would change a committed generated file (for CI) |
| `pnpm check` | Content checks (customer names, tab labels, front matter), then `pnpm build` |
| `pnpm scaffold` | Create stub pages for any entry in `src/site-map.mjs` that has no file yet. Never overwrites |

`SITE_URL` sets the public site URL (default `https://docs.flowcatalyst.tech`). The site is served from
the root of its own host: pages link to each other with root-absolute paths (`/concepts/outbox/`), so
it cannot be moved under a sub-path such as `/docs/` without rewriting them.

## Layout

| Path | Purpose |
|---|---|
| `src/site-map.mjs` | The page tree: every page is an entry here; drives the stub scaffolder |
| `src/nav.mjs` | The navigation, built from the site map: the header's products, each product's second row and the sidebar of each page |
| `src/content/docs/` | Pages. Ten top-level sections: `overview`, `start`, `concepts`, `platform`, `guides`, `sdks`, `framework`, `reference`, `operations`, `decisions` |
| `src/components/` | `LangTabs.astro`, `CloudTabs.astro` (synced tabs), `TsidDecoder.vue` (sample interactive component) |
| `src/styles/redesign.css` | The look: type, colour (navy `#102a43`, accent `#0967d2`), header, sidebar, page column, code blocks |
| `src/styles/custom.css` | Diagram and widget styles |
| `scripts/` | `generate.mjs` + `generate/*.mjs` (generators), `check-*.mjs` (checks), `scaffold-stubs.mjs` |
| `sources.lock.json` | The platform commit the generated pages were produced from |
| `public/CNAME` | The custom domain GitHub Pages serves the site on |

A page that is only planned is a stub with a `:::note[Planned]` aside listing its sources. Replace
the whole file when you write the page. Pages under `overview/` are written by hand and are listed
in the sidebar as plain links until their files exist.

Writing conventions (tabs, asides, diagrams, generic examples, sources in front matter) are in
[`WRITING.md`](WRITING.md).

## Where the content comes from

The facts come from two sibling repositories, which this repository only reads:

- `flowcatalyst-go`, the platform, the Go SDK and the function and field libraries (`go:` in `sources:`).
- `flowcatalyst-framework`, the application frameworks (`fw:` in `sources:`).

Hand-written pages cite their sources in the `sources:` front-matter list. Generated pages are
written by `pnpm generate` and start with a note that names the repository and commit.

### Generators

`FC_PLATFORM_DIR` points at the platform repository (default `../flowcatalyst-go`).

- `scripts/generate/env.mjs` writes `reference/environment.md` from the platform's
  `docs/environment-variables.md`. That file is the maintained contract for `internal/server/envcfg.go`
  and the `FromEnv` constructors, so the generator transforms the Markdown (drops repo-relative links,
  applies the generalisation rules) instead of parsing Go.
- `scripts/generate/openapi.mjs` writes `reference/http-api/index.mdx` and one page per tag from `api/openapi.lock.json`,
  plus `public/openapi/platform.json` (the copy the interactive explorer, `OpenApiExplorer.vue`, loads in the browser).
- `scripts/generate/permissions.mjs` writes `reference/permissions.mdx` (a filterable table, `PermissionsTable.vue`, server-rendered
  so it is complete without JavaScript) and `reference/roles.md` from `seed/permissions.go` and `seed/roles.go`, read with a small Go tokenizer
  (`scripts/generate/lib/go.mjs`). The Go source has no per-permission descriptions, so none are shown.
- `scripts/generate/metrics.mjs` and `scripts/generate/mcp.mjs` write `reference/metrics.md` and `reference/mcp-tools.md` by tokenizing the Go
  files that register Prometheus metrics and MCP tools/resources. Metrics registered in the framework module (push gateway) are not listed.
- `scripts/generate/events.mjs` (`reference/platform-events.md`) and `scripts/generate/fcdev.mjs` (`reference/fcdev-cli.md`) need the platform's
  Go code to run: the event list is built by a DSL and the cobra tree by constructors. They run a small Go program from `scripts/generate/go/`
  with `go run -overlay` (the program is overlaid in memory; the platform checkout is not modified). They need a Go toolchain on PATH.
- Every generator is skipped with a message when its source files are missing from the platform repository (and the two Go-based ones when `go` is
  not installed); the committed output is then left as is. `scripts/generate/lib/generalise.mjs` replaces customer names in generated text, and generation refuses
  to run without the private names list (below).

Generated files are committed. The commit is recorded in `sources.lock.json`. CI should run
`pnpm generate:check` so a source change cannot go unnoticed. Do not edit generated files by hand.

## Checks

`pnpm check` runs:

1. `scripts/check-names.mjs`: fails if a customer name from the private deny-list appears in content or
   components. Matching is by whole word and case-insensitive, except for terms marked `caseSensitive`
   because they collide with ordinary words. False positives go in `scripts/name-allowlist.json` or on
   the line as `name-check-allow: <term>`. Without a list the check is skipped with a notice.
2. `scripts/check-tabs.mjs`: language tabs use only Go, Java, TypeScript, PHP, Rust, Python, in that order (Go first); cloud tabs only AWS, Google Cloud, Generic, in that order.
3. `scripts/check-frontmatter.mjs`: `title` and `description` are required. `sources:` is optional but recommended
   (`--verbose` lists the pages without it).
4. `pnpm build`, which includes `starlight-links-validator` (broken internal links and anchors fail the build).

## Private names

The site is written for any team, so it never names a customer or a customer's vendor. The list of
names to refuse is itself private, and is not in this repository. `scripts/names.mjs` reads it from the
`FC_DOCS_NAMES` environment variable (JSON), or from `scripts/names.local.json`, which is git-ignored.
The shape is documented at the top of `scripts/names.mjs`.

- Maintainers keep `scripts/names.local.json` on disk. `pnpm check` and `pnpm generate` then use it.
- CI reads the repository secret `FC_DOCS_NAMES`. If the secret is not set (a fork, for example) the
  name check is skipped and says so; the rest of the checks and the build still run.
- `pnpm generate` refuses to run without the list, because generated text is copied from the source
  repositories and must be generalised before it is committed.

## Publishing

`.github/workflows/deploy.yml` runs the content checks, builds the site and deploys it to GitHub Pages
on every push to `main`. One-time setup in the GitHub repository:

1. Settings > Pages > Build and deployment > Source: **GitHub Actions**.
2. Settings > Pages > Custom domain: `docs.flowcatalyst.tech`, then **Enforce HTTPS** once the
   certificate is issued. `public/CNAME` carries the same name into every build.
3. DNS: a `CNAME` record for `docs` pointing at `flowcatalyst.github.io`.
4. Settings > Secrets and variables > Actions: add the secret `FC_DOCS_NAMES` (see above).

Generated reference pages are committed, so the build needs neither the platform nor the framework
repository.
