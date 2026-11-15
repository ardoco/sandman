import httpx
import pytest
from sandman_mcp.client import ApiError, Client


def client_for(handler: httpx.MockTransport) -> Client:
    return Client("http://sandman.test", "secret-token", handler)


async def test_get_sends_url_params_and_bearer_header() -> None:
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200, json={"items": []})

    result = await client_for(httpx.MockTransport(handler)).get("/v1/projects", {"limit": 5})

    assert result == {"items": []}
    assert str(seen[0].url) == "http://sandman.test/v1/projects?limit=5"
    assert seen[0].headers["Authorization"] == "Bearer secret-token"


async def test_post_sends_json_body() -> None:
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200, json={})

    await client_for(httpx.MockTransport(handler)).post("/v1/query/nl", {"question": "q"})

    assert seen[0].method == "POST"
    assert seen[0].content == b'{"question":"q"}'


async def test_error_carries_status_and_problem_detail() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(403, json={"title": "Forbidden", "detail": "no access"})

    with pytest.raises(ApiError, match="HTTP 403: no access") as info:
        await client_for(httpx.MockTransport(handler)).get("/v1/schema")
    assert "secret-token" not in str(info.value)


async def test_error_without_problem_body_uses_reason() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(502, text="<html>")

    with pytest.raises(ApiError, match="HTTP 502: Bad Gateway"):
        await client_for(httpx.MockTransport(handler)).get("/v1/schema")


async def test_connection_error_hides_details() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("boom secret-token")

    with pytest.raises(ApiError) as info:
        await client_for(httpx.MockTransport(handler)).get("/v1/schema")
    assert str(info.value) == "GET /v1/schema: ConnectError"
