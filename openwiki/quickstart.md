---
type: quickstart
title: SANDMAN Quickstart
description: Task-routing entry point for the SANDMAN repository — the fixed toolchain rules (uv for Python 3.13, Maven for JDK 21, Docker Compose for the stack), the core make targets, and a map from common developer tasks to the wiki page that owns each one.
tags: [quickstart, toolchain, uv, maven, jdk-21, make-targets, docker-compose, task-routing]
sources:
  - id: openwiki-source-39b446fb18e7ddf4812ef534
    resource: repo://deploy/docker-compose.yml
  - id: openwiki-source-7fdd8730e698e2a5f13be3e8
    resource: repo://deploy/gen-secrets.sh
  - id: openwiki-source-ae8fd9a1faaee324256a83ec
    resource: repo://deploy/proxy/Caddyfile
  - id: openwiki-source-012f2c78e3b1446dfc35803f
    resource: repo://Makefile
  - id: openwiki-source-2355f81d7cf522f8dbdaabd4
    resource: repo://pom.xml
  - id: openwiki-source-05ccef8d4cf1698187f20464
    resource: repo://pyproject.toml
  - id: openwiki-source-06bab61b138affbc454636a9
    resource: repo://scripts/validate_contracts.py
  - id: openwiki-source-f4c400d485658ca533348dc7
    resource: repo://tools/cli/pyproject.toml
  - id: openwiki-source-573bb6e5926b72aac9d8882e
    resource: repo://tools/mcp/pyproject.toml
generated: { by: "claude-code", at: "2026-11-15T13:04:40.428Z" }
verified:
  - by: openwiki/0.7.3
    at: 2026-11-15T13:04:40.428Z
---

# SANDMAN Quickstart

<!-- openwiki: broken internal link [/openwiki/architecture/system-overview.md] link "/openwiki/architecture/system-overview.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
SANDMAN ("Agent-based system for Software Architecture kNowledge Description and MANagement") ingests snapshots of a software project. It extracts them into a Traverse knowledge graph, recovers trace links between artifact types, detects potential inconsistencies, and gives users a console, a CLI, an MCP server and an admin dashboard. This page is the fast way in: the fixed toolchain rules, the make targets, and a routing table that sends each task to the page that owns it. The big picture is in [System Overview](/openwiki/architecture/system-overview.md). Design rationale is in `adr/` (MADR-format ADRs).

## Fixed toolchain rules

Two build rules are fixed and enforced by the repository:

- **Python is managed with uv only.** Python 3.13 (`requires-python = ">=3.13,<3.14"`), one uv workspace at the repository root, one `uv.lock`. CI runs `uv sync --locked`.
- **Java is built with Maven only.** JDK 21 (`maven.compiler.release=21`). The enforcer requires Maven 3.9 or newer and Java 21 or newer. One aggregator POM at the root.

| Concern | Rule |
|---|---|
| Maven coordinates | groupId `io.github.ardoco`; artifactIds start with `sandman-` |
| Java packages | all SANDMAN code under `edu.kit.kastel.mcse.ardoco.sandman` |
| Python packages | distributions `sandman-*`, import packages `sandman_*` |

The uv workspace members are `libs/python/*`, the Python services (`orchestrator`, `extraction-agent`, `document-converter`, `query-service`, `dashboard`, `llm-replay`), `tools/cli`, `tools/mcp` and `tests/plugin-stubs`. The Maven modules are the Java libraries (`agent-lib`, `agent-lib-a2a`, `ardoco-text`, `ardoco-shadow`), the TLR agent with its approach modules, the inconsistency agent with its detector modules, and `code-extractor-ardoco`. Other toolchains exist for the desktop app (`apps/desktop`, Node and Rust).

Agent frameworks are banned (NFR-3). `make guard` fails on Python imports of `langchain`, `langgraph`, `deepagents`, `llama_index`, `crewai` or `autogen` under `libs/` and `services/`. The Maven enforcer bans `dev.langchain4j`, `org.springframework.ai` and `org.bsc.langgraph4j` dependencies, with exclusions for the ArDoCo modules.

## First commands

```sh
uv sync            # Python workspace
make test          # uv run pytest + mvn -B verify
```

Docker with Compose runs the stack. Container-backed tests skip themselves if no Docker daemon is reachable.

## Core make targets

| Target | What it does |
|---|---|
| `make secrets` | Runs `deploy/gen-secrets.sh`. Writes `deploy/secrets/*` and never overwrites existing files. Add real provider keys to `deploy/secrets/gateway.env`. |
| `make infra` | Starts Traverse, NATS and the LLM gateway with the dev overlay (ports on localhost). |
| `make up` / `make down` / `make logs` | Run the default-profile stack. `up` checks the environment first (`deploy/check-env.sh`). |
| `make models` | Starts the local Ollama container (profile `local-llm`) and pulls the `ollama/*` models of `config/llm/models.yaml`. |
| `make images` | Builds all images, including `plugin-stubs` (`--profile stubs`). |
| `make test` | `make test-py` (`uv run pytest`) and `make test-java` (`mvn -B verify`, after `make ardoco`). |
| `make lint` | `make guard`, `ruff check`, `ruff format --check`, `mypy libs/python`. |
| `make contracts` | Validates `contracts/` with `scripts/validate_contracts.py`. |
| `make e2e` | Starts the stack in strict replay mode and runs the e2e suites under `tests/e2e`. No provider key is needed. |
| `make record-cassettes`, `make replay-twice` | Record the LLM cassettes, and check that two replay runs export identical knowledge graphs. |
| `make backup`, `make restore`, `make backup-drill` | Archive and restore the running stack, and test both in a scratch project. |
| `make perf` | Runs the performance budget in a scratch compose project. |
| `make site` | Builds the component site into `site/dist`. |
| `make desktop-dev`, `make desktop-build`, `make desktop-test` | Desktop app development, bundle and unit tests. |
| `make mutate` | Mutation tests for one package (`PKG=...`). |

Gotchas:

- `make test` does not run the e2e suites. Only `make e2e` does, or a started stack with `SANDMAN_E2E=1`.
- `make up` returns when containers are created. Readiness follows through health-gated `depends_on`. It starts only the default profile. The profiles `stubs`, `dashboard`, `obs`, `local-llm`, `resources` and `corenlp-local` are opt-in.
- `make e2e` waits for stack health (`--wait`). It uses the profiles `stubs` and `dashboard`.

## Running the stack

```sh
make secrets && make up
```

<!-- openwiki: broken internal link [/openwiki/operations/deployment.md] link "/openwiki/operations/deployment.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/operations/configuration.md] link "/openwiki/operations/configuration.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
Use `http://127.0.0.1:8080`. The Caddy edge proxy publishes it as the console and user and agent API (query-service). It also publishes the dashboard on `8090` and Grafana on `3001` (profile `obs`). The gateway admin UI is on `http://127.0.0.1:8081`. See [Deployment and Compose Stack](/openwiki/operations/deployment.md) and [Configuration](/openwiki/operations/configuration.md).

## Where things live

| Path | Contents |
|---|---|
| `contracts/` | Machine-readable source of truth: JSON Schemas, A2A Agent Cards, OpenAPI per service, KG schema, conformance vectors |
| `libs/python/sandman-agent/`, `libs/java/` | Shared agent libraries, Java ArDoCo adapters |
| `services/` | Python: `orchestrator`, `extraction-agent`, `document-converter`, `query-service`, `dashboard`, `llm-replay`. Java: `tlr-agent`, `inconsistency-agent`, `code-extractor-ardoco` |
| `tools/cli/`, `tools/mcp/` | The `sandman` CLI and the `sandman-mcp` server |
| `apps/desktop/` | Desktop app |
| `tests/` | `e2e/`, `plugin-stubs/`, `conformance/`, `cassettes/` |
| `config/` | Runtime YAML, mounted read-only at `/config` by the services that use it |
| `deploy/` | Compose files, `gen-secrets.sh`, gateway, proxy and observability config |
| `adr/`, `docs/` | Decision records, user and developer docs |

## Task routing map

| I want to… | Read |
|---|---|
<!-- openwiki: broken internal link [/openwiki/architecture/system-overview.md] link "/openwiki/architecture/system-overview.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
| Get the big picture | [System Overview](/openwiki/architecture/system-overview.md) |
<!-- openwiki: broken internal link [/openwiki/operations/deployment.md] link "/openwiki/operations/deployment.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
| Run, stop or debug the stack | [Deployment and Compose Stack](/openwiki/operations/deployment.md) |
<!-- openwiki: broken internal link [/openwiki/operations/configuration.md] link "/openwiki/operations/configuration.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
| Set a service's environment variables | [Configuration](/openwiki/operations/configuration.md) |
<!-- openwiki: broken internal link [/openwiki/operations/observability.md] link "/openwiki/operations/observability.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
| Check status, logs or tracing | [Status, Logging and Telemetry](/openwiki/operations/observability.md) |
<!-- openwiki: broken internal link [/openwiki/testing/testing-and-ci.md] link "/openwiki/testing/testing-and-ci.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
| Run or write tests, understand CI | [Testing and CI](/openwiki/testing/testing-and-ci.md) |
<!-- openwiki: broken internal link [/openwiki/services/orchestrator.md] link "/openwiki/services/orchestrator.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/services/extraction-agent.md] link "/openwiki/services/extraction-agent.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/services/document-converter.md] link "/openwiki/services/document-converter.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/services/code-extractor-ardoco.md] link "/openwiki/services/code-extractor-ardoco.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/services/tlr-agent.md] link "/openwiki/services/tlr-agent.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/services/inconsistency-agent.md] link "/openwiki/services/inconsistency-agent.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/services/query-service.md] link "/openwiki/services/query-service.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/services/dashboard.md] link "/openwiki/services/dashboard.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/services/llm-replay.md] link "/openwiki/services/llm-replay.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
| Change a service | [Orchestrator](/openwiki/services/orchestrator.md), [Extraction Agent](/openwiki/services/extraction-agent.md), [Document Converter](/openwiki/services/document-converter.md), [Code Extractor (ArDoCo)](/openwiki/services/code-extractor-ardoco.md), [TLR Agent](/openwiki/services/tlr-agent.md), [Inconsistency Agent](/openwiki/services/inconsistency-agent.md), [Query Service](/openwiki/services/query-service.md), [Dashboard](/openwiki/services/dashboard.md), [LLM Replay](/openwiki/services/llm-replay.md) |
<!-- openwiki: broken internal link [/openwiki/architecture/contracts.md] link "/openwiki/architecture/contracts.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
| Change schemas, Agent Cards or the KG schema | [Contract-First Interfaces](/openwiki/architecture/contracts.md) |
<!-- openwiki: broken internal link [/openwiki/architecture/agent-libraries.md] link "/openwiki/architecture/agent-libraries.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
| Change the shared agent libraries | [Agent Libraries](/openwiki/architecture/agent-libraries.md) |
<!-- openwiki: broken internal link [/openwiki/architecture/knowledge-graph.md] link "/openwiki/architecture/knowledge-graph.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
| Change the knowledge-graph model | [Knowledge Graph](/openwiki/architecture/knowledge-graph.md) |
<!-- openwiki: broken internal link [/openwiki/workflows/analysis-pipeline.md] link "/openwiki/workflows/analysis-pipeline.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
| Understand why a workflow ran, stalled or failed | [Analysis Pipeline](/openwiki/workflows/analysis-pipeline.md) |
<!-- openwiki: broken internal link [/openwiki/concepts/plugins.md] link "/openwiki/concepts/plugins.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
| Add a plugin | [Plugins](/openwiki/concepts/plugins.md) |
<!-- openwiki: broken internal link [/openwiki/concepts/a2a-skills.md] link "/openwiki/concepts/a2a-skills.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
| Work on A2A skills | [A2A Skills](/openwiki/concepts/a2a-skills.md) |
<!-- openwiki: broken internal link [/openwiki/concepts/event-bus.md] link "/openwiki/concepts/event-bus.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
| Add or change an event type | [Event Bus](/openwiki/concepts/event-bus.md) |
<!-- openwiki: broken internal link [/openwiki/concepts/auth-and-roles.md] link "/openwiki/concepts/auth-and-roles.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
| Handle authentication, tokens or roles | [Auth and Roles](/openwiki/concepts/auth-and-roles.md) |
<!-- openwiki: broken internal link [/openwiki/concepts/inconsistency-lifecycle.md] link "/openwiki/concepts/inconsistency-lifecycle.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
| Understand inconsistency states and triage | [Inconsistency Lifecycle](/openwiki/concepts/inconsistency-lifecycle.md) |
<!-- openwiki: broken internal link [/openwiki/concepts/cypher-guard.md] link "/openwiki/concepts/cypher-guard.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/concepts/query-strategies.md] link "/openwiki/concepts/query-strategies.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
| Query the graph (NL or Cypher), change the read guard | [Cypher Guard](/openwiki/concepts/cypher-guard.md), [Query Strategies](/openwiki/concepts/query-strategies.md) |
<!-- openwiki: broken internal link [/openwiki/integrations/cli.md] link "/openwiki/integrations/cli.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
| Ingest a project or call SANDMAN from CI | [CLI](/openwiki/integrations/cli.md) |
<!-- openwiki: broken internal link [/openwiki/integrations/mcp-server-and-skill.md] link "/openwiki/integrations/mcp-server-and-skill.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
| Give an agent access (MCP tools, installable skill) | [MCP Server and Skill](/openwiki/integrations/mcp-server-and-skill.md) |
<!-- openwiki: broken internal link [/openwiki/integrations/desktop-app.md] link "/openwiki/integrations/desktop-app.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
| Work on the desktop app | [Desktop App](/openwiki/integrations/desktop-app.md) |
<!-- openwiki: broken internal link [/openwiki/integrations/llm-gateway.md] link "/openwiki/integrations/llm-gateway.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
| Configure LLM providers, keys or budgets | [LLM Gateway](/openwiki/integrations/llm-gateway.md) |
