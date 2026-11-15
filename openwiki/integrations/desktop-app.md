---
type: integration
title: Desktop app
description: The Tauri 2 desktop app in apps/desktop. It works on one SANDMAN project at a time, controls the local Docker Compose stack, ingests through the sandman CLI, and calls the REST API from the Rust side with a keychain token.
tags: [desktop, tauri, rust, typescript, integration, ingestion]
verified:
  - by: openwiki/0.7.3
    at: 2026-11-15T13:04:40.428Z
sources:
  - id: openwiki-source-3381c023c4fdc3044d026678
    resource: repo://adr/0019-desktop-app.md
  - id: openwiki-source-50653d85dd136bcea03c759a
    resource: repo://apps/desktop/README.md
  - id: openwiki-source-fe064e6ab413f22e98b509a9
    resource: repo://apps/desktop/src-tauri/capabilities/default.json
  - id: openwiki-source-daba15d2bdd4cbcee0ba9bb5
    resource: repo://apps/desktop/src-tauri/src/api.rs
  - id: openwiki-source-d7a03df8efc1519402e951a2
    resource: repo://apps/desktop/src-tauri/src/classify.rs
  - id: openwiki-source-e04e141b2a9217f3bd9e1f9f
    resource: repo://apps/desktop/src-tauri/src/ingest.rs
  - id: openwiki-source-97c3d326fd3be7862def9078
    resource: repo://apps/desktop/src-tauri/src/keys.rs
  - id: openwiki-source-9cebc9f01b85e9a2a3396660
    resource: repo://apps/desktop/src-tauri/src/stack.rs
  - id: openwiki-source-06e5750738bf01cf4d819a81
    resource: repo://apps/desktop/src-tauri/src/store.rs
  - id: openwiki-source-3e0e1ba775b9af1fee44edec
    resource: repo://apps/desktop/src-tauri/tauri.conf.json
  - id: openwiki-source-c7fdca8d34c94ec6a500be19
    resource: repo://apps/desktop/src/views/project.ts
generated: { by: "claude-code", at: "2026-11-15T13:04:40.428Z" }
---

# Desktop app

<!-- openwiki: broken internal link [/openwiki/services/query-service.md] link "/openwiki/services/query-service.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
`apps/desktop` holds a Tauri 2 application (Rust backend, system webview, TypeScript UI built with Vite and no UI framework). ADR-0019 records the decision. The app focuses on one project: it starts or connects to the system, stores settings and keys, ingests folders and files, and shows progress and results. It adds no server component. The browser [console](/openwiki/services/query-service.md) stays the full-featured interface.

## Architecture

| Layer | Location | Responsibility |
|---|---|---|
| UI | `src/` (`main.ts`, `views/*.ts`, `api.ts`, `i18n.ts`) | Tabs, forms, graph view (Cytoscape), English and German text |
| Rust commands | `src-tauri/src/` | HTTP calls, keychain, stack control, ingestion, classification, export |
| Webview policy | `src-tauri/tauri.conf.json`, `capabilities/default.json` | CSP `default-src 'self'` with IPC only; capability `core:event:default` only |

The webview never makes network calls and never holds the token. It invokes the Rust command `api(projectId, method, path, query, body)`. The Rust side looks up the project, reads the bearer token, and sends the request to the project URL. Only `GET` and `POST` are allowed. The path must start with `/v1/`, contain only safe characters, and contain no `.` or `..` segment. The HTTP client does not follow redirects.

## Projects and the stack

A project is `local` or `remote`. A remote project stores URL and token only, and the app has no life cycle control. A local project also stores a checkout path that must contain `deploy/docker-compose.yml`. For a local project the app:

- runs `make secrets`, `make up` and `make down` in the checkout (commands `generate_secrets`, `stack_up`, `stack_down`);
- reads the stack state through `docker` (`stack_state`) and reports missing `make`, `docker` or `uv` programs with install hints (`missing_tools`);
- reads and edits `deploy/secrets/gateway.env` and `deploy/.env` (`read_local_settings`, `write_local_settings`). `write_local_settings` does not generate secrets. `stack_up` generates missing ones;
- asks on close whether to stop the containers, keep them running, or cancel. It stops only a stack that it started or that the user confirms.

URLs are validated: only `http` or `https`, no credentials, query or fragment. A non-loopback `http` URL gives a warning that the token travels unencrypted. The default local URL is `http://127.0.0.1:8080`.

## Secrets and keys

The OS keychain (service `sandman-desktop`) holds the project tokens (account `token:<projectId>`) and the named key library (account `key:<id>`). Labels and URL values of the key library are in `keystore.json`. Values reach the webview only on explicit use or copy. A default settings profile pre-fills every new local project. On Linux a Secret Service provider must run.

## Ingestion

<!-- openwiki: broken internal link [/openwiki/integrations/cli.md] link "/openwiki/integrations/cli.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
The app does not copy the archive logic. The `ingest` command runs the [sandman CLI](/openwiki/integrations/cli.md): `uv run --project <checkout> sandman ...`, or a command the user sets for the project. Single files are copied into a temporary directory below their common parent and sent with `--mode partial`. `ingest_cancel` stops the running process. The `classify_scan` and `classify_rules` commands call `sandman classify --json` and `--rules-stdin` for the Classification tab.

## Tabs

<!-- openwiki: broken internal link [/openwiki/concepts/query-strategies.md] link "/openwiki/concepts/query-strategies.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
The project view has the tabs Overview, Ingest, Classification, Workflows, Findings, Trace links, Trace viewer, Ask, Graph and Export. Ctrl or Cmd plus 1 to 9 select a tab. Progress comes from polling `GET /v1/projects/{id}/workflows` and `GET /v1/workflows/{id}`. The Ask tab uses the NL query ([Query strategies](/openwiki/concepts/query-strategies.md)). Administration, tokens and the dashboard open in the system browser. The embedded console is not used: its session cookie is `SameSite=Strict`, the dashboard sends `X-Frame-Options: DENY`, and the console CSP is `default-src 'self'`.

## Build and test

- `make desktop-dev` and `make desktop-build` (or `npm run tauri dev` and `npm run tauri build` in `apps/desktop`). The build needs Node.js 22 or newer, a Rust toolchain and the Tauri system libraries.
- Rust unit tests cover the project store, URL and path validation, env file editing, command building and stack state parsing. TypeScript tests (`src/*.test.ts`) cover view logic, i18n, settings, classification and the contract with the API.

<!-- openwiki: broken internal link [/openwiki/integrations/cli.md] link "/openwiki/integrations/cli.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/services/query-service.md] link "/openwiki/services/query-service.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/concepts/auth-and-roles.md] link "/openwiki/concepts/auth-and-roles.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/operations/deployment.md] link "/openwiki/operations/deployment.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
Related pages: [SANDMAN CLI](/openwiki/integrations/cli.md), [Query service](/openwiki/services/query-service.md), [Auth and roles](/openwiki/concepts/auth-and-roles.md), [Deployment](/openwiki/operations/deployment.md).
