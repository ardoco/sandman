# MCP server: tools for agents on the knowledge graph and the query engine

Milestone: agent access · Effort M · Depends on: none (query-service REST API exists)

Status: done (2026-11-15)

## Context

Agents can read SANDMAN only through raw REST calls. The query-service offers the data (`/v1/query/nl`, `/v1/query/cypher`, `/v1/schema`, exports, trace view, impact). An agent needs tool definitions, bounded outputs and clear errors. The Model Context Protocol (MCP) gives this.

## Goal

An MCP client (Claude Code, Claude Desktop) starts `sandman-mcp` and gets read-only tools for projects, schema, questions, Cypher, trace links, inconsistencies and workflow state.

## Decisions

| # | Question | Decision |
|---|----------|----------|
| 1 | Where | New workspace package `tools/mcp` (`sandman-mcp`, module `sandman_mcp`). It is a client of the REST API. It does not touch Traverse. |
| 2 | Why a client | Authentication, project scope, Cypher guard, `asOf` and rate limits stay in one place: the query-service. |
| 3 | Library | Official `mcp` Python SDK (`FastMCP`) and `httpx` (already used by the CLI). |
| 4 | Transport | `stdio` default. `--transport streamable-http` binds `127.0.0.1` only. |
| 5 | Auth | `SANDMAN_TOKEN` (bearer token) and `SANDMAN_URL` (default `http://127.0.0.1:8080`). The server fails at start if the token is missing. The token is never logged or returned in a result. |
| 6 | Read-only | No tool changes state. Ingestions, workflows, link reviews, transitions and admin calls are out of scope. |
| 7 | Errors | An HTTP error becomes a tool error with status and the `detail` of the problem document. No stack trace. |
| 8 | Output bound | Row lists use the server `limit`. Text results are cut at 20 000 characters with a `truncated` note. |

## Tools

| Tool | REST call | Notes |
|---|---|---|
| `list_projects` | `GET /v1/projects` | |
| `get_schema` | `GET /v1/schema` | Graph model for writing Cypher. |
| `ask` | `POST /v1/query/nl` | `projectId`, `question`, `strategy`, `mode`, `asOf`, `asOfRevision`. At most one of `asOf` and `asOfRevision`. |
| `run_cypher` | `POST /v1/query/cypher` | `projectId`, `cypher`, `params`, `limit`, `timeoutMs`. |
| `list_trace_links` | `GET /v1/projects/{id}/export/tracelinks?format=json` | `approach`, `minConfidence`, `includeRejected`. |
| `list_inconsistencies` | `GET /v1/projects/{id}/inconsistencies` | Pass filters through as query parameters from the contract. |
| `get_inconsistency` | `GET /v1/inconsistencies/{id}` | |
| `get_element` | `GET /v1/projects/{id}/trace-view/elements/{elementId}` | |
| `get_ingestion_impact` | `GET /v1/projects/{id}/ingestions/{ingestionId}/impact` | `depth`, `limit`. |
| `list_workflows` / `get_workflow` | `GET` workflow routes | State only. |

Tool and parameter names are `snake_case` in MCP and map to the camelCase REST fields. Each tool has a docstring that tells an agent when to use it. `ask` and `run_cypher` docstrings state the project scope rule.

## Steps

Each step ends with its check. Keep the handoff note `.work/T-mcp-server.md` up to date. Commit each step.

1. Package skeleton: `tools/mcp/pyproject.toml`, `src/sandman_mcp/{__init__,__main__,client}.py`, workspace entries in the root `pyproject.toml`, `uv lock`. `client.py` has a small async `Client` (base URL, token, `get`, `post`, error mapping).
   Check: unit test with `httpx.MockTransport` for URL, header, success, 4xx mapping.
2. Tools in `server.py` with `FastMCP`. Build a `build_server(client)` function for tests.
   Check: tests call every tool through the in-memory MCP client session against a mock transport and assert method, path, query and body.
3. CLI: `sandman-mcp [--transport stdio|streamable-http] [--port N]`. Missing token exits with a clear message.
   Check: test for the missing token. `uv run sandman-mcp` answers an MCP `initialize` over stdio.
4. Docs: `docs/user/agents-mcp.md` (setup, `claude mcp add` example, tool list, limits), link from `docs/user/README.md`.
   Check: links valid. `make lint`.

## Acceptance criteria

- `uv run pytest tools/mcp`, `make lint` and `uv run mypy tools/mcp` pass.
- No tool sends a request other than `GET`, or `POST` to `/v1/query/*`.
- The token does not appear in logs, errors or results.
