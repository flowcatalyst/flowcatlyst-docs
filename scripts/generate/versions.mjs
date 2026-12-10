// Generator: release versions from git tags in flowcatalyst-go and flowcatalyst-framework.
//
// Writes:
//   src/data/versions.json                  (structured map of latest semver tag per release line)
//   src/content/docs/reference/packages.md  (the Packages and versions reference page)
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const id = 'versions';
export const repos = ['platform', 'framework'];
export const sources = {
	platform: ['docs/releasing.md'],
	framework: ['docs/contracts/build.md', 'docs/contracts/rust-build.md'],
};

const gitIn = (dir, ...args) =>
	execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

/** Parse a semver string `X.Y.Z` (with optional `-suffix`) into a comparable tuple. */
function parseSemver(v) {
	const m = /^(\d+)\.(\d+)\.(\d+)(?:-(.+))?$/.exec(v);
	if (!m) return null;
	return {
		major: Number.parseInt(m[1], 10),
		minor: Number.parseInt(m[2], 10),
		patch: Number.parseInt(m[3], 10),
		pre: m[4] ?? '',
	};
}

function compareSemver(a, b) {
	if (a.major !== b.major) return a.major - b.major;
	if (a.minor !== b.minor) return a.minor - b.minor;
	if (a.patch !== b.patch) return a.patch - b.patch;
	// Stable beats pre-release of the same X.Y.Z; otherwise compare pre-release strings.
	if (!a.pre && b.pre) return 1;
	if (a.pre && !b.pre) return -1;
	return a.pre.localeCompare(b.pre, 'en', { numeric: true });
}

/**
 * Find the highest semver tag in `dir` matching `prefix` (empty string for root `vX.Y.Z` tags).
 * Use `separator: '-'` for dash-prefixed tags like `rust-vX.Y.Z`.
 * Returns `{ version, tag, date }` or null if no matching tag exists.
 */
function latestTag(dir, prefix, { allowSuffix = false, separator = '/' } = {}) {
	const pattern = prefix ? `${prefix}${separator}v*` : 'v*';
	const raw = gitIn(dir, 'tag', '-l', pattern);
	if (!raw) return null;
	const expectedPrefix = prefix ? `${prefix}${separator}v` : 'v';

	const candidates = [];
	for (const tag of raw.split('\n').filter(Boolean)) {
		if (!tag.startsWith(expectedPrefix)) continue;
		const version = tag.slice(expectedPrefix.length);
		// Ensure no extra `/` inside the version (e.g. root `v*` must not match nested paths).
		if (version.includes('/')) continue;
		const parsed = parseSemver(version);
		if (!parsed) continue;
		if (!allowSuffix && parsed.pre) continue;
		candidates.push({ tag, version, parsed });
	}
	if (!candidates.length) return null;

	candidates.sort((a, b) => compareSemver(a.parsed, b.parsed));
	const best = candidates[candidates.length - 1];
	const date = gitIn(dir, 'log', '-1', '--format=%ad', '--date=short', best.tag);
	return { version: best.version, tag: best.tag, date };
}

function readVersionFile(dir, relPath) {
	const full = join(dir, relPath);
	if (!existsSync(full)) return null;
	return readFileSync(full, 'utf8').trim() || null;
}

function minorCaret(version) {
	const [major, minor] = version.split('.');
	return `^${major}.${minor}`;
}

export function generate({ platformDir, frameworkDir }) {
	const platform = {
		fcdev: latestTag(platformDir, 'fcdev'),
		ingestor: latestTag(platformDir, 'ingestor'),
		'ingestor-api': latestTag(platformDir, 'ingestor-api'),
		'go-sdk': latestTag(platformDir, 'go-sdk'),
		'typescript-sdk': latestTag(platformDir, 'typescript-sdk'),
		'laravel-sdk': latestTag(platformDir, 'laravel-sdk'),
		'java-sdk': latestTag(platformDir, 'java-sdk'),
		'rust-sdk': latestTag(platformDir, 'rust-sdk'),
		'fn-go': latestTag(platformDir, 'clients/fn-go'),
		'fn-ts': latestTag(platformDir, 'fn-ts-sdk'),
		'field-js': latestTag(platformDir, 'field-js'),
		'field-react-native': latestTag(platformDir, 'field-react-native'),
		'field-ios': latestTag(platformDir, 'field-ios'),
		'field-android': latestTag(platformDir, 'field-android'),
		'postgis-addon': latestTag(platformDir, 'postgis-addon', { allowSuffix: true }),
	};

	const framework = {
		java: latestTag(frameworkDir, ''),
		go: latestTag(frameworkDir, 'go'),
		'go-ui': latestTag(frameworkDir, 'go/ui'),
		'go-flowcatalyst': latestTag(frameworkDir, 'go/flowcatalyst'),
		'go-ui-fwui': latestTag(frameworkDir, 'go/ui/fwui'),
		'go-fwcli': latestTag(frameworkDir, 'go/fwcli'),
		rust: latestTag(frameworkDir, 'rust', { separator: '-' }),
	};

	for (const [k, v] of Object.entries(platform)) {
		if (!v) throw new Error(`versions: no git tag found in flowcatalyst-go for "${k}"`);
	}
	for (const [k, v] of Object.entries(framework)) {
		if (!v) throw new Error(`versions: no git tag found in flowcatalyst-framework for "${k}"`);
	}

	const fnRustVersion = readVersionFile(platformDir, 'clients/fn-rust/VERSION') ?? '0.0.0';

	const data = { platform, framework };

	const p = platform;
	const f = framework;

	const packagesMd = `---
title: "Packages and versions"
description: "Every published FlowCatalyst package, module, binary and image: what it is, where it is published, how to install it and its current version."
sources:
  - "go:docs/releasing.md"
  - "go:scripts/release.sh"
  - "go:Makefile"
  - "go:.github/workflows"
  - "go:cmd/fcdev/VERSION"
  - "go:pkg/fcsdk/VERSION"
  - "go:clients/*/VERSION"
  - "go:ingestor/VERSION"
  - "fw:scripts/release-go.sh"
  - "fw:scripts/release-rust.sh"
  - "fw:.github/workflows/publish.yml"
  - "fw:docs/contracts/build.md"
  - "fw:docs/contracts/rust-build.md"
generated: true
---

:::note[Generated page]
Generated by \`pnpm generate --only versions\` (\`scripts/generate/versions.mjs\`) from the latest semver git tags in \`flowcatalyst-go\` and \`flowcatalyst-framework\`. Do not edit this file by hand: tag a release and regenerate.
:::

Versions below are read directly from the latest release tags in the platform and framework repositories. The authority is always the tag: each release line has a \`VERSION\` file and a git tag \`<prefix>/vX.Y.Z\`.

**Install channels.** The SDKs and field libraries are installed from git tags or split repositories, not from a public package registry. The registries named in some READMEs (npm, Packagist, Maven Central, crates.io) are not used today, and no page here assumes them.

## Platform and tools

| Package | What it is | Channel | Install | Current |
|---|---|---|---|---|
| \`fcdev\` | The developer and single-binary platform (embedded Postgres, every subsystem, the console, \`fn\`, \`ingest\`, \`login\` and more) | GitHub Releases of \`flowcatalyst/flowcatalyst\`, tag \`fcdev/vX.Y.Z\`. Archives for macOS (arm64, amd64), Linux (amd64, arm64) and Windows (amd64), with SHA-256 sidecars; Linux archives are cosign-signed (keyless) | \`curl -fsSL https://raw.githubusercontent.com/flowcatalyst/flowcatalyst/main/install.sh \\| sh\` (macOS, Linux); \`install.ps1\` on Windows; \`fcdev upgrade\` afterwards. See [Install and run fcdev](/start/install-fcdev/) | ${p.fcdev.version} |
| \`fc-server\` (platform image) | The production server | Multi-arch container image \`ghcr.io/flowcatalyst/fc-server:<version>\` and \`:latest\`, tagged with each \`fcdev\` release (or build from \`Dockerfile\`) | Pull \`ghcr.io/flowcatalyst/fc-server:${p.fcdev.version}\`. See [Images and binaries](/operations/container-images/) | ${p.fcdev.version} |
| Ingestor runtime | The Java and Camel runtime that reads ingestion sources and hosts JVM functions | GitHub Release (jar and checksum) and container image \`ghcr.io/flowcatalyst/ingestor:<version>\` and \`:latest\`, tag \`ingestor/vX.Y.Z\` | Pull \`ghcr.io/flowcatalyst/ingestor:${p.ingestor.version}\` | ${p.ingestor.version} |
| Ingestor API | What Java functions and runtime extensions compile against (\`ingestor-contract\`, \`ingestor-extension\`, \`function-api\`); released only when the API changes | Tag \`ingestor-api/vX.Y.Z\`; nothing is published, a build installs the API from the tag | Build the three modules at the tag (\`./mvnw -B -DskipTests install -pl ingestor-contract,ingestor-extension,function-api -am\` in \`ingestor/\`). See [Java functions](/sdks/functions/java/) | ${p['ingestor-api'].version} |
| PostGIS add-on | Pre-built PostGIS bundle for \`fcdev\`'s embedded PostgreSQL | GitHub Release, tag \`postgis-addon/v...\` | Installed by \`fcdev\` when PostGIS is enabled. See [Add PostGIS](/guides/local/postgis/) | ${p['postgis-addon'].version} |

## SDKs for applications

| Package | Language | Channel | Install | Current |
|---|---|---|---|---|
| \`github.com/flowcatalyst/go-sdk\` | Go | Its own public repository; one commit per release tagged \`vX.Y.Z\`, served by the Go module proxy | \`go get github.com/flowcatalyst/go-sdk@v${p['go-sdk'].version}\` | ${p['go-sdk'].version} |
| \`@flowcatalyst/sdk\` | TypeScript | Split repository \`flowcatalyst/typescript-sdk\`, tag \`vX.Y.Z\` (the workflow splits \`clients/typescript-sdk\`, builds \`dist/\`, and tags the split commit) | A git dependency on the tag, for example \`"@flowcatalyst/sdk": "github:flowcatalyst/typescript-sdk#v${p['typescript-sdk'].version}"\` | ${p['typescript-sdk'].version} |
| \`flowcatalyst/laravel-sdk\` | PHP (Laravel) | Split repository \`flowcatalyst/laravel-sdk\`, tag \`vX.Y.Z\` | Add the repository as a Composer VCS source and require the tag, for example \`composer require flowcatalyst/laravel-sdk:${minorCaret(p['laravel-sdk'].version)}\` | ${p['laravel-sdk'].version} |
| \`io.flowcatalyst:flowcatalyst-sdk\` | Java 25 | GitHub Packages (Maven), \`https://maven.pkg.github.com/flowcatalyst/flowcatalyst\`, deployed by a workflow on the tag \`java-sdk/vX.Y.Z\`, from 0.0.30. Not on Maven Central | A Maven dependency at \`${p['java-sdk'].version}\` from GitHub Packages (needs a token with \`read:packages\`), or build the tag (\`mvn install\` in \`clients/java-sdk\`) | ${p['java-sdk'].version} |
| \`flowcatalyst-sdk\` | Rust | Git tag \`rust-sdk/vX.Y.Z\` in the platform repository; \`publish = false\`, not on crates.io | A git dependency on the tag: \`flowcatalyst-sdk = { git = "https://github.com/flowcatalyst/flowcatalyst", tag = "${p['rust-sdk'].tag}" }\`. See [Rust SDK](/sdks/rust/) | ${p['rust-sdk'].version} |
| Python SDK | Python | Not released. Nothing is tagged | None yet | unreleased |

## Function SDKs (guest libraries)

| Package | Language | Channel | Current |
|---|---|---|---|
| \`github.com/flowcatalyst/flowcatalyst/clients/fn-go\` | Go | The main repository's tags \`clients/fn-go/vX.Y.Z\`, served by the Go module proxy (the repository must be public, or consumers set \`GOPRIVATE\`) | ${p['fn-go'].version} |
| \`@flowcatalyst/fn\` | TypeScript | Split to \`flowcatalyst/fn-ts-sdk\` by a workflow that is switched off unless \`SPLIT_FN_SDKS=true\`; npm publishing is a further opt-in | ${p['fn-ts'].version} (tag \`${p['fn-ts'].tag}\`) |
| \`flowcatalyst-fn\` | Rust | Split to \`flowcatalyst/fn-rust-sdk\`, same switch; crates.io publishing is a further opt-in | not yet released (${fnRustVersion} \`VERSION\`, crate 0.1.0) |

The embedded JavaScript engine (\`clients/fn-js-engine\`) is an internal artifact compiled into the runner and versioned by the \`fcdev\` release. See [Your first function](/start/first-function/).

## Field libraries

| Package | Platform | Channel | Install | Current |
|---|---|---|---|---|
| \`@flowcatalyst/field-js\` | Web and WebView | Its own repository \`flowcatalyst/field-js\`; one commit per release, tagged \`vX.Y.Z\` | \`"@flowcatalyst/field-js": "github:flowcatalyst/field-js#v${p['field-js'].version}"\` | ${p['field-js'].version} |
| \`@flowcatalyst/field-react-native\` | React Native | \`flowcatalyst/field-react-native\`, same method | \`"@flowcatalyst/field-react-native": "github:flowcatalyst/field-react-native#v${p['field-react-native'].version}"\` | ${p['field-react-native'].version} |
| \`FlowCatalystField\` (Swift package \`field-ios\`) | iOS (Swift) | Its own repository \`flowcatalyst/field-ios\`; one commit per release, tagged \`vX.Y.Z\` (\`make release-field-ios BUMP=...\`) | \`.package(url: "https://github.com/flowcatalyst/field-ios.git", from: "${p['field-ios'].version}")\` | ${p['field-ios'].version} |
| \`io.flowcatalyst:field-android\` | Android (Kotlin) | GitHub Packages (Maven), published by a workflow on the tag \`field-android/vX.Y.Z\` | A Maven dependency at \`${p['field-android'].version}\` from GitHub Packages (needs a token with \`read:packages\`) | ${p['field-android'].version} |

The git-installed packages are published as packed output: no \`scripts\` and no \`devDependencies\`, so installing never builds on the consumer's machine. A private repository needs the installer's own git access.

## Application framework

The framework lives in \`flowcatalyst/flowcatalyst-framework\` and has one release line per language or Go module, each tagged in that repository.

| Package | Channel | Install | Current |
|---|---|---|---|
| Java modules \`io.flowcatalyst.framework:framework-*\` (\`framework-bom\`, optional \`framework-app-parent\`, 12 modules + \`framework-testing\`) | GitHub Packages (Maven). Pushing a tag \`vX.Y.Z\` runs the \`publish\` workflow: it sets that version on every module, runs the full build (embedded PostgreSQL 18, no Docker required) and deploys with sources jars | Inherit \`framework-app-parent\` or import \`framework-bom\` in \`dependencyManagement\` at \`${f.java.version}\`, then list the modules without versions; configure the GitHub Packages repository with a token. Contract: [build and publishing](/framework/specs/build/) | ${f.java.version} |
| Go core module \`github.com/flowcatalyst/framework/go\` | Go module proxy, tag \`go/vX.Y.Z\` (\`make -C go release-go BUMP=...\`) | \`go get github.com/flowcatalyst/framework/go@v${f.go.version}\` | ${f.go.version} |
| Go UI module \`github.com/flowcatalyst/framework/go/ui\` | Tag \`go/ui/vX.Y.Z\` (\`make -C go release-go-ui BUMP=...\`) | \`go get github.com/flowcatalyst/framework/go/ui@v${f['go-ui'].version}\` | ${f['go-ui'].version} |
| Go platform integration \`github.com/flowcatalyst/framework/go/flowcatalyst\` | Tag \`go/flowcatalyst/vX.Y.Z\`, released on its own | \`go get github.com/flowcatalyst/framework/go/flowcatalyst@v${f['go-flowcatalyst'].version}\` | ${f['go-flowcatalyst'].version} |
| Go UI wiring \`github.com/flowcatalyst/framework/go/ui/fwui\` | Tag \`go/ui/fwui/vX.Y.Z\`, released on its own | \`go get github.com/flowcatalyst/framework/go/ui/fwui@v${f['go-ui-fwui'].version}\` | ${f['go-ui-fwui'].version} |
| \`fw\` CLI \`github.com/flowcatalyst/framework/go/fwcli\` | Tag \`go/fwcli/vX.Y.Z\`, released on its own (scaffolds Go, Java and Rust services) | \`go run github.com/flowcatalyst/framework/go/fwcli/cmd/fw@v${f['go-fwcli'].version} new ...\` | ${f['go-fwcli'].version} |
| \`@flowcatalyst/ui\`, \`@flowcatalyst/api-runtime\`, \`@flowcatalyst/push\` | Private workspace packages of the framework (\`private: true\`) | Link by path from a framework checkout | unreleased |
| Rust crates (\`rust/crates/fw-*\`, 30 workspace crates, plus \`cargo-fw\`) | Git tag \`rust-vX.Y.Z\` on \`flowcatalyst/framework\` (\`scripts/release-rust.sh\`; not on crates.io). Contract: [the Rust build](/framework/specs/rust-build/) | \`fw-core = { git = "https://github.com/flowcatalyst/framework", tag = "${f.rust.tag}" }\` (same tag on every \`fw-*\` line); \`cargo install --locked --git https://github.com/flowcatalyst/framework --tag ${f.rust.tag} cargo-fw\` | ${f.rust.tag} |

The Go FlowCatalyst module of the framework depends on the released Go SDK, not on the platform.

## What does not exist as a package

- The platform's server code and database migrations are not published as a library.
- The platform's HTTP API clients are the SDKs above; each is generated from the same OpenAPI document (\`api/openapi.lock.json\`) and a release is refused when that spec has drifted.
- There is no Maven Central, npm, Packagist or crates.io publication of any FlowCatalyst package today. The Java SDK, the field Android library and the framework modules are on GitHub Packages; the images are on GHCR.
`;

	return [
		{
			path: 'src/data/versions.json',
			content: JSON.stringify(data, null, 2) + '\n',
			raw: true,
		},
		{
			path: 'src/content/docs/reference/packages.md',
			content: packagesMd,
		},
	];
}
