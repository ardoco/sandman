"""Fixtures: dashboard app with fake upstreams, fake KG client and fake graph service."""

import asyncio
import sys
import time
from collections.abc import AsyncIterator, Iterator
from pathlib import Path

import httpx
import pytest
from neo4j import AsyncDriver, AsyncGraphDatabase
from testcontainers.core.container import DockerContainer

sys.path.insert(0, str(Path(__file__).parent))

from dash_fakes import Env, FakeGraph, FakeKg, Upstream, make_app  # noqa: E402


@pytest.fixture
async def env() -> AsyncIterator[Env]:
    upstream, kg, graph = Upstream(), FakeKg(), FakeGraph()
    app, upstream_http = make_app(upstream, kg, graph)
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://dashboard") as client:
        yield Env(client, app, kg, graph, upstream)
    await upstream_http.aclose()


def _docker_available() -> bool:
    try:
        import docker  # type: ignore[import-untyped]

        docker.from_env().ping()
        return True
    except Exception:  # noqa: BLE001 - no daemon reachable
        return False


DOCKER = _docker_available()


NEO4J_IMAGE = "neo4j:5.26-community@sha256:1d8d184679210c332c1ce719bc6b4d17dbed03ee80c419d0c10296fe6ecf3fd5"


@pytest.fixture(scope="session")
def traverse() -> Iterator[str]:
    """Bolt URL of a Neo4j 5.26 Community container (skipped without Docker)."""
    if not DOCKER:
        pytest.skip("no Docker daemon reachable")
    with (
        DockerContainer(NEO4J_IMAGE)
        .with_env("NEO4J_AUTH", "none")
        .with_env("NEO4J_db_memory_transaction_max", "64m")
        .with_exposed_ports(7687)
    ) as container:
        url = f"bolt://{container.get_container_host_ip()}:{container.get_exposed_port(7687)}"

        async def ping() -> None:
            driver = AsyncGraphDatabase.driver(url)
            try:
                await driver.verify_connectivity()
            finally:
                await driver.close()

        deadline = time.monotonic() + 60
        while True:
            try:
                asyncio.run(ping())
                break
            except Exception:  # noqa: BLE001 - not ready yet
                if time.monotonic() > deadline:
                    raise
                time.sleep(0.5)
        yield url


@pytest.fixture
async def driver(traverse: str) -> AsyncIterator[AsyncDriver]:
    drv = AsyncGraphDatabase.driver(traverse)
    async with drv.session() as session:
        await session.run("MATCH (n) DETACH DELETE n")
    yield drv
    await drv.close()
