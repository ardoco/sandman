import json
from typing import Any

from mcp.server.fastmcp import FastMCP

from sandman_mcp import code
from sandman_mcp.client import Client

MAX_CHARS = 20_000


def render(data: Any) -> str:
    text = json.dumps(data, ensure_ascii=False)
    if len(text) <= MAX_CHARS:
        return text
    return f"{text[:MAX_CHARS]}\n[truncated: {len(text)} characters, first {MAX_CHARS} shown]"


def _query(**values: Any) -> dict[str, Any]:
    return {k: v for k, v in values.items() if v is not None}


def _limit(limit: int) -> int:
    if not 1 <= limit <= code.MAX_LIMIT:
        raise ValueError(f"limit must be 1 to {code.MAX_LIMIT}")
    return limit


def build_server(client: Client, **settings: Any) -> FastMCP:
    mcp = FastMCP("sandman", **settings)

    @mcp.tool()
    async def list_projects() -> str:
        """List the projects the token may read. Call this first to find a project_id."""
        return render(await client.get("/v1/projects"))

    @mcp.tool()
    async def get_schema() -> str:
        """Get the graph model (node labels, relationship types, properties). Read it before writing Cypher."""
        return render(await client.get("/v1/schema"))

    @mcp.tool()
    async def ask(
        project_id: str,
        question: str,
        strategy: str | None = None,
        mode: str | None = None,
        as_of: str | None = None,
        as_of_revision: str | None = None,
    ) -> str:
        """Answer a natural-language question about one project, with cited rows.

        Every question belongs to exactly one project: pass its project_id (see list_projects).
        strategy: auto (default), cypher, graphrag or explore. mode: answer (default) or cypher-only.
        as_of (ISO 8601 time) or as_of_revision (source revision) read an earlier state. Send at most one of them.
        """
        if as_of and as_of_revision:
            raise ValueError("send at most one of as_of and as_of_revision")
        body = _query(
            projectId=project_id,
            question=question,
            strategy=strategy,
            mode=mode,
            asOf=as_of,
            asOfRevision=as_of_revision,
        )
        return render(await client.post("/v1/query/nl", body))

    @mcp.tool()
    async def run_cypher(
        project_id: str,
        cypher: str,
        params: dict[str, Any] | None = None,
        limit: int | None = None,
        timeout_ms: int | None = None,
    ) -> str:
        """Run read-only Cypher in one project. Use it when ask is too coarse. Read get_schema first.

        Every pattern must be anchored to the project: {projectId: $projectId} or (:Project {id: $projectId}).
        The service binds $projectId. Other clauses than reads are rejected. limit is at most 1000.
        """
        body = _query(projectId=project_id, cypher=cypher, params=params, limit=limit, timeoutMs=timeout_ms)
        return render(await client.post("/v1/query/cypher", body))

    @mcp.tool()
    async def list_trace_links(
        project_id: str,
        approach: str | None = None,
        min_confidence: float | None = None,
        include_rejected: bool | None = None,
    ) -> str:
        """List the current trace links of a project (source, target, approach, confidence, status).

        approach filters by approach name. min_confidence is 0 to 1. Rejected links are hidden by default.
        """
        params = _query(
            format="json", approach=approach, minConfidence=min_confidence, includeRejected=include_rejected
        )
        return render(await client.get(f"/v1/projects/{project_id}/export/tracelinks", params))

    @mcp.tool()
    async def list_inconsistencies(
        project_id: str,
        status: list[str] | None = None,
        type: str | None = None,
        severity: str | None = None,
        artifact_id: str | None = None,
        changed_since: str | None = None,
        limit: int | None = None,
        cursor: str | None = None,
    ) -> str:
        """List the inconsistency findings of a project, with counts per status.

        Filters: status (list), type, severity, artifact_id, changed_since (ISO 8601 time).
        limit is at most 500. Pass nextCursor of a previous answer as cursor for the next page.
        """
        params = _query(
            status=",".join(status) if status else None,
            type=type,
            severity=severity,
            artifactId=artifact_id,
            changedSince=changed_since,
            limit=limit,
            cursor=cursor,
        )
        return render(await client.get(f"/v1/projects/{project_id}/inconsistencies", params))

    @mcp.tool()
    async def get_inconsistency(inconsistency_id: str) -> str:
        """Get one inconsistency with its evidence and status history."""
        return render(await client.get(f"/v1/inconsistencies/{inconsistency_id}"))

    @mcp.tool()
    async def get_element(project_id: str, element_id: str) -> str:
        """Get one element of the trace view with its trace links and neighbours."""
        return render(await client.get(f"/v1/projects/{project_id}/trace-view/elements/{element_id}"))

    @mcp.tool()
    async def get_ingestion_impact(
        project_id: str, ingestion_id: str, depth: int | None = None, limit: int | None = None
    ) -> str:
        """Get the elements that one ingestion changed and the elements that this change affects.

        depth is 1 to 4 (default 2). limit is at most 1000.
        """
        path = f"/v1/projects/{project_id}/ingestions/{ingestion_id}/impact"
        return render(await client.get(path, _query(depth=depth, limit=limit)))

    @mcp.tool()
    async def list_workflows(
        project_id: str, status: str | None = None, limit: int | None = None, cursor: str | None = None
    ) -> str:
        """List the workflows of a project and their state (no steps). Use get_workflow for the steps."""
        params = _query(status=status, limit=limit, cursor=cursor)
        return render(await client.get(f"/v1/projects/{project_id}/workflows", params))

    @mcp.tool()
    async def get_workflow(workflow_id: str) -> str:
        """Get the state and the steps of one workflow."""
        return render(await client.get(f"/v1/workflows/{workflow_id}"))

    @mcp.tool()
    async def search_code(project_id: str, query: str, kind: str | None = None, limit: int = 50) -> str:
        """Find current code elements by a case-insensitive part of their name or qualified name.

        kind filters by element kind: file, package, type or method. limit is 1 to 200 (default 50).
        Use the key of a result with get_code_element.
        """
        body = {
            "projectId": project_id,
            "cypher": code.SEARCH,
            "params": {"query": query.lower(), "kind": kind},
            "limit": _limit(limit),
        }
        return render(await client.post("/v1/query/cypher", body))

    @mcp.tool()
    async def get_code_element(project_id: str, key: str, limit: int = 50) -> str:
        """Get one code element by key: summary, bounded text, parent, children and dependencies.

        linksAsSource lists the active trace links that start at the element, linksAsTarget those that end at it.
        Each list holds at most limit entries (1 to 200, default 50).
        """
        body = {
            "projectId": project_id,
            "cypher": code.GET,
            "params": {"key": key, "limit": _limit(limit)},
            "limit": 1,
        }
        return render(await client.post("/v1/query/cypher", body))

    @mcp.tool()
    async def code_overview(project_id: str) -> str:
        """Summarize the code of a project: one row per code artifact with path, format and element counts per kind.

        untraced counts the code elements without an active trace link.
        """
        body = {"projectId": project_id, "cypher": code.OVERVIEW, "limit": 1000}
        return render(await client.post("/v1/query/cypher", body))

    return mcp
