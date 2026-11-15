# MCP code tools: query the code model from agents

Milestone: agent access (follow-up of `T-mcp-server.md`) · Effort S · Depends on: T-mcp-server

Status: planned (2026-11-15)

## Context

The code model lives in the knowledge graph. Code elements are `Element:CodeUnit` nodes (`kind`: file, package, type, method). They have `name`, `qualifiedName`, `startLine`, `endLine`, `text` and `summary`. `CONTAINS` nests them. `DEPENDS_ON` holds imports and calls. Trace links connect them to requirements, documentation and model elements. An agent can reach this today only through `run_cypher` and needs to know the graph model.

## Goal

An agent finds code elements, reads one with its structure, dependencies and trace links, and sees an overview of the code of a project. It needs no Cypher knowledge.

## Decisions

| # | Question | Decision |
|---|----------|----------|
| 1 | Backend | No change. Tools run fixed, parameterized Cypher through `POST /v1/query/cypher`. Scope, guard and limits stay in the query-service. |
| 2 | Currentness | Every query reads current elements only: `(:Artifact)-[:CURRENT_VERSION]->(:ArtifactVersion)-[:HAS_ELEMENT]->(e)`. Every pattern is anchored with `{projectId: $projectId}`. |
| 3 | Element identity | The tool argument is the element `key` (`art_...#localKey`) as in all other tools. |
| 4 | Output | Results never contain `embedding` or `embeddingModel`. `text` is cut to 2000 characters per element. Lists use a `limit` argument (default 50, maximum 200). |
| 5 | Where | `tools/mcp/src/sandman_mcp/code.py` holds the Cypher constants. `server.py` registers the tools. |

## Tools

| Tool | Behavior |
|---|---|
| `search_code` | Arguments: `project_id`, `query`, optional `kind`, `limit`. Case-insensitive substring match on `name` and `qualifiedName` of current `CodeUnit` elements. Returns key, kind, name, qualifiedName, artifact path, startLine, endLine. |
| `get_code_element` | Arguments: `project_id`, `key`, `limit`. Returns the element (with `summary` and bounded `text`), its artifact path, parent, children (`CONTAINS`), outgoing and incoming `DEPENDS_ON`, and the active trace links with the linked element (key, kind, name, approach, confidence, status). |
| `code_overview` | Argument: `project_id`. Returns the count of current `CodeUnit` elements by `kind`, the code artifacts (path, format, element count), and the count of code elements without an active trace link. |

## Steps

Each step ends with its check. Keep the handoff note `.work/T-mcp-code-tools.md` up to date. Commit each step.

1. `code.py` with the three Cypher texts. Check every text with `sandman_query.guard` in a test (it must accept them and require the project anchor). Verify the dialect against `docs/notes/cypher-guard.md` and the `dialect_notes` in `contracts/kg/schema.yaml`. If a Traverse test fixture exists (`services/query-service/tests/test_traverse.py`), run the queries there with seeded code elements. If Docker is missing, say so in the report.
2. Tools in `server.py`. Check: in-memory MCP session tests assert path, body (`cypher`, `params`, `projectId`, `limit`) and that the output has no `embedding`.
3. Docs: add the three tools to `docs/user/agents-mcp.md`.
   Check: links valid, `make lint`.

## Acceptance criteria

- `uv run pytest tools/mcp`, `uv run mypy tools/mcp`, `make lint` pass.
- Each Cypher text passes the guard test. The report states whether it ran against a real Traverse.
- No tool sends a request other than `POST /v1/query/cypher` for these three.
