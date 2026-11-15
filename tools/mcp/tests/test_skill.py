import re
from pathlib import Path

import httpx
import yaml
from mcp.shared.memory import create_connected_server_and_client_session
from sandman_mcp.client import Client
from sandman_mcp.server import build_server

ROOT = Path(__file__).resolve().parents[3]
SKILL = ROOT / "skills" / "sandman"
OPENAPI = ROOT / "contracts" / "openapi" / "query-service.yaml"
METHODS = {"get", "post", "put", "patch", "delete"}


def test_front_matter() -> None:
    text = (SKILL / "SKILL.md").read_text()
    match = re.match(r"---\n(.*?)\n---\n", text, re.DOTALL)
    assert match
    meta = yaml.safe_load(match.group(1))
    assert meta["name"] == "sandman"
    assert str(meta["description"]).strip()


def test_skill_md_is_short() -> None:
    assert len((SKILL / "SKILL.md").read_text().splitlines()) < 150


async def test_every_mcp_tool_is_listed() -> None:
    client = Client("http://sandman.test", "secret-token", httpx.MockTransport(lambda request: httpx.Response(200)))
    async with create_connected_server_and_client_session(build_server(client)._mcp_server) as session:
        tools = {tool.name for tool in (await session.list_tools()).tools}
    reference = (SKILL / "references" / "mcp-tools.md").read_text()
    missing = {name for name in tools if f"`{name}`" not in reference}
    assert len(tools) == 14
    assert not missing


def test_every_operation_is_listed() -> None:
    spec = yaml.safe_load(OPENAPI.read_text())
    ids = {op["operationId"] for item in spec["paths"].values() for method, op in item.items() if method in METHODS}
    reference = (SKILL / "references" / "rest-api.md").read_text()
    missing = {name for name in ids if not re.search(rf"^### .*\b{name}\b", reference, re.MULTILINE)}
    assert not missing


def test_curl_examples_use_environment_variables() -> None:
    reference = (SKILL / "references" / "rest-api.md").read_text()
    for block in re.findall(r"```sh\n(.*?)```", reference, re.DOTALL):
        for command in re.split(r"(?m)^(?=curl)", block):
            if command.startswith("curl"):
                assert "$SANDMAN_URL" in command
        assert re.search(r"Bearer (?!\$SANDMAN_TOKEN)", block) is None


def test_no_literal_token() -> None:
    for path in SKILL.rglob("*.md"):
        assert re.search(r"sdm_[A-Za-z0-9]|Bearer [A-Za-z0-9]", path.read_text()) is None, path
