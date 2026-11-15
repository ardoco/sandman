---
type: service
title: Dashboard
description: The admin system overview in services/dashboard (FastAPI, Jinja2, htmx). It covers who may use it, its pages, data sources, the two admin writes, alerts, history sampling, session security and tests (ADR-0016).
tags: [dashboard, admin, fastapi, monitoring, alerts, adr-0016]
verified:
  - by: openwiki/0.7.3
    at: 2026-11-15T13:04:40.428Z
sources:
  - id: openwiki-source-3660ce0b8ec17d013eb96a85
    resource: repo://adr/0016-system-overview-dashboard.md
  - id: openwiki-source-d29a3a3b58a9ef594e8a9e3d
    resource: repo://services/dashboard/src/sandman_dashboard/alerts.py
  - id: openwiki-source-270eee5c696d09c1b63d3e6a
    resource: repo://services/dashboard/src/sandman_dashboard/app.py
  - id: openwiki-source-9adaf237e644c2d4161c9103
    resource: repo://services/dashboard/src/sandman_dashboard/graph.py
  - id: openwiki-source-7a8a012b79e0d5049f46f439
    resource: repo://services/dashboard/src/sandman_dashboard/insights.py
  - id: openwiki-source-9f8885d8e375fba2efcda88b
    resource: repo://services/dashboard/src/sandman_dashboard/ops.py
  - id: openwiki-source-b56180f2e59849d742b2ac75
    resource: repo://services/dashboard/src/sandman_dashboard/sampler.py
generated: { by: "claude-code", at: "2026-11-15T13:04:40.428Z" }
---

# Dashboard

<!-- openwiki: broken internal link [/openwiki/services/query-service.md] link "/openwiki/services/query-service.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/operations/observability.md] link "/openwiki/operations/observability.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/operations/deployment.md] link "/openwiki/operations/deployment.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
`services/dashboard` is the operator overview from ADR-0016. It is a separate FastAPI service with server-rendered Jinja2 pages, htmx fragments and vendored Cytoscape.js and uPlot (no build chain). It is not part of the [query service](/openwiki/services/query-service.md), so it keeps working when that service or an agent is down. Compose runs it in profile `dashboard`. The edge proxy publishes it on `127.0.0.1:8090`. The [Observability](/openwiki/operations/observability.md) page covers the signals it reads, and [Deployment](/openwiki/operations/deployment.md) covers the profile.

## Access

<!-- openwiki: broken internal link [/openwiki/concepts/auth-and-roles.md] link "/openwiki/concepts/auth-and-roles.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
Only global admins use the dashboard. It has its own login with the secret `dashboard_admin_password` and server-side sessions (`SessionStore`, SQLite). The session cookie is `HttpOnly` and `SameSite=Strict`. Every state-changing request checks a CSRF token: a form field, or the `x-csrf-token` header for the Cypher API. The login form has its own CSRF cookie. Responses carry the CSP `default-src 'self'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'` and `X-Frame-Options: DENY`. `ProxyHeaders` takes the client address from `X-Forwarded-For` only if the TCP peer is a trusted proxy (resolved by name). See [Auth and roles](/openwiki/concepts/auth-and-roles.md).

The dashboard needs only the knowledge graph (Traverse) and NATS to start. It does not depend on agents or the query service.

## Pages

| Page | Content |
|---|---|
| `/` | Service table (health, working or idle, active tasks, last activity) and active alerts, refreshed by fragments |
| `/projects`, `/projects/{id}` | Project statistics from the graph and workflow progress |
| `/workflows`, `/workflows/{id}` | Workflow monitor from the orchestrator API, with cancel |
| `/events`, `/events/{seq}` | Event viewer on NATS, dead events with replay |
| `/gateway` | LLM gateway usage and budgets |
| `/graph` | Cytoscape graph view with search, expand, path and a Cypher box |
| `/traceview` | Read-only trace viewer (reuses `sandman_query.traceview`) |
| `/classification` | Review of stored classification verdicts as a folded tree, and a stateless rule and block generator |
| `/experiments` | Details of the `llm-replay` service |
| `/history`, `/resources` | Sampled history and container resources |

## Data sources

| Source | Use |
|---|---|
<!-- openwiki: broken internal link [/openwiki/operations/observability.md] link "/openwiki/operations/observability.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
| `/readyz` and `/v1/status` of each target in `SANDMAN_TARGETS` | Health and activity (the poller). See [Observability](/openwiki/operations/observability.md). |
<!-- openwiki: broken internal link [/openwiki/concepts/cypher-guard.md] link "/openwiki/concepts/cypher-guard.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
| Traverse | Graph reads in read transactions behind the [Cypher guard](/openwiki/concepts/cypher-guard.md), and its HTTP health (nodes, edges, memory) |
| NATS monitoring (`/jsz`) and an ephemeral ordered consumer | Stream state and the event viewer |
| Orchestrator REST API | Workflows, dead events |
| Gateway `/metrics` (Prometheus text, own parser) and management API | Requests, tokens, cost, errors, latency and budgets, with the gateway admin credentials |
| cAdvisor (profile `resources`) | Container memory and CPU, mapped by the Compose service label |
| Own SQLite database | Sessions and history samples |

The graph view and the Cypher box use `sandman_agent.graphview.GraphService` with the query-service guard. A Cypher statement has at most 20 000 characters, and a write attempt fails.

## Writes

Read access is the rule. Only two actions change state, and both go through the orchestrator API: cancel a workflow and replay a dead event. Both check CSRF and write an `admin action` audit log line with the action, the target and the upstream status. If the orchestrator is not reachable, the page shows "orchestrator unreachable".

## Alerts

The log is the only alert channel. After each poll, the alert evaluator checks the cached data and writes one log line for each state change. State stays in memory, so a condition that still holds after a restart is raised again. The rules are:

- a service is down for 30 s;
- a gateway budget reaches its warning level (80%);
- dead events exist;
- Traverse memory use is above 80%;
- a workflow failed in the last 24 hours.

## History

`Sampler` writes health, activity and LLM usage into SQLite every 30 s and keeps 14 days. The pages `/history` and `/api/history` offer the ranges 1h, 24h and 14d. Migrations are in `migrations/001_init.sql` and `002_samples.sql`.

## Tests

`services/dashboard/tests` covers the areas: `test_auth` (login, CSRF, sessions), `test_pages`, `test_poller`, `test_alerts`, `test_sampler` and `test_history`, `test_gateway`, `test_resources`, `test_workflows` and `test_orchestrator_integration`, `test_events`, `test_projects`, `test_classification`, `test_traverse` and `test_experiments`. Fakes are in `dash_fakes.py`.

<!-- openwiki: broken internal link [/openwiki/operations/observability.md] link "/openwiki/operations/observability.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/services/orchestrator.md] link "/openwiki/services/orchestrator.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/integrations/llm-gateway.md] link "/openwiki/integrations/llm-gateway.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/concepts/event-bus.md] link "/openwiki/concepts/event-bus.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/architecture/knowledge-graph.md] link "/openwiki/architecture/knowledge-graph.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
Related pages: [Observability](/openwiki/operations/observability.md), [Orchestrator](/openwiki/services/orchestrator.md), [LLM gateway](/openwiki/integrations/llm-gateway.md), [Event bus](/openwiki/concepts/event-bus.md), [Knowledge graph](/openwiki/architecture/knowledge-graph.md).
