---
type: integration
title: MCP server and agent skill
description: The read-only sandman-mcp server (14 tools, stdio or local streamable-http) that wraps the query-service REST API, how it authenticates and bounds results, the fixed code-query tools, and the skills/sandman agent skill.
tags: [mcp, agents, skill, query-service, rest, code-model, adr-0020]
verified:
  - by: openwiki/0.7.3
    at: 2026-11-15T13:04:40.428Z
sources:
  - id: openwiki-source-ead06002cd353faae7152157
    resource: repo://adr/0020-mcp-server-and-agent-skill.md
  - id: openwiki-source-0fea812c401dad85a7712821
    resource: repo://skills/sandman/SKILL.md
  - id: openwiki-source-9885c50038c0fc244d0d957c
    resource: repo://tools/mcp/src/sandman_mcp/__main__.py
  - id: openwiki-source-c1a7eb224aea53351278fddb
    resource: repo://tools/mcp/src/sandman_mcp/client.py
  - id: openwiki-source-8398b638b0c9307e7b3de54b
    resource: repo://tools/mcp/src/sandman_mcp/code.py
  - id: openwiki-source-4c586c5781bb0e1e5703833c
    resource: repo://tools/mcp/src/sandman_mcp/server.py
  - id: openwiki-source-c9acf5b346c44eb8ba49f369
    resource: repo://tools/mcp/tests/test_code.py
  - id: openwiki-source-c7fed3d3093391a97ced8982
    resource: repo://tools/mcp/tests/test_server.py
  - id: openwiki-source-38d14932bd57b1d053f3b875
    resource: repo://tools/mcp/tests/test_skill.py
generated: { by: "claude-code", at: "2026-11-15T13:04:40.428Z" }
---

# MCP server and agent skill

<!-- openwiki: broken internal link [/openwiki/services/query-service.md] link "/openwiki/services/query-service.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/concepts/cypher-guard.md] link "/openwiki/concepts/cypher-guard.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
Agents read SANDMAN through two pieces from ADR-0020: the MCP server `tools/mcp` (`sandman-mcp`) and the agent skill `skills/sandman`. The server adds no new service. It is a client of the REST API, so the [query service](/openwiki/services/query-service.md) stays the only place for token checks, project scope, the [Cypher guard](/openwiki/concepts/cypher-guard.md), `asOf` and rate limits. The server never connects to the graph database.

## Server

| Part | Behavior |
|---|---|
| Start | `sandman-mcp [--transport stdio\|streamable-http] [--port N]`. The default transport is `stdio`. `streamable-http` binds `127.0.0.1` only. The default port is 8000. |
| Configuration | `SANDMAN_TOKEN` is required. The process exits at start if it is missing or empty. `SANDMAN_URL` defaults to `http://127.0.0.1:8080` (the edge proxy). |
| Client | `sandman_mcp.client.Client` wraps `httpx` with the bearer token and a 120 s timeout. It offers only `get` and `post`. |
| Errors | An HTTP error becomes a tool error with the status and the `detail` or `title` of the problem document. A connection error reports only the exception type, so the result never carries the token or the URL details. |
| Size | `render` serializes each result as JSON and cuts it at 20 000 characters with a `truncated` note. |
| Library | The official `mcp` Python SDK (`FastMCP`). |

## Tools

All 14 tools are read-only. Each sends `GET`, or `POST` to `/v1/query/*`. Ingestions, workflows, link reviews, transitions and administration are not available as tools.

| Tool | REST call |
|---|---|
| `list_projects` | `GET /v1/projects` |
| `get_schema` | `GET /v1/schema` |
| `ask` | `POST /v1/query/nl` (strategy, mode, `as_of` or `as_of_revision`; both together are rejected before any request) |
| `run_cypher` | `POST /v1/query/cypher` |
| `list_trace_links` | `GET /v1/projects/{id}/export/tracelinks` (format json) |
| `list_inconsistencies`, `get_inconsistency` | `GET /v1/projects/{id}/inconsistencies`, `GET /v1/inconsistencies/{id}` |
| `get_element` | `GET /v1/projects/{id}/trace-view/elements/{element}` |
| `get_ingestion_impact` | `GET /v1/projects/{id}/ingestions/{ingestion}/impact` |
| `list_workflows`, `get_workflow` | `GET /v1/projects/{id}/workflows`, `GET /v1/workflows/{id}` |
| `search_code`, `get_code_element`, `code_overview` | `POST /v1/query/cypher` with fixed queries |

<!-- openwiki: broken internal link [/openwiki/concepts/query-strategies.md] link "/openwiki/concepts/query-strategies.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
`ask` and `run_cypher` work in one project. Strategies and `asOf` follow [Query strategies](/openwiki/concepts/query-strategies.md).

## Code tools

The three code tools need no Cypher from the agent. `tools/mcp/src/sandman_mcp/code.py` holds three fixed, parameterized queries. They read current elements only: every pattern is anchored with `projectId` and goes through `CURRENT_VERSION` then `HAS_ELEMENT` to `CodeUnit` nodes.

- `search_code` matches a lower-case part of `name` or `qualifiedName` and an optional `kind` (file, package, type, method).
- `get_code_element` returns summary, text cut at 2000 characters, parent, children, `DEPENDS_ON` neighbours in both directions, and active trace links as source and as target. Each list holds at most `limit` entries.
- `code_overview` returns one row per code artifact with path, format, element counts per kind, and `untraced` (elements without an active trace link).

`limit` must be 1 to 200 (default 50). Out-of-range values fail before any request. No query returns embeddings or whole nodes.

## Skill

`skills/sandman/SKILL.md` tells an agent how to check the setup, choose a path and answer questions. It prefers the MCP tools. If no MCP tools exist, it uses `curl` with `SANDMAN_URL` and `SANDMAN_TOKEN` (see `references/rest-api.md`). `references/mcp-tools.md` and `references/graph-model.md` hold the tool list and the graph model for Cypher.

Rules in the skill:

- The skill never prints, stores or echoes the token. It uses `$SANDMAN_TOKEN` in commands.
- The skill uses bearer-token calls only. It does not call the console `login` or `logout`.
- Cypher is read-only and anchored to the project. The agent reads current data and sets a small `limit`.
- The skill lists every state-changing operation (ingestions, workflows, link reviews, transitions, suggestions, tokens, users, projects, members). The agent must ask the user and wait for a clear yes before each call. Only the REST path can change state.

## Tests

Tests in `tools/mcp/tests` pin the behavior:

- `test_server.py` calls every tool through an in-memory MCP session on a mock transport. It checks the requests, that only `GET` and query `POST` calls occur, truncation, error mapping, limit validation, and that no code request asks for embeddings.
- `test_code.py` runs every code query through `sandman_query.guard`. It checks the project anchor and the absence of embeddings.
- `test_client.py` and `test_main.py` check headers, error text, and the missing-token exit.
- `test_skill.py` checks the front matter, the size of `SKILL.md`, that the references list every tool and every REST operation, that examples use environment variables, and that no literal token appears.

<!-- openwiki: broken internal link [/openwiki/services/query-service.md] link "/openwiki/services/query-service.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/concepts/query-strategies.md] link "/openwiki/concepts/query-strategies.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/concepts/cypher-guard.md] link "/openwiki/concepts/cypher-guard.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/concepts/auth-and-roles.md] link "/openwiki/concepts/auth-and-roles.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/integrations/cli.md] link "/openwiki/integrations/cli.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
Related pages: [Query service](/openwiki/services/query-service.md), [Query strategies](/openwiki/concepts/query-strategies.md), [Cypher guard](/openwiki/concepts/cypher-guard.md), [Auth and roles](/openwiki/concepts/auth-and-roles.md), [SANDMAN CLI](/openwiki/integrations/cli.md).
