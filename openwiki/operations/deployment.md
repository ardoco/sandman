---
type: deployment
title: Deployment and Compose Stack
description: Running SANDMAN as a single-server Docker Compose stack — the services, network topology and loopback-published Caddy edge proxy in deploy/docker-compose.yml, health-gated startup, memory limits, the optional profiles, deploy/gen-secrets.sh and check-env.sh, and the make targets (secrets, infra, up, e2e, backup) that drive it all.
tags: [deployment, docker-compose, make-targets, profiles, networks, edge-proxy, secrets, health-gates, memory-limits, e2e, traverse]
sources:
  - id: openwiki-source-164e2da859b5277df81c7d94
    resource: repo://.github/workflows/ci.yml
  - id: openwiki-source-2a1e8f6db81dafb091e44db2
    resource: repo://deploy/.env.example
  - id: openwiki-source-6e10355852ac666d03697d14
    resource: repo://deploy/check-env.sh
  - id: openwiki-source-b7ed7030ff675f7d2fea0739
    resource: repo://deploy/docker-compose.dev.yml
  - id: openwiki-source-39b446fb18e7ddf4812ef534
    resource: repo://deploy/docker-compose.yml
  - id: openwiki-source-e4989f58b6912b68e3a8a1b1
    resource: repo://deploy/gateway/config.json
  - id: openwiki-source-7fdd8730e698e2a5f13be3e8
    resource: repo://deploy/gen-secrets.sh
  - id: openwiki-source-ae8fd9a1faaee324256a83ec
    resource: repo://deploy/proxy/Caddyfile
  - id: openwiki-source-ead099f6c498d3eac14561ac
    resource: repo://docs/notes/spike-T0.4.md
  - id: openwiki-source-90ab86597712b7881e7c8057
    resource: repo://docs/plugins.md
  - id: openwiki-source-012f2c78e3b1446dfc35803f
    resource: repo://Makefile
  - id: openwiki-source-99f9080e0d1be04ab2df50a5
    resource: repo://scripts/backup.sh
  - id: openwiki-source-dbc7dc5fb7088e0cd69db81b
    resource: repo://scripts/restore.sh
  - id: openwiki-source-978bfb5a18e1159117bc728b
    resource: repo://tests/e2e/test_walking_skeleton.py
generated: { by: "claude-code", at: "2026-11-15T13:04:40.428Z" }
verified:
  - by: openwiki/0.7.3
    at: 2026-11-15T13:04:40.428Z
---

# Deployment and Compose Stack

SANDMAN's reference deployment is a **single-server Docker Compose project** named `sandman`, fully wired by [deploy/docker-compose.yml](../../deploy/docker-compose.yml). The file's own header is the quick start:

```sh
cd deploy && ./gen-secrets.sh && docker compose up -d --build
```

From the repository root the same flow is wrapped in Makefile targets (`make secrets`, `make up`). The relative bind mounts (`../config`, `../data/logs`, `../data/llm-records`) resolve against the compose file's directory.

Beyond the images and the committed read-only mounts (`../config`, `deploy/gateway/config.json`), the stack needs two generated inputs. Both are gitignored:

- `deploy/gen-secrets.sh` writes everything under `deploy/secrets/`: the Docker secrets, `gateway.env` and `traverse.toml`. **No secret value is committed or reproduced here — names and flow only.**
- `deploy/.env` (copied from [deploy/.env.example](../../deploy/.env.example)) holds the non-secret knobs: `TRAVERSE_USER`, `SANDMAN_LLM_MODE` (`live` | `record` | `replay`), `SANDMAN_EXPERIMENT`, `SANDMAN_LLM_RECORDS_HOST_DIR`, `SANDMAN_LOG_FILE`, `SANDMAN_LOG_GID`, the `OTEL_*` pair and the CoreNLP settings. Every variable has a compose default, so the file is optional. Real provider keys belong **only** in `deploy/secrets/gateway.env`.

<!-- openwiki: broken internal link [/openwiki/operations/configuration.md] link "/openwiki/operations/configuration.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
The per-service environment variables are documented in [Configuration](/openwiki/operations/configuration.md). This page covers the stack itself: services, networks, ports, health gates, memory, the secrets flow and the targets that drive it.

## Make targets

`COMPOSE` is `docker compose -f deploy/docker-compose.yml`. It adds `--profile corenlp-local` when `SANDMAN_CORENLP_MODE` is `local`. The mode comes from the command line, then the environment, then `deploy/.env`, then `remote`. `e2e`, `replay-twice` and `record-cassettes` default to `local`, because CI has no CoreNLP credentials.

| Target | What it runs | Effect |
|---|---|---|
| `make secrets` | `deploy/gen-secrets.sh` | generates `deploy/secrets/*` (never overwrites) |
| `make infra` | `deploy/check-env.sh`, then compose with the dev overlay `up -d traverse nats llm-gateway` | infrastructure only, with dev ports on localhost |
| `make up` | `deploy/check-env.sh`, then `up -d --build` | whole default-profile stack |
| `make models` | starts `ollama` (profile `local-llm`), pulls the `ollama/*` models of `config/llm/models.yaml`, restarts `llm-gateway` | local models |
| `make images` | `… --profile stubs build` | builds all images including `plugin-stubs` |
| `make down` / `make logs` | `… down` / `… logs -f` | stop the stack / follow all logs |
| `make e2e` | `secrets`, `check-env.sh`, stack down, then `up -d --build --wait --wait-timeout 300` with the dev overlay and profiles `stubs` and `dashboard` in strict replay mode, then the e2e test files | walking skeleton and the other e2e suites against the running stack |
| `make record-cassettes`, `make replay-twice` | same stack in `record` or `replay` mode | record the LLM cassettes; two fresh replay runs must export byte-identical canonical KGs |
| `make backup` / `make restore` | `scripts/backup.sh` / `scripts/restore.sh` | archive and restore the running stack |
| `make backup-drill`, `make perf` | e2e backup test, `scripts/perf.py` | scratch compose projects `sandman-drill` and `sandman-perf` |
<!-- openwiki: broken internal link [/openwiki/testing/testing-and-ci.md] link "/openwiki/testing/testing-and-ci.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
| `make test` / `lint` / `guard` / `contracts` | `uv run pytest` + `mvn -B verify` / ruff+mypy / framework-import guard / `scripts/validate_contracts.py` | not deployment-specific — see [Testing and CI](/openwiki/testing/testing-and-ci.md) |

`make up` returns when the containers are created. Readiness arrives later through the health chain below. `make e2e` is the target that blocks on health (`--wait`). Plain `make up` does **not** start `plugin-stubs` (profile `stubs`) or the dashboard (profile `dashboard`).

## The default stack

With no profile flags, compose starts these services. Nothing an agent serves is published. Agents are reachable only inside the `internal` network. The published ports in the default stack are the edge proxy's three and the gateway admin UI's.

| Service | Image / build | mem_limit | Healthcheck |
|---|---|---|---|
| `traverse` | `truespar/traverse` (digest-pinned, amd64 only) | 10g | none itself, probed by `traverse-health` |
| `traverse-health` | `nats:2.15.0-alpine` running `sleep infinity` | 16m | `wget http://traverse:7691/api/ready` (the Traverse image has no shell or curl) |
| `kg-migrate` | built (extraction-agent image), one-shot, `restart: "no"` | 256m | none; completes after `python -m sandman_agent.kg` |
| `nats` | `nats:2.15.0-alpine`, `-js -sd /data -m 8222` | 512m | `wget http://127.0.0.1:8222/healthz?js-enabled-only=true` |
| `llm-gateway` | `maximhq/bifrost:v2.2.6` (digest-pinned) | 1g | `wget http://127.0.0.1:8080/health` |
| `llm-replay` | built | 512m | `GET /readyz` on :8000 |
| `corenlp-gateway` | `caddy:2.11.7-alpine`, read-only, `cap_drop: ALL` | 128m | `wget` on the loopback listener |
| `extraction-agent` | built | 2g | `GET /readyz` on :8000 |
| `document-converter` | built (Docling) | 3g | `GET /readyz` on :8000 |
| `tlr-agent` | built (Quarkus) | 5g | `curl /readyz` on :8080, 40 s start period |
| `code-extractor-ardoco` | built (Java) | 4g | `curl /healthz` on :8000 |
| `inconsistency-agent` | built (Quarkus) | 5g | `curl /readyz` on :8080 |
| `orchestrator` | built | 512m | `GET /readyz` on :8000 |
| `query-service` | built | 1g | `GET /readyz` on :8000 |
| `edge-proxy` | `caddy:2.11.7-alpine` | 128m | none |

Every service except `kg-migrate` uses `restart: unless-stopped`. A single-server deployment self-heals container crashes.

<!-- openwiki: broken internal link [/openwiki/integrations/llm-gateway.md] link "/openwiki/integrations/llm-gateway.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
Traverse (the Truespar graph database, Bolt on `traverse:7690`, HTTP API on `:7691`) is the knowledge-graph store. Its flags are part of the reference wiring: `--config=/etc/traverse.toml` (generated `auth` and `api_key`), `--memory-limit=8GB` (below its 10g container limit), `--query-memory-limit=256MB`, `--query-timeout=300000`, `--server-agent=Neo4j/5.26.0` and `--checkpoint-interval=300`. A runaway query hits the internal limits, not the host. The gateway's governance (`config.json` mounted read-only, virtual keys, budgets) is covered in [LLM Gateway](/openwiki/integrations/llm-gateway.md).

### Optional profiles

| Profile | Services | Purpose |
|---|---|---|
| `dashboard` | `dashboard` (built from `services/dashboard`, 512m) | admin system overview with its own state volume `dashboard-data` and auth secrets |
| `obs` | `otel-lgtm` (`grafana/otel-lgtm:0.35.0`, 2g) | OpenTelemetry backend with provisioned dashboards and alerts. Grafana is published through the edge proxy. |
| `local-llm` | `ollama` (digest-pinned 0.35.1, 4g) | local models, reachable only through the gateway. `make models` pulls them. |
| `stubs` | `plugin-stubs` (512m) | reference plugin implementation for the walking skeleton |
| `corenlp-local` | `corenlp-provider` (4g) | local CoreNLP container, used when `SANDMAN_CORENLP_MODE=local` |
| `resources` | `docker-socket-proxy` (64m), `cadvisor` (256m) | container metrics for the dashboard. Opt-in only. |

Warning: the `resources` profile grants root-equivalent read access to the host through the Docker socket and host mounts. Do not enable it in production. `docker-socket-proxy` allows only `CONTAINERS` and `INFO` reads (`POST: 0`). `docker-compose.resources-desktop.yml` adds the containerd socket for Docker Desktop and is for development only.

## Networks and the edge proxy

The topology is the security model. Egress is a property of network membership, not of client discipline.

| Network | Mode | Members |
|---|---|---|
| `internal` | `internal: true` — **no egress** | every SANDMAN service, `llm-replay`, `llm-gateway`, `traverse`, `nats`, `code-extractor-ardoco`, `document-converter` |
| `egress` | outbound internet | `llm-gateway` (provider calls), `corenlp-gateway`, `ollama` (model pulls) |
| `llm-local` | `internal: true` | `llm-gateway` and `ollama` only |
| `corenlp` | `internal: true` | `corenlp-gateway` and its callers `tlr-agent` and `inconsistency-agent` |
| `corenlp-local` | `internal: true` | `corenlp-gateway` and `corenlp-provider` |
| `socket`, `resources` | `internal: true` | profile `resources`: proxy and cadvisor, cadvisor and dashboard |
| `edge` | bridge | `edge-proxy` only (plus traverse and nats under the dev overlay) |

```mermaid
flowchart TB
  op([Operator on localhost]):::actor
  prov[(Cloud LLM providers)]
  nlp[(KIT CoreNLP instance)]

  subgraph edgeN["edge network"]
    proxy["edge-proxy Caddy<br/>127.0.0.1:8080 console and API<br/>127.0.0.1:8090 dashboard<br/>127.0.0.1:3001 Grafana"]
  end

  subgraph internalN["internal network - no egress"]
    qs["query-service :8000"]
    orch["orchestrator :8000"]
    ext["extraction-agent :8000"]
    tlr["tlr-agent :8080"]
    inc["inconsistency-agent :8080"]
    rp["llm-replay :8000"]
    cx["code-extractor-ardoco :8000"]
    conv["document-converter :8000"]
    dash["dashboard profile dashboard"]
    kg[("traverse Bolt :7690")]
    bus[("nats :4222 monitor :8222")]
  end

  subgraph egressN["egress network"]
    gw["llm-gateway Bifrost :8080<br/>admin UI 127.0.0.1:8081"]
    cg["corenlp-gateway"]
  end

  op --> proxy
  op --> gw
  proxy --> qs
  proxy --> dash
  rp --> gw
  gw --> prov
  tlr --> cg
  inc --> cg
  cg --> nlp
```

The edge proxy ([deploy/proxy/Caddyfile](../../deploy/proxy/Caddyfile)) is why user-facing services can stay on the egress-free `internal` network. Caddy joins `internal` and `edge` and reverse-proxies three loopback ports: `:8080` to `query-service:8000` (console and user/agent API), `:8090` to `dashboard:8000` and `:3001` to `otel-lgtm:3000` (Grafana). `admin off` and `auto_https off` keep it a plain publisher. Besides the gateway's admin UI (`127.0.0.1:8081:8080`), it is the only container with published ports.

All published ports bind to **127.0.0.1 only**. The stack is reachable from the host and through an SSH tunnel, never directly from the network. The proxy exists because spike T0.4 check 13 showed that disabling IP masquerading does **not** block egress on Docker Desktop. The reliable design keeps query-service, dashboard and Grafana internal-only and publishes through a small reverse proxy (see [docs/notes/spike-T0.4.md](../../docs/notes/spike-T0.4.md)).

`corenlp-gateway` is the only route to the CoreNLP provider, as `llm-gateway` is for LLMs. It is not on `internal`, so plugins there cannot reach it. Each caller has its own client token. The KIT credentials stay in the gateway container.

## Health-gated startup

`depends_on` uses `condition: service_healthy` where it matters. Compose starts services in dependency order after upstreams pass their healthchecks:

```mermaid
flowchart TD
  tv["traverse-health healthy"]
  mig["kg-migrate completed"]
  bus["nats healthy"]
  gwh["llm-gateway healthy"]
  rph["llm-replay healthy"]
  ags["extraction, tlr and inconsistency agents"]
  orchh["orchestrator healthy"]
  qsh["query-service healthy"]
  dashd["dashboard profile dashboard"]

  tv --> mig
  mig --> ags
  tv --> ags
  bus --> ags
  gwh --> rph
  rph --> ags
  ags --> orchh
  bus --> orchh
  tv --> qsh
  orchh --> qsh
  tv --> dashd
  bus --> dashd
```

The three agents share the `x-depends-core` anchor: healthy `traverse-health`, `kg-migrate` completed successfully, healthy `nats` and healthy `llm-replay`.

Details an operator should know:

- `kg-migrate` applies `contracts/kg/init.cypher` once at each start. The script is idempotent. Agents wait for it.
- The LLM chain is gated end to end: `llm-gateway` healthy, then `llm-replay` healthy, then agents start. Bifrost reports healthy with empty provider keys, so the walking skeleton runs without an LLM account.
- The extraction-agent does not wait for `document-converter` or `code-extractor-ardoco` (`required: false`). Without them it falls back to file-level elements. The inconsistency-agent waits for `plugin-stubs` only if that profile is active, and `corenlp-gateway` waits for `corenlp-provider` only if present.
- `plugin-stubs` (when active) has a healthcheck. `edge-proxy`, `cadvisor`, `docker-socket-proxy` and `otel-lgtm` have none and are never waited on.
- The **dashboard depends only on Traverse and NATS**, not on the services it monitors ("it must show them when they are down"). Its `SANDMAN_TARGETS` list defines what it shows.
- `docker compose up --wait` (used by `make e2e` and CI) blocks until every started service is healthy, with `--wait-timeout 300` as the ceiling.

## Memory limits and JVM sizing

The limits assume a **32 GB host** (A-7). They are initial values to be tuned in T5.4.

| Service | `mem_limit` | JVM / internal cap |
|---|---|---|
| `traverse` | 10g | `--memory-limit=8GB`, `--query-memory-limit=256MB` |
| `tlr-agent`, `inconsistency-agent` | 5g each | `JAVA_TOOL_OPTIONS: -XX:MaxRAMPercentage=75` |
| `code-extractor-ardoco` | 4g | `-Xmx2560m -XX:MaxMetaspaceSize=256m`, `/tmp` tmpfs 320m |
| `document-converter` | 3g | `pids_limit: 512` |
| `extraction-agent` | 2g | — (large ingests hold archive and files in memory) |
| `otel-lgtm` | 2g | — |
| `llm-gateway`, `query-service` | 1g | — |
| `nats`, `llm-replay`, `orchestrator`, `dashboard`, `plugin-stubs` | 512m | — |
| `ollama`, `corenlp-provider` | 4g | — |
| `cadvisor`, `kg-migrate` | 256m | — |
| `edge-proxy`, `corenlp-gateway` | 128m | — |

The two Quarkus agents size the heap as a percentage of `mem_limit`: change one and the heap follows. `code-extractor-ardoco` pins `-Xmx2560m`. The compose comment derives that value from the worst case of the input caps (64 MB of dense Java needs a 1.5 to 2.0 GB heap).

`code-extractor-ardoco` also runs hardened: `read_only`, `cap_drop: ALL`, `no-new-privileges`, no egress and no published port. It reads the artifact store read-only.

## Volumes and state

Named volumes hold everything that must survive a restart. `docker compose down` keeps them. `down -v` (what CI and `make e2e` use) destroys them.

| Volume | Contents |
|---|---|
| `traverse-data` | the knowledge graph (checkpoint every 300 s) |
| `nats-data` | the JetStream stream (`-sd /data`) |
| `gateway-data` | Bifrost's `config.db` / `logs.db` |
| `orchestrator-data` | `orchestrator.db` (workflow state) |
| `query-data` | `users.db`, the query-service's user store |
| `artifact-store` | content-addressed artifacts (extraction writes, others read-only) |
| `otel-data`, `ollama-models`, `dashboard-data` | profile state |

Bind mounts: `../config` is mounted **read-only** into the agents (`/config`). `../data/logs` (the shared JSONL log) and `../data/llm-records` (record/replay cassettes, or `SANDMAN_LLM_RECORDS_HOST_DIR`) are host directories. `../experiments` is mounted read-only into the orchestrator.

### Backup and restore

`scripts/backup.sh` archives a running stack into `backups/`: a Traverse save (`POST /api/save`, then a copy of `traverse.tvdb`), online SQLite backups of the orchestrator, query-service and dashboard databases, the artifact store, and a manifest with the KG schema version and image list. `--include-secrets` adds `deploy/secrets` and prints a warning. `scripts/restore.sh` checks the archive checksum, the format version, the Traverse image and the KG schema version before it writes into the volumes. `make backup-drill` runs both in a scratch compose project.

## Secret generation: `deploy/gen-secrets.sh`

One POSIX-sh script (run with `make secrets` or directly) creates the credential set in `deploy/secrets/`. It first creates `secrets/`, `../data/llm-records` and `../data/logs`, and makes the log directory group-writable for `SANDMAN_LOG_GID` (default 10001). It refuses a symlinked `data/logs`. Then it generates with `umask 077`. Two rules shape its behavior:

1. **It never overwrites.** `write()` prints `keep secrets/<name>` for an existing file and `created secrets/<name>` for a new one. Re-running to add a plugin or service never rotates existing credentials.
2. **One file is regenerated every run:** `secrets/svc_tokens_verify.json`. It is *derived*: the sha256 map of all current tokens.

After generation, the script makes only the files declared as compose secrets group-readable (0640, group `SANDMAN_LOG_GID`). It sets every other file in `secrets/` to 0600. If the host user is not in the group, it does this as root in a throwaway container.

### Inventory

| File(s) in `deploy/secrets/` | Kind | Consumer |
|---|---|---|
| `traverse_password`, `traverse_api_key`, `traverse.toml` | KG password, API key and the server config built from both. Created together, once. | agents and query-service use the password. `traverse.toml` is mounted into `traverse` only. The API key serves `traverse-health` (backup save) and the dashboard. |
| `svc_token_<name>` for orchestrator, extraction-agent, tlr-agent, inconsistency-agent, query-service, dashboard | outbound service tokens | exactly one service each |
| `svc_token_plugin-stubs`, `svc_token_code-extractor-ardoco` | plugin outbound tokens | the plugin |
| `plugin_in_plugin-stubs` | plugin **inbound** token (owner to plugin) | plugin-stubs and the inconsistency-agent |
| `plugin_in_code-extractor-ardoco`, `…_tlr`, `…_inc` | one inbound token per caller of the code plugin | extraction-agent, tlr-agent, inconsistency-agent |
| `svc_tokens_verify.json` | verification map (name to sha256) | every service |
| `llm_key_<component>` and `llm_key_<component>_local` | cloud and local-only virtual keys for extraction, tlr, inconsistency and query | one agent each. The orchestrator gets `llm_key_orchestrator` only. |
| `gateway.env` | provider keys, `SELFHOSTED_LLM_URL/KEY`, `BIFROST_*`, all `VK_*` | `llm-gateway` only (`env_file`) |
| `gateway_admin_password` | Bifrost admin password | operator and the dashboard (gateway admin API) |
| `corenlp_credentials`, `corenlp_local_credentials`, `corenlp_client_token_tlr-agent`, `corenlp_client_token_inconsistency-agent` | CoreNLP gateway credentials and caller tokens | `corenlp-gateway`, the provider, and each caller its own token |
| `admin_bootstrap_password`, `session_secret` | bootstrap admin and session secret | query-service |
| `dashboard_admin_password`, `dashboard_session_secret` | dashboard auth | dashboard |
| `e2e_admin_password` | new admin password for e2e | **not mounted by compose**. The e2e suite reads it directly. |

### LLM keys and `gateway.env`

`gateway.env` is created as **one unit** on the first run, together with the `llm_key_*` files that carry the same values. `OPENAI_API_KEY` and `OPENROUTER_API_KEY` are written **empty**. The operator puts real provider keys into `deploy/secrets/gateway.env`. Only the `llm-gateway` container reads it, so provider keys never enter agent containers. `SELFHOSTED_LLM_URL` defaults to `http://ollama:11434` (the `local-llm` profile). The script also generates `BIFROST_ENCRYPTION_KEY`, a `BIFROST_ADMIN_PASSWORD` mirrored into `gateway_admin_password`, `VK_ORCHESTRATOR`, `VK_EXPERIMENTS` (evaluation scripts, no secret file) and, per component in `LLM_COMPONENTS`, a cloud VK plus a `_LOCAL` VK. Because the block is skipped once `gateway.env` exists, **regenerating LLM keys means removing `gateway.env`**. Alternatively, edit a `VK_*` value and its matching `llm_key_*` file together, then restart the gateway and the component.

### Tokens and the verification map

Each service and plugin gets its own random outbound token. Plugins also get an inbound token (the owner presents it when calling the plugin). The script then rebuilds `svc_tokens_verify.json` as `{"<caller>": "<sha256 of token>"}`. Services appear under their own name, plugins under `plugin:<id>` (read-only, query-service only). To onboard a plugin, add its id to `PLUGINS` in `gen-secrets.sh` and re-run. The new token pair appears, the verification map updates, and existing tokens stay untouched.

### Preflight: `deploy/check-env.sh`

`make up`, `make infra` and the e2e targets run `check-env.sh` first. It fails closed on:

- `OTEL_SDK_DISABLED=false` without `OTEL_EXPORTER_OTLP_ENDPOINT`;
- a CoreNLP mode other than `remote` or `local`, and in `remote` mode a missing credentials file, the `change-me` placeholder, or a URL that is neither `https://` nor `http://corenlp-provider:8080`;
- a missing or empty inbound token file of the stub or code plugin;
- a `SELFHOSTED_LLM_URL` that is neither `https://` nor exactly `http://ollama:11434`, or an empty `SELFHOSTED_LLM_KEY` when the URL is set.

## The dev overlay and `make infra`

[deploy/docker-compose.dev.yml](../../deploy/docker-compose.dev.yml) is for debugging and local test runs. It publishes Traverse's Bolt and HTTP ports (`127.0.0.1:7690`, `127.0.0.1:7691`) and NATS' client and monitoring ports (`127.0.0.1:4222`, `127.0.0.1:8222`). A published port cannot be served from an `internal: true` network, so the overlay also attaches `traverse` and `nats` to the `edge` network. `make infra` applies the overlay to start exactly `traverse`, `nats` and `llm-gateway`. The agents stay down.

## `make e2e`: the walking skeleton and the suites after it

`make e2e` runs the stack in strict replay mode from `tests/cassettes` (`SANDMAN_LLM_MODE=replay`, `SANDMAN_EXPERIMENT=walking-skeleton`), with the dev overlay and profiles `stubs` and `dashboard`. Then it runs `test_walking_skeleton.py`, `test_dashboard.py`, `test_console_graph.py`, `test_link_review_and_cause.py`, `test_change_impact.py`, `test_kg_migrate.py`, the replay-determinism test, `test_decision_impact.py` and `test_knowledge_declared.py`.

The walking skeleton ([tests/e2e/test_walking_skeleton.py](../../tests/e2e/test_walking_skeleton.py)) drives the chain through the **published edge port** (`SANDMAN_E2E_URL`, default `http://127.0.0.1:8080`). It skips itself unless `SANDMAN_E2E=1`. It first asserts `GET /readyz` answers on that URL. Each run creates its own project and users. Two operational facts matter:

- The admin account must change its bootstrap password on first use. The new password comes from `deploy/secrets/e2e_admin_password` (or `SANDMAN_E2E_ADMIN_NEW_PASSWORD`). **`make e2e` permanently changes the running stack's admin password**. Run it against a throwaway deployment.
- Replay needs no LLM account. The fixture is `tests/e2e/fixtures/mini/`.

## CI coverage

The `compose` job in [.github/workflows/ci.yml](../../.github/workflows/ci.yml) runs when `deploy/`, services, libs, contracts, config, tools, e2e tests or the workflow change. It copies `deploy/` to a temporary directory, runs `gen-secrets.sh` there, and validates `docker compose config -q` for no profiles, for `stubs` plus `obs`, for `dashboard` plus `resources`, for `corenlp-local`, and for the dev overlay. It then builds and starts the stack with `SANDMAN_CORENLP_MODE=local` (`--profile stubs --profile corenlp-local up -d --build --wait --wait-timeout 300`), dumps logs on failure and always tears down with `down -v`. A separate `e2e` job runs `make e2e` on manual dispatch and whenever compose-relevant paths change.

## Adding a plugged-in service

Plugged-in extractors and detectors (ADR-0012) are **external systems**. The reference file already contains `plugin-stubs` and `code-extractor-ardoco`. Other plugins go into a `docker-compose.override.yml` next to it, per the template comment in `deploy/docker-compose.yml`:

```yaml
code-extractor:
  image: <registry>/<code-extractor>@sha256:<digest>
  volumes: [artifact-store:/artifacts:ro]
  secrets: [svc_token_code-extractor, plugin_in_code-extractor]   # add the name to PLUGINS in gen-secrets.sh
  group_add: ["${SANDMAN_LOG_GID:-10001}"]                          # secrets are 0640 group SANDMAN_LOG_GID
  networks: [internal]                       # no egress; LLM calls only via llm-replay with the plugin's own VKs
```

<!-- openwiki: broken internal link [/openwiki/concepts/plugins.md] link "/openwiki/concepts/plugins.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
An LLM-using plugin also needs `vk-plugin-<id>` and `vk-plugin-<id>-local` entries in `deploy/gateway/config.json` and `VK_PLUGIN_<ID>*` values in `gateway.env` (see [Plugins](/openwiki/concepts/plugins.md) and [docs/plugins.md](../../docs/plugins.md)).

## Related pages

<!-- openwiki: broken internal link [/openwiki/architecture/system-overview.md] link "/openwiki/architecture/system-overview.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
- [System Overview](/openwiki/architecture/system-overview.md) — the component and transport view this stack instantiates
<!-- openwiki: broken internal link [/openwiki/operations/configuration.md] link "/openwiki/operations/configuration.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
- [Configuration and Environment Variables](/openwiki/operations/configuration.md) — the `SANDMAN_*` variables and `*_FILE` indirection the containers consume
<!-- openwiki: broken internal link [/openwiki/integrations/llm-gateway.md] link "/openwiki/integrations/llm-gateway.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
- [LLM Gateway](/openwiki/integrations/llm-gateway.md) — `gateway.env`, virtual keys, budgets and the admin plane behind the egress network
<!-- openwiki: broken internal link [/openwiki/testing/testing-and-ci.md] link "/openwiki/testing/testing-and-ci.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
- [Testing and CI](/openwiki/testing/testing-and-ci.md) — the CI jobs that validate and boot this stack
