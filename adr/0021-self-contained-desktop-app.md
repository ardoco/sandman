---
status: accepted
date: 2026-11-15
---

# Self-contained desktop app (download on first use)

## Context and Problem Statement

[ADR-0019](0019-desktop-app.md) makes the desktop app a front end for a SANDMAN checkout. A local project needs `make`, `uv` and the repository. A user who only wants to use SANDMAN must clone the repository first. The user expects the app to create a project, generate the secrets and start the system without a checkout. How does the app get the compose files, the configuration, the container images and the CLI?

## Decision Drivers

* A new project must work without a repository checkout, without `make` and without `uv`.
* The existing life cycle code (secrets, settings, compose, health) should stay in use.
* Docker stays a prerequisite. The app does not replace the container runtime.
* The installer must stay small.

## Considered Options

* A: Bundle the stack and all images in the installer. Rejected: the installer is several GB.
* B: Download the source tarball of the release tag from GitHub and build the images on first start.
* C: Pull images from a registry. Not available: SANDMAN publishes no images.
* D: Keep the checkout requirement. Kept as developer mode.

## Decision Outcome

Chosen option: "B", because it needs no registry and no bundled files. Option D stays for developers.

### Contract

* The app bundles nothing of the stack.
* Download URL: `https://github.com/ardoco/sandman/archive/refs/tags/v<app version>.tar.gz`. The app version is the package version of the app (`CARGO_PKG_VERSION`).
* The environment variable `SANDMAN_REF` overrides the ref. A value such as `develop` selects `refs/heads/develop`. A value such as `v0.1.0` selects `refs/tags/v0.1.0`. The ref must match `[A-Za-z0-9._-]`.
* The app runs `curl` for the download. It writes the file into `.sandman` and unpacks it with a path-safe unpacker. The unpacker removes the single top-level directory. It rejects `..`, absolute paths and symlinks. It never overwrites `deploy/secrets`.
* `<project folder>/.sandman` has the layout of the full repository. The compose file `deploy/docker-compose.yml` uses its `build:` blocks. The app writes `.sandman/VERSION` with the ref after a successful unpack.
* A project has `managed: true`. Its `checkout` is `<folder>/.sandman`. A project without `managed` is a checkout project (developer mode, unchanged).
* Managed life cycle (no `make`, no `uv`): `sh deploy/gen-secrets.sh`, then `sh deploy/check-env.sh`, then `docker compose -f deploy/docker-compose.yml [--profile corenlp-local] up -d --build` with `SANDMAN_VERSION=<VERSION>`. Stop runs the same command prefix with `down`.
* The first start builds all images. It takes many minutes. The app streams the output to the log.
* Managed ingest: if `docker image inspect sandman/cli:<version>` fails, the app runs `docker build -f tools/cli/Dockerfile -t sandman/cli:<version> .` in `.sandman`. Then it runs `docker run --rm -v <dir>:/ingest:ro -e SANDMAN_TOKEN -e SANDMAN_URL=<url with host.docker.internal> --add-host host.docker.internal:host-gateway sandman/cli:<version> ingest ...`. The token is never part of the argument list.
* Version check for a checkout project: the app reads `version` from the root `pyproject.toml` of the checkout. If it is older than the app version (major, minor, patch), the app reports the error code `checkout_outdated` at the checkout field. An unreadable version passes.
* Error codes: `download_failed` (curl exit code and hint, code 22 means the tag does not exist or the repository is private), `bundle_invalid` (archive rejected), `folder_invalid`, `checkout_outdated`.
* Requirements: Docker with Compose, `sh`, `curl` and `openssl`. Windows is out of scope.
* The repository must be public. A private repository makes the download fail with HTTP 404.
* The tag `v0.1.0` does not exist yet. Create the tag before the first release. Until then, set `SANDMAN_REF=develop`.

### Consequences

* Good, because the installer stays small and a user needs only the app and Docker.
* Good, because the checkout project path stays for developers.
* Bad, because the first start needs network access and builds all images (many minutes, several GB of disk).
* Bad, because the app needs a published tag for every release.

### Confirmation

* Rust tests: download URL and curl arguments, ref override, unpack with strip, secrets protection, command lines for managed up, down, CLI image build and ingest, version check.
* Manual check on a clean machine: create a managed project, press Start, ingest a folder. This check is open.

## Pros and Cons of the Options

### A: Bundle everything

* Good, because it works offline.
* Bad, because the installer is several GB.

### B: Tag tarball and build on first start

* Good, because it needs no registry and the installer is small.
* Bad, because the first start is slow and needs network access.

### C: Registry images

* Good, because the first start would be fast.
* Bad, because no registry with pinned images exists.

### D: Keep the checkout requirement

* Good, because it costs nothing.
* Bad, because it does not meet the user expectation. It stays as developer mode.

## More Information

Supersedes the checkout requirement of [ADR-0019](0019-desktop-app.md). Open: update path for a new app version (download a new tag, never overwrite `deploy/secrets`).
