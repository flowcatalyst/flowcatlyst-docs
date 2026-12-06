---
title: "Packages and versions"
description: "Every published FlowCatalyst package, module, binary and image: what it is, where it is published, how to install it and its current version."
sources:
  - "go:docs/releasing.md (Published artifacts; Java SDK (GitHub Packages))"
  - "go:docs/releasing.md"
  - "go:scripts/release.sh"
  - "go:Makefile (release targets)"
  - "go:.github/workflows"
  - "go:cmd/fcdev/VERSION"
  - "go:pkg/fcsdk/VERSION"
  - "go:clients/*/VERSION"
  - "go:ingestor/VERSION"
  - "fw:scripts/release-go.sh"
  - "fw:.github/workflows/publish.yml"
  - "fw:docs/contracts/build.md"
---

Versions below are the latest tags as of the commit this site was last generated from. The authority
is always the tag: each release line has a `VERSION` file and a git tag `<prefix>/vX.Y.Z`.

**Install channels.** The SDKs and field libraries are installed from git tags or split repositories, not
from a public package registry. The registries named in some READMEs (npm, Packagist, Maven Central,
crates.io) are not used today, and no page here assumes them.

## Platform and tools

| Package | What it is | Channel | Install | Current |
|---|---|---|---|---|
| `fcdev` | The developer and single-binary platform (embedded Postgres, every subsystem, the console, `fn`, `ingest`, `login` and more) | GitHub Releases of `flowcatalyst/flowcatalyst`, tag `fcdev/vX.Y.Z`. Archives for macOS (arm64, amd64), Linux (amd64, arm64) and Windows (amd64), with SHA-256 sidecars; Linux archives are cosign-signed (keyless) | `curl -fsSL https://raw.githubusercontent.com/flowcatalyst/flowcatalyst/main/install.sh \| sh` (macOS, Linux); `install.ps1` on Windows; `fcdev upgrade` afterwards. See [Install and run fcdev](/start/install-fcdev/) | 0.26.0 |
| `fc-server` (platform image) | The production server | Container image built from the repository's `Dockerfile`; not a versioned public release | See [Images and binaries](/operations/container-images/) | n/a |
| Ingestor runtime | The Java and Camel runtime that reads ingestion sources and hosts JVM functions | GitHub Release (jar and checksum) and container image `ghcr.io/flowcatalyst/ingestor:<version>` and `:latest`, tag `ingestor/vX.Y.Z`. | Pull the image | 0.1.0 |

## SDKs for applications

| Package | Language | Channel | Install | Current |
|---|---|---|---|---|
| `github.com/flowcatalyst/go-sdk` | Go | Its own public repository; one commit per release tagged `vX.Y.Z`, served by the Go module proxy | `go get github.com/flowcatalyst/go-sdk@v0.1.0` | 0.1.0 |
| `@flowcatalyst/sdk` | TypeScript | Split repository `flowcatalyst/typescript-sdk`, tag `vX.Y.Z` (the workflow splits `clients/typescript-sdk`, builds `dist/`, and tags the split commit) | A git dependency on the tag, for example `"@flowcatalyst/sdk": "github:flowcatalyst/typescript-sdk#v0.22.0"` | 0.22.0 |
| `flowcatalyst/laravel-sdk` | PHP (Laravel) | Split repository `flowcatalyst/laravel-sdk`, tag `vX.Y.Z` | Add the repository as a Composer VCS source and require the tag, for example `composer require flowcatalyst/laravel-sdk:^0.19` | 0.19.0 |
| `io.flowcatalyst:flowcatalyst-sdk` | Java 25 | GitHub Packages (Maven), `https://maven.pkg.github.com/flowcatalyst/flowcatalyst`, deployed by a workflow on the tag `java-sdk/vX.Y.Z`, from 0.0.30. Not on Maven Central | A Maven dependency from GitHub Packages (needs a token with `read:packages`), or build the tag (`mvn install` in `clients/java-sdk`) | 0.0.31 |
| `flowcatalyst-sdk` | Rust | Not released. A `VERSION` file exists (0.1.0) but there is no release line | None yet | unreleased |
| Python SDK | Python | Not released. Nothing is tagged | None yet | unreleased |

## Function SDKs (guest libraries)

| Package | Language | Channel | Current |
|---|---|---|---|
| `github.com/flowcatalyst/flowcatalyst/clients/fn-go` | Go | The main repository's tags `clients/fn-go/vX.Y.Z`, served by the Go module proxy (the repository must be public, or consumers set `GOPRIVATE`) | 0.4.0 |
| `@flowcatalyst/fn` | TypeScript | Split to `flowcatalyst/fn-ts-sdk` by a workflow that is switched off unless `SPLIT_FN_SDKS=true`; npm publishing is a further opt-in | 0.6.0 (tag `fn-ts-sdk/v0.6.0`) |
| `flowcatalyst-fn` | Rust | Split to `flowcatalyst/fn-rust-sdk`, same switch; crates.io publishing is a further opt-in | not yet released (0.0.0 `VERSION`, crate 0.1.0) |

The embedded JavaScript engine (`clients/fn-js-engine`) is an internal artifact compiled into the runner
and versioned by the fcdev release. See [Your first function](/start/first-function/).

## Field libraries

| Package | Platform | Channel | Install | Current |
|---|---|---|---|---|
| `@flowcatalyst/field-js` | Web and WebView | Its own repository `flowcatalyst/field-js`; one commit per release, tagged `vX.Y.Z` | `"@flowcatalyst/field-js": "github:flowcatalyst/field-js#v0.3.0"` | 0.3.0 |
| `@flowcatalyst/field-react-native` | React Native | `flowcatalyst/field-react-native`, same method | `"@flowcatalyst/field-react-native": "github:flowcatalyst/field-react-native#v0.4.1"` | 0.4.1 |
| `FlowCatalystField` (Swift package `field-ios`) | iOS (Swift) | Its own repository `flowcatalyst/field-ios`; one commit per release, tagged `vX.Y.Z` (`make release-field-ios BUMP=...`) | `.package(url: "https://github.com/flowcatalyst/field-ios.git", from: "0.2.0")` | 0.2.0 |
| `io.flowcatalyst:field-android` | Android (Kotlin) | GitHub Packages (Maven), published by a workflow on the tag `field-android/vX.Y.Z` | A Maven dependency from GitHub Packages (needs a token with `read:packages`) | 0.3.0 |

The git-installed packages are published as packed output: no `scripts` and no `devDependencies`, so
installing never builds on the consumer's machine. A private repository needs the installer's own git
access.

## Application framework

The framework lives in `flowcatalyst/flowcatalyst-framework` and has one release line per language, each
tagged in that repository.

| Package | Channel | Install | Current |
|---|---|---|---|
| Java modules `io.flowcatalyst.framework:framework-*` (`framework-bom`, optional `framework-app-parent`, 12 modules + `framework-testing`) | GitHub Packages (Maven). Pushing a tag `vX.Y.Z` runs the `publish` workflow: it sets that version on every module, runs the full build (embedded PostgreSQL 18, no Docker required) and deploys with sources jars | Inherit `framework-app-parent` or import `framework-bom` in `dependencyManagement` at the version, then list the modules without versions; configure the GitHub Packages repository with a token. Contract: [build and publishing](https://github.com/flowcatalyst/flowcatalyst-framework/blob/main/docs/contracts/build.md) | 0.4.3 |
| Go core module `github.com/flowcatalyst/framework/go` | Go module proxy, tag `go/vX.Y.Z` (`make -C go release-go BUMP=...`) | `go get github.com/flowcatalyst/framework/go@v0.7.0` | 0.7.0 |
| Go UI module `github.com/flowcatalyst/framework/go/ui` | Tag `go/ui/vX.Y.Z` (`make -C go release-go-ui BUMP=...`) | `go get github.com/flowcatalyst/framework/go/ui@v0.8.0` | 0.8.0 |
| Go platform integration `github.com/flowcatalyst/framework/go/flowcatalyst` | Tag `go/flowcatalyst/vX.Y.Z`, released on its own | `go get github.com/flowcatalyst/framework/go/flowcatalyst@v0.5.0` | 0.5.0 |
| Go UI wiring `github.com/flowcatalyst/framework/go/ui/fwui` | Tag `go/ui/fwui/vX.Y.Z`, released on its own | `go get github.com/flowcatalyst/framework/go/ui/fwui@v0.2.0` | 0.2.0 |
| `fw` CLI `github.com/flowcatalyst/framework/go/fwcli` | Tag `go/fwcli/vX.Y.Z`, released on its own | `go run github.com/flowcatalyst/framework/go/fwcli/cmd/fw@v0.3.2 new ...` | 0.3.2 |
| `@flowcatalyst/ui`, `@flowcatalyst/api-runtime` | Private workspace packages of the framework (`private: true`) | Not installable | unreleased |
| Rust crates | In `rust/` of the framework repository | Not released | unreleased |

The Go FlowCatalyst module of the framework depends on the released Go SDK, not on the platform.

## What does not exist as a package

- The platform's server code and database migrations are not published as a library.
- The platform's HTTP API clients are the SDKs above; each is generated from the same OpenAPI document
  (`api/openapi.lock.json`) and a release is refused when that spec has drifted.
- There is no Maven Central, npm, Packagist or crates.io publication of any FlowCatalyst package today. The Java SDK, the field Android library and the framework modules are on GitHub Packages; the images are on GHCR.
