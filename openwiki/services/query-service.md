---
type: service
title: Query Service
description: SANDMAN's only user entry point — the bearer-token REST API with per-operation minimum roles from the OpenAPI contract, the server-rendered console on session cookie sandman_session with CSRF and forced password change, the SQLite user store (Argon2id, tokens, sessions), trusted forwarding of owner operations with X-Sandman-Actor/X-Sandman-Roles, and the CSV exports.
tags: [query-service, rest-api, console, security, authorization, sqlite, argon2id, sessions, csrf, trusted-forwarding, exports, fastapi]
sources:
  - id: openwiki-source-35182ee8f64d31aff02523fa
    resource: repo://adr/0011-inconsistency-console.md
  - id: openwiki-source-4da1ab3f4798b618c249e97e
    resource: repo://config/query/intents.yaml
  - id: openwiki-source-2f1f2b2f4828c37359014701
    resource: repo://config/query/strategies.yaml
  - id: openwiki-source-347cd1bc79ebcafdfaf73fed
    resource: repo://contracts/openapi/query-service.yaml
  - id: openwiki-source-39b446fb18e7ddf4812ef534
    resource: repo://deploy/docker-compose.yml
  - id: openwiki-source-bfaf1c3841bd3549fa1c83bb
    resource: repo://services/query-service/src/sandman_query/app.py
  - id: openwiki-source-4668cf21e6f05c0f5bdf50f4
    resource: repo://services/query-service/src/sandman_query/asof.py
  - id: openwiki-source-7e0629d0109d19bda8129731
    resource: repo://services/query-service/src/sandman_query/auth.py
  - id: openwiki-source-f14c1493649db043ba70fcc0
    resource: repo://services/query-service/src/sandman_query/console.py
  - id: openwiki-source-5fabac280b99cd9ce90ebe19
    resource: repo://services/query-service/src/sandman_query/forward.py
  - id: openwiki-source-381f3e29aea34d01121b1ba6
    resource: repo://services/query-service/src/sandman_query/guard.py
  - id: openwiki-source-36a212761673ad293c38155f
    resource: repo://services/query-service/src/sandman_query/impact.py
  - id: openwiki-source-83ec56ee1ec8adf43162399d
    resource: repo://services/query-service/src/sandman_query/migrations/001_init.sql
  - id: openwiki-source-efe2e4cff10362606ea383c9
    resource: repo://services/query-service/src/sandman_query/migrations/002_suggestions.sql
  - id: openwiki-source-b507d63a7ae28ffb3e65531c
    resource: repo://services/query-service/src/sandman_query/nl.py
  - id: openwiki-source-315a45623f5b5671a76979fd
    resource: repo://services/query-service/src/sandman_query/query.py
  - id: openwiki-source-a4f0afe9a5f104f52641f682
    resource: repo://services/query-service/src/sandman_query/reader.py
  - id: openwiki-source-73e3d9bf65ee9492cb7af7da
    resource: repo://services/query-service/src/sandman_query/service.py
  - id: openwiki-source-68bcf44102c7c839fd093ae5
    resource: repo://services/query-service/src/sandman_query/store.py
  - id: openwiki-source-2be999dd51ac7074837d757f
    resource: repo://services/query-service/src/sandman_query/suggest.py
  - id: openwiki-source-9a015d94e54302af2a06d1bf
    resource: repo://services/query-service/src/sandman_query/synthesis.py
  - id: openwiki-source-45503082591f50847eded8cc
    resource: repo://services/query-service/src/sandman_query/templates/base.html
  - id: openwiki-source-24a8a9b35d3d57799aa012f5
    resource: repo://services/query-service/src/sandman_query/traceview.py
  - id: openwiki-source-ca2eca3a61dab79ac5fed349
    resource: repo://services/query-service/tests/test_api.py
  - id: openwiki-source-7969a331644c6b43423ce961
    resource: repo://services/query-service/tests/test_authz.py
  - id: openwiki-source-13dd3ade1b6f5cd3a036dfbf
    resource: repo://services/query-service/tests/test_console.py
  - id: openwiki-source-d6b665c505982b890c938d0b
    resource: repo://services/query-service/tests/test_query.py
generated: { by: "claude-code", at: "2026-11-15T13:04:40.428Z" }
verified:
  - by: openwiki/0.7.3
    at: 2026-11-15T13:04:40.428Z
---

# Query Service

<!-- openwiki: broken internal link [/openwiki/services/extraction-agent.md] link "/openwiki/services/extraction-agent.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/services/inconsistency-agent.md] link "/openwiki/services/inconsistency-agent.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/services/orchestrator.md] link "/openwiki/services/orchestrator.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/services/tlr-agent.md] link "/openwiki/services/tlr-agent.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
The **query-service** (`services/query-service`, Python 3.13, FastAPI, port 8000) is the single front door for humans and machines. A user manages the account and tokens, administers users and project memberships, uploads snapshots, triages inconsistencies, reviews trace links, triggers workflows, queries the knowledge graph and exports results through it. The two surfaces are the REST API (`/v1/*`, bearer tokens only) and the server-rendered console (`/console/*`, session cookie). The [extraction agent](/openwiki/services/extraction-agent.md), the [inconsistency agent](/openwiki/services/inconsistency-agent.md), the [orchestrator](/openwiki/services/orchestrator.md) and the [TLR agent](/openwiki/services/tlr-agent.md) are never user-facing. The query-service is the policy decision point (ADR-0013, option A): it authenticates the caller, checks the minimum role of the operation, and forwards the operation with its own service token plus the actor identity.

<!-- openwiki: broken internal link [/openwiki/integrations/mcp-server-and-skill.md] link "/openwiki/integrations/mcp-server-and-skill.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/integrations/cli.md] link "/openwiki/integrations/cli.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
The edge proxy publishes `127.0.0.1:8080` and forwards to `query-service:8000`. The service itself stays on the internal Docker network. The OpenAPI contract `contracts/openapi/query-service.yaml` is authoritative. The app disables `docs_url`, `redoc_url` and `openapi_url`, so no generated spec exists. Every operation declares its minimum role as `x-sandman-min-role`, and the service loads these roles at start. The [MCP server and skill](/openwiki/integrations/mcp-server-and-skill.md) and the [CLI](/openwiki/integrations/cli.md) are machine clients of this API.

| Responsibility | Module in `src/sandman_query/` |
|---|---|
| REST routes, health, status, error mapping, ASGI middleware | `app.py` |
| Console routes, CSRF, upload and ask pages | `console.py` |
| Console graph explorer routes (session and project role required) | `graph_console.py` |
| Shared state: authentication, login, owner forwarding, evidence, suggestions, workflows | `service.py` |
| Principals, roles, `authorize`, login rate limiter, plugin grants | `auth.py` |
| Owner HTTP clients, actor header, `relay`, problem responses | `forward.py` |
| SQLite user store | `store.py` |
| Guarded queries, intents, exports | `query.py` |
| Read-only graph access | `reader.py` |
| Cypher scope guard | `guard.py` |
| Natural-language strategies: dispatch, `cypher`, `auto`, `graphrag`, `explore` | `nl.py`, `strategies/` |
| Answer synthesis with citations | `synthesis.py` |
| Time-aware queries (`asOf`) | `asof.py` |
| Ingestion impact, trace viewer data | `impact.py`, `traceview.py` |
| Resolution suggestions | `suggest.py` |

ADR-0011 (option C) puts the console in this service: FastAPI and Jinja2 with autoescape, vendored htmx, no own JavaScript. The consequence is no build chain and role checks in one place, but console releases follow the service releases.

## Entry points and configuration

`build(env)` reads the shared `SANDMAN_*` settings (`service_token` is always required, `kg_uri` unless a test reader is injected) and these service variables:

| Variable | Meaning |
|---|---|
| `SANDMAN_USER_DB` | SQLite path of the user store. Default `/data/users.db`. |
| `SANDMAN_ADMIN_PASSWORD_FILE` | Bootstrap password. The user `admin` is created only if the store has no user. It has the global role `admin` and must change the password. |
| `SANDMAN_COOKIE_SECURE` | `true` sets `Secure` on the session and login cookies. |
| `SANDMAN_EXTRACTION_URL`, `SANDMAN_INCONSISTENCY_URL`, `SANDMAN_ORCHESTRATOR_URL`, `SANDMAN_TLR_URL` | Owner base URLs. An unset owner gets `http://unconfigured.invalid`, so calls fail with 503. |

Compose also sets `SANDMAN_SESSION_SECRET_FILE`. The query-service does not read it: sessions are opaque rows in SQLite. The service loads these files from the config directory at start:

| File | Content |
|---|---|
| `config/query/plugins.yaml` | Projects each plugin may read |
| `config/query/intents.yaml` | Regex intents of the `cypher` strategy (five). Each template must pass the guard, or the start fails. |
| `config/query/strategies.yaml` | Strategy switches and limits, `classifierThreshold`, `suggestions.enabled` |
| `config/query/examples.yaml` | Few-shot examples of the `cypher` strategy (only entries not marked `split: test`) |

<!-- openwiki: broken internal link [/openwiki/concepts/query-strategies.md] link "/openwiki/concepts/query-strategies.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/integrations/llm-gateway.md] link "/openwiki/integrations/llm-gateway.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/architecture/knowledge-graph.md] link "/openwiki/architecture/knowledge-graph.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
See [Query strategies](/openwiki/concepts/query-strategies.md). The LLM route table comes from `SANDMAN_LLM_MODELS_FILE` and the gateway settings (see [LLM gateway](/openwiki/integrations/llm-gateway.md)). Without them, only intents answer natural-language questions. Run with `uvicorn --factory sandman_query.app:build` or `python -m sandman_query`. The lifespan sets up logging and closes the owner clients, the graph reader and the SQLite connection at shutdown. The knowledge graph is Traverse. See [Knowledge graph](/openwiki/architecture/knowledge-graph.md).

## Authentication

`Service.authenticate` resolves the `Authorization: Bearer` header to a `Principal`:

1. A missing or non-bearer header gives 401 with `WWW-Authenticate: Bearer`.
2. The shared service-token verifier runs first. A hit is a `service` principal, or a `plugin` principal (`plugin:<id>`) if the caller name has the prefix `plugin:`. Plugin grants come from `config/query/plugins.yaml`.
3. Otherwise the token is a personal API token from the user store (sha256 of the secret, not expired, user enabled). If the user must change the password, the answer is 403 "password change required". The principal carries the optional `projectId` scope and `maxRole` cap of the token.

<!-- openwiki: broken internal link [/openwiki/integrations/desktop-app.md] link "/openwiki/integrations/desktop-app.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
The session cookie is never read by `/v1/*`. `POST /v1/auth/login` sets it, and `POST /v1/auth/logout` revokes it. All other routes use the bearer header only. `POST /v1/auth/login-token` checks the password and returns a new personal token (`name` default `desktop`, optional project scope, role cap and expiry of at most 365 days). The [desktop app](/openwiki/integrations/desktop-app.md) uses it.

<!-- openwiki: broken internal link [/openwiki/concepts/auth-and-roles.md] link "/openwiki/concepts/auth-and-roles.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
Login is rate-limited in memory: five failures per username or per client address within 15 minutes give 429 with `Retry-After: 900`. Password checks run in a thread. See [Auth and roles](/openwiki/concepts/auth-and-roles.md).

## Authorization

`auth.authorize` takes the minimum role from the contract and the caller kind:

- A plugin may run only `queryCypher` and `getSchema`.
- A service may only read. It cannot run the account operations or any operation above `viewer`.
- An admin operation needs an unrestricted admin (global admin, token with no project and no role cap).
- For a project operation, the effective level is the lower of the membership and the token cap. A project the caller cannot read gives 404. A too low role gives 403.

Every route calls `svc.check(who, op, projectId)`. For operations addressed by object id (`getInconsistency`, `transitionInconsistency`, `getWorkflow`, `decideWorkflowApproval`) the service first reads the object from the owner. It then checks the role against the `projectId` of the owner. A hidden object gives 404, and the mutation is not forwarded. `POST /v1/query/cypher` without `projectId` needs an unrestricted admin. Restricted tokens get 403 on `POST /v1/auth/tokens` and `DELETE /v1/auth/tokens/{tokenId}`.

## Route inventory

Roles are `x-sandman-min-role` of the contract. Console routes are not part of the contract.

| Area | Operations | Minimum role |
|---|---|---|
| Health | `GET /healthz`, `GET /readyz` | none |
| Status | `GET /v1/status` | unrestricted admin or service |
| Auth | `login`, `loginToken`, `logout` | none (password or cookie) |
| Account | `me`, `listTokens`, `createToken`, `revokeToken` | authenticated, user principals only |
| Admin | `listUsers`, `createUser`, `updateUser`, `putProject`, `putMember`, `deleteMember` | admin |
| Projects | `listProjects` | authenticated |
| Ingestions | `checkIngestion`, `createIngestion` | maintainer |
| Ingestion impact | `getIngestionImpact` | viewer |
| Inconsistencies | `listInconsistencies`, `getInconsistency` | viewer |
| | `transitionInconsistency`, `createSuggestion` | triager |
| | `listSuggestions` | viewer |
| Trace links | `reviewTraceLink` | triager |
| Workflows | `listWorkflows`, `getWorkflow` | viewer |
| | `createWorkflow`, `createRequest`, `decideWorkflowApproval` | maintainer |
| Query | `getSchema`, `queryCypher`, `queryNl` | viewer |
| Trace viewer | `GET /v1/projects/{projectId}/trace-view`, `.../trace-view/elements/{elementId}` | project role |
| Exports | `exportTraceLinks`, `exportInconsistencies` | viewer |

`GET /v1/projects` joins the two databases. The project list comes from the knowledge graph. A project stays in the list only if `Principal.level(project)` is not zero, and the answer shows the effective role. `readyz` runs `RETURN 1` on the graph and a ping on the SQLite store, and answers 503 if one fails.

## Forwarding to owners

`Owners.call` builds every header it sends: the query-service token and, for user principals only, `x-sandman-actor: user:<name>`. Nothing from the user request is copied. Roles are no longer sent. Each owner checks the actor header only from the caller `query-service`. A service or plugin principal has no actor, so its calls carry the token alone. One lazy `httpx.AsyncClient` exists per owner (timeout 600 s).

```mermaid
sequenceDiagram
    participant U as User with personal token
    participant Q as query-service
    participant I as inconsistency-agent
    U->>Q: POST transition, Bearer personal token
    Q->>Q: authenticate, build the user Principal
    Q->>I: GET detail with the service token
    I-->>Q: detail with projectId
    Q->>Q: authorize triager on that project, 404 if unreadable
    Q->>I: POST transition with x-sandman-actor
    I-->>Q: updated detail
    Q-->>U: relayed detail
```

Figure: the two-step transition. Fetch to learn the project, authorize, then forward with the actor.

- `relay` passes the owner status and body through. A 401 of the owner becomes 503 "owner rejected the query-service token".
- `Service.forward` turns an unreachable owner into 503 `<owner> unavailable: <ExceptionType>`.

| Operation | Owner call | Note |
|---|---|---|
| `putProject` | extraction-agent `PUT /v1/projects/{id}` | JSON relayed |
| `checkIngestion` | extraction-agent `POST .../ingestions/check` | manifest relayed |
| `createIngestion` | extraction-agent `POST .../ingestions` | needs `multipart/form-data` (else 400). The body is streamed and never buffered. |
| Inconsistency operations | inconsistency-agent | list forwards only the known filter parameters |
| `createWorkflow` | orchestrator `POST /v1/workflows` | the service sets `projectId` in the body. The types are `full`, `extract`, `tlr`, `detect`. |
| `createRequest` | orchestrator `POST /v1/requests` | free text for the LLM planner. The planner is off by default, so this gives 501 then. |
| `decideWorkflowApproval` | orchestrator `POST /v1/workflows/{id}/approval` | The orchestrator accepts the decision only from a user actor. |
| `listWorkflows`, `getWorkflow` | orchestrator | list forwards `status`, `limit`, `cursor` |

## Inconsistency evidence, review and suggestions

- The detail of an inconsistency carries evidence that the service reads from the graph: the detected and current state of the involved elements, up to 30 trace links, the runs and the revisions. Every statement is anchored to the project. If the graph read fails, the detail is returned without evidence.
- `reviewTraceLink` confirms or rejects a trace link. The service forwards the review to the TLR agent.
- `createSuggestion` is off by default (`suggestions.enabled` in `strategies.yaml`, else 501). It accepts only open inconsistencies of severity warning or error (409 or 422 otherwise). The LLM returns at most five suggestions and five questions, each citing evidence ids. The result is advice only. The service records it in the `suggestions` table with the actor, the route, the model and a prompt hash. It writes nothing to the graph and changes no status.

## Queries

<!-- openwiki: broken internal link [/openwiki/concepts/cypher-guard.md] link "/openwiki/concepts/cypher-guard.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
All graph reads use one path: `Runner`, then the [Cypher guard](/openwiki/concepts/cypher-guard.md), then `Reader`, then a scope check of the result. `Reader` runs every statement in a driver read transaction with a timeout, so a write fails even if the guard is bypassed.

- `POST /v1/query/cypher` binds `$projectId` itself and rejects the caller parameters `projectId`, `cypher` and `timeout`. It adds `LIMIT {limit+1}` if the statement has none, and sets `truncated` if more rows exist. Defaults: limit 200 (at most 1000), timeout 10 s (at most 30 s). Users and plugins get a lower timeout cap than services. A memory-limit error of the graph database gives 422.
<!-- openwiki: broken internal link [/openwiki/concepts/query-strategies.md] link "/openwiki/concepts/query-strategies.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
- `POST /v1/query/nl` takes `question`, `strategy` (`auto`, `cypher`, `graphrag`, `explore`), `mode` (`answer`, `cypher-only`), `execute`, `asOf` and `asOfRevision`. A strategy that is disabled gives 501. The strategies and their limits are on [Query strategies](/openwiki/concepts/query-strategies.md).
- If rows exist and an LLM is available, `synthesis.py` adds a short answer. Only ids of the returned rows may be cited. If the synthesis fails, the rows are returned with a warning.
- `asOf` and `asOfRevision` read the artifact versions that were current after one ingestion. The result carries a warning that the answer is historical. The `cypher` strategy rejects statements that cannot read versions.
- `GET /v1/schema` returns `contracts/kg/schema.yaml`. The prompt of the `cypher` strategy is generated from the same file.
- `getIngestionImpact` returns the changed elements of one ingestion and the elements of other artifacts that they affect (depth 1 to 4, limit up to 1000). `trace-view` returns current elements, active links and findings of one project (at most 5000 elements and 5000 links).

## Exports

Exports read the graph directly with fixed statements.

- `GET /v1/projects/{projectId}/export/tracelinks` returns active trace links between current artifact versions. Filters: `approach`, `minConfidence`, `includeRejected`. The default format is CSV. `format=json` drops empty fields.
- `GET /v1/projects/{projectId}/export/inconsistencies` returns the inconsistency details. The default format is JSON. CSV has one row per inconsistency.

<!-- openwiki: broken internal link [/openwiki/concepts/inconsistency-lifecycle.md] link "/openwiki/concepts/inconsistency-lifecycle.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
The mirrored `allowedTransitions` come from the lifecycle table in `query.py` (see [Inconsistency lifecycle](/openwiki/concepts/inconsistency-lifecycle.md)). Errors are `application/problem+json` for API paths. The console has its own error page. A validation error gives 400 with an `errors` list.

## Console

`build_router` mounts the console under `/console` with Jinja2 autoescape. The ASGI middleware adds `content-security-policy: default-src 'self'` to `/console` and `/static`. It counts in-flight requests for `/v1/status`, except on `/healthz`, `/readyz` and `/v1/status`.

- **Sessions and CSRF.** Every page resolves a session from the `sandman_session` cookie. No session gives a redirect to `/console/login`. Every form POST needs a CSRF token that matches the session. The login form uses the cookie `sandman_login_csrf`. Cookies are `HttpOnly` and `SameSite=Strict`, and `Secure` if configured. Logout deletes the session row.
- **Forced password change.** A user who must change the password sees only `/console/password` and logout. The new password has at least 12 characters. The change revokes the sessions.
- **Projects page.** It shows counts, the new-since-last-visit badge and the last workflow state. If an owner is down, the page still renders and the workflow column shows "unavailable".
- **Pages.** Projects, inconsistency list (filter, sort, owner cursor), inconsistency detail with evidence and transition form, suggestions, trace link list and review, upload, ask, workflows, impact of an ingestion, graph explorer, own tokens and admin.
- **Last visits.** The `last_visits` table stores per user and project the time of the last visit. It drives the new-since badge.
- **Upload.** The only place where the service reads user content. It streams a zip or tar archive and rejects links, non-regular files, absolute paths, `..` segments, duplicates and more than 20 000 entries. It computes sha256 per file, builds the manifest and sends manifest and archive to the extraction-agent.
- **Graph explorer.** `graph_console.py` offers JSON routes (start, expand, path, query) over the shared graph service. User statements pass the scoped guard. `Run` and `Ingestion` nodes stay hidden for non-admin users.

## User store

`UserStore` is one SQLite connection. Migrations are the sorted `migrations/*.sql` files, and `PRAGMA user_version` tracks the state.

| Table | Content |
|---|---|
| `users` | username, Argon2id hash, global roles, disabled, must-change flag |
| `memberships` | role (`viewer`, `triager`, `maintainer`) per project and user |
| `tokens` | sha256 of the secret, optional project scope, optional role cap, expiry, last use |
| `sessions` | sha256 of the session id, CSRF token, expiry, last seen |
| `last_visits` | last visit per user and project |
| `suggestions` | recorded advice (migration `002_suggestions.sql`) |

- Personal tokens start with `sdm_`. Only the sha256 is stored. `find_token` accepts only unexpired tokens of enabled users.
- A session lives 12 hours at most and ends after 2 idle hours.
- Disabling a user or changing the password deletes the sessions of the user. A reset by another admin sets the must-change flag.
- A user created by an admin must change the password at the first login.

## Extension points

- **New API operation.** Declare it in `contracts/openapi/query-service.yaml` with `x-sandman-min-role`. Add the route in `app.py`. `test_authz.py` checks that the matrix covers exactly the declared operations.
- **Plugin read access.** Edit `config/query/plugins.yaml`.
- **New intent or example.** Edit `config/query/intents.yaml` or `examples.yaml`.
<!-- openwiki: broken internal link [/openwiki/concepts/query-strategies.md] link "/openwiki/concepts/query-strategies.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
- **New strategy.** Register a function in `NlService.strategies` and add its switch to `strategies.yaml` (see [Query strategies](/openwiki/concepts/query-strategies.md)).
- **New user-store schema.** Add `NNN_*.sql` to `migrations/`.

## Tests

`services/query-service/tests` covers these areas:

- `test_api.py`: cookie flags, rate limit, token lifecycle, admin operations, forwarding contract (forged headers never reach an owner, hidden objects give 404, owner errors map to 409 or 503).
- `test_authz.py`: the full operation and caller matrix.
- `test_auth_unit.py`: principal levels and the rate limiter.
- `test_console.py`, `test_console_graph.py`, `test_console_graph_traverse.py`: CSP, cookies, CSRF, forced password change, upload rules, graph explorer.
- `test_query.py`: binding, limits, reserved parameters, plugin grants, intents, exports, status.
- `test_auto.py`, `test_graphrag.py`, `test_synthesis.py`, `test_asof.py`: the strategies and answer synthesis.
- `test_guard.py`, `test_traverse.py`, `test_impact*.py`, `test_traceview*.py`, `test_evidence.py`, `test_suggest.py`, `test_import.py`: guard, real graph reads, impact, trace view, evidence, suggestions.
- `security/`: the guard corpus, project isolation on the real graph, the `explore` strategy and the query path.

The e2e walking skeleton in `tests/e2e/test_walking_skeleton.py` drives the stack through the edge proxy.

<!-- openwiki: broken internal link [/openwiki/concepts/auth-and-roles.md] link "/openwiki/concepts/auth-and-roles.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/concepts/cypher-guard.md] link "/openwiki/concepts/cypher-guard.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/concepts/query-strategies.md] link "/openwiki/concepts/query-strategies.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/services/inconsistency-agent.md] link "/openwiki/services/inconsistency-agent.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/services/orchestrator.md] link "/openwiki/services/orchestrator.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/integrations/cli.md] link "/openwiki/integrations/cli.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/integrations/mcp-server-and-skill.md] link "/openwiki/integrations/mcp-server-and-skill.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
Related pages: [Auth and roles](/openwiki/concepts/auth-and-roles.md), [Cypher guard](/openwiki/concepts/cypher-guard.md), [Query strategies](/openwiki/concepts/query-strategies.md), [Inconsistency agent](/openwiki/services/inconsistency-agent.md), [Orchestrator](/openwiki/services/orchestrator.md), [CLI](/openwiki/integrations/cli.md), [MCP server and skill](/openwiki/integrations/mcp-server-and-skill.md).
