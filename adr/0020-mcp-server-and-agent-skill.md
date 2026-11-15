---
status: accepted
date: 2026-11-15
---

# MCP server and agent skill

## Context and Problem Statement

Agents can read SANDMAN only through raw REST calls. An agent needs tool definitions, bounded results and clear errors. It also needs guidance on when to read and when to ask the user. How does an agent get access to SANDMAN?

## Decision Drivers

* Authentication, project scope, the Cypher guard, `asOf` and rate limits stay in the query-service.
* No new server component and no change of existing contracts.
* An agent must not change state without the consent of the user.

## Considered Options

* A: MCP server `tools/mcp` that is a client of the REST API, plus an agent skill.
* B: MCP server that queries Traverse directly.
* C: Agent skill with `curl` only.

## Decision Outcome

Chosen option: "A".

* `tools/mcp` (`sandman-mcp`) uses the official `mcp` Python SDK (`FastMCP`) and `httpx`. It calls the REST API with the bearer token `SANDMAN_TOKEN`. It does not call Traverse.
* All 14 tools are read-only. They send `GET` requests, or `POST` requests to `/v1/query/*`. Ingestions, workflows, link reviews, transitions and administration are not available.
* The default transport is `stdio`. `--transport streamable-http` binds `127.0.0.1` only.
* The code tools `search_code`, `get_code_element` and `code_overview` send fixed, parameterized Cypher through `POST /v1/query/cypher`. They read current elements only and never return embeddings.
* The skill `skills/sandman` prefers the MCP tools. It uses `curl` with the REST API if no MCP tools exist. It asks the user before every state change.

### Consequences

* Good, because the query-service stays the only place for access control and limits.
* Good, because no contract or server change was needed.
* Good, because a skill and tools work with any client that supports MCP or the Agent Skills format.
* Bad, because every tool call needs a running stack and a personal token.
* Bad, because the tool list must follow the REST API. A test checks that the skill references list every tool and operation.

### Confirmation

Tests in `tools/mcp` call every tool through an in-memory MCP session against a mock transport. A test checks every Cypher text of the code tools with `sandman_query.guard`.

## More Information

* Related: ADR-0018, ADR-0019. Task specs: [T-mcp-server](../docs/tasks/T-mcp-server.md), [T-mcp-code-tools](../docs/tasks/T-mcp-code-tools.md), [T-agent-skill](../docs/tasks/T-agent-skill.md). User guide: [agents-mcp.md](../docs/user/agents-mcp.md).
