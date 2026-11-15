---
type: testing
title: Testing and CI
description: How SANDMAN is verified — the make targets (test/lint/guard/contracts/e2e), the pytest and Maven test layouts, network-free unit tests, testcontainers-backed integration tests, shared cross-language conformance vectors, the plugin-stub contract tests, and the path-filtered GitHub Actions pipeline.
tags: [testing, ci, pytest, maven, testcontainers, conformance, e2e, make, github-actions]
sources:
  - id: openwiki-source-164e2da859b5277df81c7d94
    resource: repo://.github/workflows/ci.yml
  - id: openwiki-source-4691baca8f0d9f568fc1abd7
    resource: repo://contracts/conformance/vectors.json
  - id: openwiki-source-afc7aafd12fd57df20de8805
    resource: repo://libs/java/agent-lib-a2a/src/test/java/edu/kit/kastel/mcse/ardoco/sandman/agent/a2a/A2aServerTest.java
  - id: openwiki-source-f4c9a7b3fcc3f037a1f5b018
    resource: repo://libs/java/agent-lib/src/test/java/edu/kit/kastel/mcse/ardoco/sandman/agent/ConformanceTest.java
  - id: openwiki-source-71e76ce8c76fca53edb8c05e
    resource: repo://libs/java/agent-lib/src/test/java/edu/kit/kastel/mcse/ardoco/sandman/agent/IntegrationTest.java
  - id: openwiki-source-3d370aea90be067ac6f04d7a
    resource: repo://libs/python/sandman-agent/src/sandman_agent/plugins.py
  - id: openwiki-source-f0e6490dbdb31dc19e22143f
    resource: repo://libs/python/sandman-agent/src/sandman_agent/testing.py
  - id: openwiki-source-d0b71d5aeed0532504c9943a
    resource: repo://libs/python/sandman-agent/tests/test_a2a.py
  - id: openwiki-source-54e2d87e97b860e430c593bf
    resource: repo://libs/python/sandman-agent/tests/test_integration.py
  - id: openwiki-source-012f2c78e3b1446dfc35803f
    resource: repo://Makefile
  - id: openwiki-source-2355f81d7cf522f8dbdaabd4
    resource: repo://pom.xml
  - id: openwiki-source-05ccef8d4cf1698187f20464
    resource: repo://pyproject.toml
  - id: openwiki-source-94a09e78931fa44814121f47
    resource: repo://services/extraction-agent/tests/conftest.py
  - id: openwiki-source-41b4818cc1f039c2472862bd
    resource: repo://services/llm-replay/tests/test_app.py
  - id: openwiki-source-9d3aefcd2fc65f5a7e49a9d0
    resource: repo://services/orchestrator/tests/fakes.py
  - id: openwiki-source-c9604506596c401e2fe6b803
    resource: repo://services/orchestrator/tests/test_rest.py
  - id: openwiki-source-65054be02be3b7fb2db3d4c6
    resource: repo://services/query-service/tests/helpers.py
  - id: openwiki-source-5717f6b8be280695ad3a3fc0
    resource: repo://tests/cassettes/test_cassette_hygiene.py
  - id: openwiki-source-de61346b2d3765794efeae2f
    resource: repo://tests/conformance/test_python_conformance.py
  - id: openwiki-source-8a23e77a38a2e360e52020ab
    resource: repo://tests/e2e/test_replay_determinism.py
  - id: openwiki-source-978bfb5a18e1159117bc728b
    resource: repo://tests/e2e/test_walking_skeleton.py
  - id: openwiki-source-ff34a267ba55e7ce63454ac9
    resource: repo://tests/plugin-stubs/src/sandman_plugin_stubs/app.py
  - id: openwiki-source-87944bd8869698e13e5832c5
    resource: repo://tests/plugin-stubs/tests/test_stubs.py
  - id: openwiki-source-ebbd30e57fe6f2ce77cdb447
    resource: repo://tools/cli/tests/test_cli.py
generated: { by: "claude-code", at: "2026-11-15T13:04:40.428Z" }
verified:
  - by: openwiki/0.7.3
    at: 2026-11-15T13:04:40.428Z
---

# Testing and CI

## Overview

Sandman has six kinds of checks. Each has one entry point.

| Level | Entry point | What it proves |
|---|---|---|
| Static gates | `make lint`, `make guard`, Spotless and the enforcer in `mvn verify` | No agent frameworks (NFR-3), formatting, strict typing |
| Contract validation | `make contracts` | `contracts/` is consistent and self-describing |
| In-process tests | `make test-py`, `make test-java`, CI jobs for TypeScript, Go, Rust and the desktop app | Behavior of every library, service and plugin without a network |
| Container-backed tests | the same Python and Java targets | Real Traverse and NATS behavior. The tests skip if no Docker daemon is reachable. |
| Deploy tests | `tests/deploy`, run on demand with `uv run pytest tests/deploy` (not in `testpaths`) | Secret generation, environment checks, gateway config, CoreNLP gateway, code extractor image |
| Whole-system checks | the CI `compose` and `e2e` jobs, `make e2e` | The stack boots healthy. The walking skeleton, dashboard and replay determinism work. |

Two rules hold for the whole suite. First, unit tests do not use the network: HTTP runs in process and LLM and event dependencies are scripted fakes. Second, contract drift fails a test: both agent libraries reproduce the shared conformance vectors, and REST answers are validated against the OpenAPI documents.

## Make targets

| Target | What it does |
|---|---|
| `test` | `test-py` and `test-java` |
| `test-py` | `uv run pytest` |
| `test-java` | `make ardoco` (installs the pinned ArDoCo inconsistency branch into `~/.m2`, a no-op if present), then `mvn -B verify` |
| `lint` | `guard`, `ruff check .`, `ruff format --check .`, `mypy libs/python` |
| `guard` | Fails if a Python file under `libs` or `services` imports `langchain`, `langgraph`, `deepagents`, `llama_index`, `crewai` or `autogen` |
| `contracts` | `scripts/validate_contracts.py` |
| `mutate` | Mutation testing with mutmut: `make mutate PKG=services/query-service` |
| `e2e` | Generates secrets, starts the stack in strict replay mode, then runs the e2e tests (below) |
| `record-cassettes` | Records `tests/cassettes/walking-skeleton` with the same test sequence as `e2e`, against the remote Ollama (`SELFHOSTED_LLM_URL`), and regenerates the golden KG export |
| `replay-twice` | Two fresh replay runs must export byte-identical canonical knowledge graphs |
| `backup-drill` | `tests/e2e/test_backup_restore.py` in the scratch compose project `sandman-drill` |
| `perf` | `scripts/perf.py`, the performance budget in the scratch project `sandman-perf` |
| `desktop-test` | Desktop app tests (TypeScript and Rust) |

`e2e`, `replay-twice` and `record-cassettes` use the local CoreNLP container (`SANDMAN_CORENLP_MODE=local`), so they need no KIT credentials. Other targets use the mode from the command line, the environment, `deploy/.env` or `remote`.

## Static gates

### Python

`pyproject.toml` sets ruff to `line-length = 120`, `target-version = "py313"` and the rules `E`, `F`, `I`, `B` and `UP`, with `spikes` excluded. mypy runs in `strict` mode over `libs/python` only. Format is checked, not changed, by `ruff format --check`. The pytest `testpaths` are `libs/python`, `services`, `tools`, `tests/plugin-stubs`, `tests/conformance`, `tests/cassettes` and `scripts`. The end-to-end tests are not in `testpaths`. The test markers are `slow` and `docling` (needs the prefetched Docling models). Async tests run with `asyncio_mode = "auto"`.

### Java

The aggregator `pom.xml` builds `agent-lib`, `agent-lib-a2a`, `ardoco-text`, `ardoco-shadow`, the tlr-agent modules (`approach-spi`, `approach-ardoco`, `approach-lissa` and the service), the inconsistency-agent modules (`detector-spi`, `detector-ardoco` and the service) and `code-extractor-ardoco`. Two plugins gate `mvn verify`:

<!-- openwiki: broken internal link [/openwiki/services/tlr-agent.md] link "/openwiki/services/tlr-agent.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
- `maven-enforcer-plugin` requires Maven 3.9 or newer and Java 21 or newer. It bans `dev.langchain4j`, `org.springframework.ai` and `org.bsc.langgraph4j` as dependencies, with exclusions for the ArDoCo modules that need LangChain4j. The tlr-agent adds ArchUnit rules (see [TLR agent](/openwiki/services/tlr-agent.md)).
- `spotless-maven-plugin` runs `check` in the `verify` phase. A formatting error fails the build. Run `spotless:apply` to fix it.

A `mutation` profile runs PIT. It is not part of the normal build.

### Other languages

<!-- openwiki: broken internal link [/openwiki/architecture/agent-libraries.md] link "/openwiki/architecture/agent-libraries.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
The TypeScript, Go and Rust libraries each have a `guard` that keeps agent frameworks out. CI runs `npm run typecheck`, `npm test` and `npm run guard` for TypeScript. It runs `go vet`, `go test`, a `gofmt` check and `guard.sh` for Go. It runs `cargo fmt --check`, `cargo clippy -D warnings`, `cargo test` and `guard.sh` for Rust. See [Agent libraries](/openwiki/architecture/agent-libraries.md).

## Test suites by area

| Area | Where | Notes |
|---|---|---|
| Python libraries and services | `libs/python/*/tests`, `services/*/tests` | In-process with `httpx` transports and fakes. `sandman_agent.testing` offers `ScriptedLlmClient` and an event sink fake. |
| Java libraries and services | `src/test` of each module | JUnit 5. `ConformanceTest` uses `ConformanceRunner` from `agent-lib`. |
| Conformance | `contracts/conformance/vectors.json`, `tests/conformance/test_python_conformance.py` | The Java and Python libraries both reproduce the vectors. The same data is checked by `scripts/validate_contracts.py`. |
| Plugin stubs | `tests/plugin-stubs` | A Python plugin stub service for the compose profile `stubs` and its contract tests |
| Cassettes | `tests/cassettes/test_cassette_hygiene.py` | Every committed cassette line must be a valid `CassetteEntry` and must carry no bearer token, API key or foreign URL |
| Deploy | `tests/deploy` (not in `testpaths`) | `gen-secrets`, `check-env`, gateway config, CoreNLP gateway, Open WebUI proxy and code extractor tests |
| Actions | `tests/actions` (not in `testpaths`) | The ingest GitHub action under `actions/` |
| Container-backed | `libs/python/sandman-agent/tests/test_integration.py`, `IntegrationTest.java` | Real Traverse and NATS through Testcontainers. Skipped without Docker. |

## End-to-end tests

`make e2e` starts the stack with the profiles `stubs` and `dashboard` in strict LLM replay mode, with the cassette from `tests/cassettes`. No provider key is needed. The test files run in this order:

| File | Checks |
|---|---|
| `test_walking_skeleton.py` | The pipeline from upload to inconsistencies |
| `test_dashboard.py` | The dashboard pages and actions |
| `test_console_graph.py` | The console graph routes |
| `test_link_review_and_cause.py` | Link review and the cause of an inconsistency |
| `test_change_impact.py` | Change impact |
| `test_kg_migrate.py` | Knowledge graph migration |
| `test_replay_determinism.py` | The canonical knowledge graph export equals the golden file `tests/cassettes/walking-skeleton/kg-canonical.json` |
| `test_decision_impact.py`, `test_knowledge_declared.py` | Decisions and declared knowledge |

<!-- openwiki: broken internal link [/openwiki/workflows/analysis-pipeline.md] link "/openwiki/workflows/analysis-pipeline.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/services/llm-replay.md] link "/openwiki/services/llm-replay.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
All e2e tests need `SANDMAN_E2E=1`. `test_backup_restore.py` runs through `make backup-drill`. `test_obs_smoke.py` is not part of `make e2e`. Set `SANDMAN_UPDATE_GOLDEN=1` only through `make record-cassettes` to refresh the golden export. See [Analysis pipeline](/openwiki/workflows/analysis-pipeline.md) and [LLM replay](/openwiki/services/llm-replay.md).

## CI

`.github/workflows/ci.yml` runs on push to `main`, on pull requests and on manual dispatch. It has read-only repository permission.

### The `changes` job

The job runs `dorny/paths-filter` and outputs one flag per area. Dispatch runs skip this job, and the jobs below then run only through their own condition (`e2e`) or not at all. The flags are:

| Output | Main paths |
|---|---|
| `contracts` | `contracts/**`, `scripts/**`, workflows |
| `python` | `contracts/**`, `libs/python/**`, the Python services, `tools/**`, `actions/**`, `tests/actions/**`, `tests/plugin-stubs/**`, `scripts/**`, `pyproject.toml`, `uv.lock` |
| `java` | `contracts/**`, `libs/java/**`, `services/tlr-agent/**`, `services/inconsistency-agent/**`, `services/code-extractor-ardoco/**`, `pom.xml`, `scripts/ardoco-id-bootstrap.sh` |
| `typescript`, `go`, `rust` | `contracts/**` and the library directory |
| `desktop` | `apps/desktop/**` |
| `compose` | `deploy/**`, `services/**`, `libs/**`, `contracts/**`, `config/**`, `tools/**`, `tests/plugin-stubs/**`, `tests/e2e/**`, build files |

Every filter includes the workflows directory, and the `contracts/**` path makes the conformance vectors run in all library jobs.

### Language jobs

- `contracts`: `uv sync --locked`, then `scripts/validate_contracts.py`.
- `python`: `make lint`, a cached Docling model prefetch (`python -m sandman_document_converter.prefetch`, cache key from `prefetch.py`), then `uv run pytest`.
- `java`: Temurin 21 with the Maven cache. It reads the pinned ArDoCo commit from `scripts/ardoco-id-bootstrap.sh`, caches `~/.m2/repository/io/github/ardoco` by that commit, runs `make ardoco`, then `mvn -B verify`.
- `typescript`, `go`, `rust`, `desktop`: the checks listed above. The desktop job installs the Tauri system packages and runs `npm run typecheck`, `npm test` and `cargo test --locked`.

### The `compose` job

1. It copies `deploy/` to a temporary directory, runs `gen-secrets.sh` there, and runs `docker compose config -q` for four profile sets (none, `stubs`+`obs`, `dashboard`+`resources`, `corenlp-local`) and for the dev overlay `docker-compose.dev.yml`.
2. It runs `gen-secrets.sh` and `check-env.sh` in the real tree, then `docker compose --profile stubs --profile corenlp-local up -d --build --wait --wait-timeout 300` with `SANDMAN_CORENLP_MODE=local`.

On failure the job prints the last 200 log lines for each service. It always runs `down -v`.

### The `e2e` job

It runs unless cancelled, on manual dispatch or if the `compose` flag is set. The timeout is 20 minutes. It runs `make e2e` (strict replay, no provider keys). On failure it prints 300 log lines for each service. It always runs `down -v`. The workflow has no schedule, so no job runs nightly.

### Other workflows

| Workflow | Purpose |
|---|---|
| `pages.yml` | Builds the component site with `scripts/build_site.py` on push to `main` or on tags `M*` for site-relevant paths |
| `openwiki-update.yml` | Regenerates this wiki every day at 08:00 UTC and on dispatch. It is documentation tooling and does not gate merges. |

## Notes for failures

- If Docker is not reachable, container-backed tests skip. Check the skip summary before you trust a green local run.
- A new conformance vector needs both libraries and the validator to handle it. Otherwise one language job fails.
- If `make e2e` shows a replay miss, the test sequence differs from the recorded one. Run `make record-cassettes` with the same sequence.
- `gen-secrets.sh` never overwrites existing files, so `make e2e` can run again.

<!-- openwiki: broken internal link [/openwiki/architecture/agent-libraries.md] link "/openwiki/architecture/agent-libraries.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/architecture/contracts.md] link "/openwiki/architecture/contracts.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/concepts/plugins.md] link "/openwiki/concepts/plugins.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/operations/deployment.md] link "/openwiki/operations/deployment.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/workflows/analysis-pipeline.md] link "/openwiki/workflows/analysis-pipeline.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
Related pages: [Agent libraries](/openwiki/architecture/agent-libraries.md), [Contracts](/openwiki/architecture/contracts.md), [Plugins](/openwiki/concepts/plugins.md), [Deployment](/openwiki/operations/deployment.md), [Analysis pipeline](/openwiki/workflows/analysis-pipeline.md).
