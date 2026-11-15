import json
from collections.abc import AsyncIterator, Callable
from contextlib import asynccontextmanager
from typing import Any

import httpx
import pytest
from mcp import ClientSession
from mcp.shared.memory import create_connected_server_and_client_session
from sandman_mcp.client import Client
from sandman_mcp.code import GET, OVERVIEW, SEARCH
from sandman_mcp.server import MAX_CHARS, build_server

Seen = list[httpx.Request]


@asynccontextmanager
async def open_session(handler: Callable[[httpx.Request], httpx.Response]) -> AsyncIterator[ClientSession]:
    client = Client("http://sandman.test", "secret-token", httpx.MockTransport(handler))
    async with create_connected_server_and_client_session(build_server(client)._mcp_server) as session:
        yield session


def recording(seen: Seen) -> Callable[[httpx.Request], httpx.Response]:
    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200, json={"ok": True})

    return handler


async def call(session: ClientSession, name: str, args: dict[str, Any]) -> str:
    result = await session.call_tool(name, args)
    assert not result.isError, result.content
    return result.content[0].text  # type: ignore[union-attr]


CASES: list[tuple[str, dict[str, Any], str, str, str, dict[str, Any] | None]] = [
    ("list_projects", {}, "GET", "/v1/projects", "", None),
    ("get_schema", {}, "GET", "/v1/schema", "", None),
    (
        "ask",
        {
            "project_id": "demo",
            "question": "what?",
            "strategy": "cypher",
            "mode": "cypher-only",
            "as_of_revision": "r1",
        },
        "POST",
        "/v1/query/nl",
        "",
        {
            "projectId": "demo",
            "question": "what?",
            "strategy": "cypher",
            "mode": "cypher-only",
            "asOfRevision": "r1",
        },
    ),
    (
        "run_cypher",
        {"project_id": "demo", "cypher": "MATCH (n) RETURN n", "params": {"a": 1}, "limit": 5, "timeout_ms": 200},
        "POST",
        "/v1/query/cypher",
        "",
        {"projectId": "demo", "cypher": "MATCH (n) RETURN n", "params": {"a": 1}, "limit": 5, "timeoutMs": 200},
    ),
    (
        "list_trace_links",
        {"project_id": "demo", "approach": "ardoco", "min_confidence": 0.5, "include_rejected": True},
        "GET",
        "/v1/projects/demo/export/tracelinks",
        "format=json&approach=ardoco&minConfidence=0.5&includeRejected=true",
        None,
    ),
    (
        "list_inconsistencies",
        {
            "project_id": "demo",
            "status": ["OPEN", "RESOLVED"],
            "type": "t",
            "severity": "HIGH",
            "artifact_id": "a1",
            "changed_since": "2026-01-01T00:00:00Z",
            "limit": 10,
            "cursor": "c",
        },
        "GET",
        "/v1/projects/demo/inconsistencies",
        "status=OPEN%2CRESOLVED&type=t&severity=HIGH&artifactId=a1&changedSince=2026-01-01T00%3A00%3A00Z&limit=10&cursor=c",
        None,
    ),
    ("get_inconsistency", {"inconsistency_id": "i1"}, "GET", "/v1/inconsistencies/i1", "", None),
    (
        "get_element",
        {"project_id": "demo", "element_id": "e1"},
        "GET",
        "/v1/projects/demo/trace-view/elements/e1",
        "",
        None,
    ),
    (
        "get_ingestion_impact",
        {"project_id": "demo", "ingestion_id": "7", "depth": 3, "limit": 20},
        "GET",
        "/v1/projects/demo/ingestions/7/impact",
        "depth=3&limit=20",
        None,
    ),
    (
        "list_workflows",
        {"project_id": "demo", "status": "RUNNING", "limit": 5},
        "GET",
        "/v1/projects/demo/workflows",
        "status=RUNNING&limit=5",
        None,
    ),
    ("get_workflow", {"workflow_id": "w1"}, "GET", "/v1/workflows/w1", "", None),
    (
        "search_code",
        {"project_id": "demo", "query": "Cache", "kind": "type", "limit": 5},
        "POST",
        "/v1/query/cypher",
        "",
        {"projectId": "demo", "cypher": SEARCH, "params": {"query": "cache", "kind": "type"}, "limit": 5},
    ),
    (
        "get_code_element",
        {"project_id": "demo", "key": "art_1#U1", "limit": 7},
        "POST",
        "/v1/query/cypher",
        "",
        {"projectId": "demo", "cypher": GET, "params": {"key": "art_1#U1", "limit": 7}, "limit": 1},
    ),
    (
        "code_overview",
        {"project_id": "demo"},
        "POST",
        "/v1/query/cypher",
        "",
        {"projectId": "demo", "cypher": OVERVIEW, "limit": 1000},
    ),
]


@pytest.mark.parametrize(("tool", "args", "method", "path", "query", "body"), CASES, ids=[c[0] for c in CASES])
async def test_tool_sends_expected_request(
    tool: str,
    args: dict[str, Any],
    method: str,
    path: str,
    query: str,
    body: dict[str, Any] | None,
) -> None:
    seen: Seen = []
    async with open_session(recording(seen)) as session:
        assert json.loads(await call(session, tool, args)) == {"ok": True}

    request = seen[-1]
    assert (request.method, request.url.path, request.url.query.decode()) == (method, path, query)
    if body is not None:
        assert json.loads(request.content) == body


async def test_all_tools_are_listed() -> None:
    async with open_session(recording([])) as session:
        tools = (await session.list_tools()).tools

    assert {t.name for t in tools} == {c[0] for c in CASES}
    assert all(t.description for t in tools)


async def test_only_get_and_query_posts() -> None:
    seen: Seen = []
    async with open_session(recording(seen)) as session:
        for tool, args, *_ in CASES:
            await call(session, tool, args)

    assert all(r.method == "GET" or (r.method == "POST" and r.url.path.startswith("/v1/query/")) for r in seen)


async def test_both_as_of_values_are_rejected_without_a_request() -> None:
    seen: Seen = []
    args = {"project_id": "demo", "question": "what?", "as_of": "2026-01-01T00:00:00Z", "as_of_revision": "r"}
    async with open_session(recording(seen)) as session:
        result = await session.call_tool("ask", args)

    assert result.isError
    assert seen == []


async def test_http_error_becomes_tool_error() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(403, json={"detail": "no access"})

    async with open_session(handler) as session:
        result = await session.call_tool("get_schema", {})

    text = result.content[0].text  # type: ignore[union-attr]
    assert result.isError
    assert "HTTP 403: no access" in text
    assert "secret-token" not in text
    assert "Traceback" not in text


async def test_long_result_is_truncated() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"x": "a" * 30_000})

    async with open_session(handler) as session:
        text = await call(session, "get_schema", {})

    assert text.startswith('{"x": "aaa')
    assert "[truncated: 30009 characters, first 20000 shown]" in text
    assert len(text) < MAX_CHARS + 100


@pytest.mark.parametrize("tool", ["search_code", "get_code_element"])
@pytest.mark.parametrize("limit", [0, 201])
async def test_code_limit_out_of_range_is_rejected_without_a_request(tool: str, limit: int) -> None:
    seen: Seen = []
    async with open_session(recording(seen)) as session:
        result = await session.call_tool(tool, {"project_id": "demo", "query": "x", "key": "k", "limit": limit})

    assert result.isError
    assert seen == []


async def test_code_requests_never_ask_for_embeddings() -> None:
    seen: Seen = []
    async with open_session(recording(seen)) as session:
        for tool in ("search_code", "get_code_element", "code_overview"):
            await call(session, tool, {"project_id": "demo", "query": "x", "key": "k"})

    assert len(seen) == 3
    assert all(r.method == "POST" and r.url.path == "/v1/query/cypher" for r in seen)
    assert all("embedding" not in json.loads(r.content)["cypher"].lower() for r in seen)
