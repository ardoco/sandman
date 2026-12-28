"""Performance budget harness (T5.4, docs/tasks/T5.4-performance-budget.md).

Run: `make perf` (uv run python scripts/perf.py [--files 1000] [--delta 100] [--kg-nodes 200000] [--keep]).

Starts the scratch compose project `sandman-perf` (never `sandman`): Neo4j on 127.0.0.1:17687 (Bolt),
17474 (HTTP),
query-service on 127.0.0.1:18080, CoreNLP local, plugin stubs,
LLM enrichment and LiSSA off (no LLM credentials).
Then:
1. ingest of a deterministic synthetic project (`--files` files, md/xml/java), end to end up to the workflow end;
2. incremental ingest of `--delta` changed files;
3. Neo4j: seeded KG (experiments/nlquery/seed_kg.py data, cloned per project id) up to `--kg-nodes` nodes, memory and
   dump size per step, latency of the NL benchmark Cypher queries over bolt and a few queries over the HTTP path.
Container memory comes from `docker stats` (sampled every 3 s). Output: JSON file and a table; exit 1 if a budget fails.
The four time items of the ingest are judged per unit (documents, pairs, changed files) next to the absolute limit. A
workflow that is not SUCCEEDED fails the run.
"""

import argparse
import contextlib
import hashlib
import io
import json
import math
import os
import platform
import random
import re
import shutil
import statistics
import subprocess
import sys
import tempfile
import threading
import time
from datetime import datetime
from pathlib import Path
from typing import Any

import httpx
import yaml

ROOT = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT / "experiments/nlquery"), str(ROOT / "tests/e2e")]

PROJECT = "sandman-perf"
BOLT = "bolt://127.0.0.1:17687"
HTTP = "http://127.0.0.1:18080"
SERVICES = [
    "neo4j",
    "kg-migrate",
    "nats",
    "llm-gateway",
    "llm-replay",
    "extraction-agent",
    "code-extractor-ardoco",
    "tlr-agent",
    "inconsistency-agent",
    "orchestrator",
    "query-service",
    "corenlp-gateway",
    "corenlp-provider",
    "plugin-stubs",
]
BUDGET: dict[str, tuple[str, float]] = {  # id -> (unit, limit); keep equal to docs/tasks/T5.4-performance-budget.md
    "ingest-upload": ("s", 60),
    "ingest-e2e": ("s", 900),
    "ingest-extraction": ("s", 300),
    "ingest-tlr": ("s", 480),
    "detection": ("s", 120),
    "incremental-e2e": ("s", 300),
    "impact-depth2": ("s", 2),
    "query-bolt-p50": ("ms", 20),
    "query-bolt-p95": ("ms", 250),
    "query-http-p95": ("ms", 1000),
    "neo4j-memory": ("MiB", 4096),
    "neo4j-bytes-per-node": ("KiB", 16),
    "snapshot-size": ("MiB", 1024),
    "snapshot-time": ("s", 60),
    "container-memory": ("% of mem_limit", 85),
}
# Per-unit budgets (F-2): id -> (unit, units of a workload). The limit is the absolute limit divided by the units of the
# reference workload (1 000 files); a run is judged on its own counts.
REF_DELTA = 100
PER_UNIT: dict[str, tuple[str, Any]] = {
    "ingest-e2e": ("s/document", lambda c: c["documents"]),
    "ingest-tlr": ("s/(document+pair)", lambda c: c["documents"] + c["pairs"]),
    "detection": ("s/pair", lambda c: c["pairs"]),
    "incremental-e2e": ("s/changed file", lambda c: c["delta"]),
}
NOUNS = ["Billing", "Catalog", "Media", "Order", "Auth", "Search", "Report", "Cache", "Queue", "Store", "Mail", "Audit"]
ADJ = ["Core", "Edge", "Smart", "Fast", "Safe", "Open", "Live", "Deep", "Flat", "Warm"]
VERBS = ["stores", "validates", "forwards", "caches", "indexes", "renders", "signs", "archives", "schedules"]
OBJECTS = ["requests", "records", "sessions", "invoices", "events", "tokens", "reports", "messages", "files"]
KINDS = """kindRules:
  - { glob: "requirements/**", kind: requirements }
  - { glob: "docs/**", kind: architecture-doc }
  - { glob: "model/**", kind: architecture-model }
  - { glob: "src/test/**", kind: test }
  - { glob: "src/main/**", kind: code }
"""
SIZE = {"B": 1 / 1048576, "KiB": 1 / 1024, "MiB": 1, "GiB": 1024, "TiB": 1048576}


def mib(text: str) -> float:
    """'1.5GiB' or '12.3 MiB' -> MiB."""
    m = re.fullmatch(r"\s*([0-9.]+)\s*([KMGT]?i?B)\s*", text)
    assert m, text
    return float(m[1]) * SIZE[m[2] if m[2].endswith("iB") or m[2] == "B" else m[2][0] + "iB"]


def percentile(values: list[float], q: float) -> float:
    ordered = sorted(values)
    return ordered[min(len(ordered) - 1, math.ceil(q * len(ordered)) - 1)]


def file_mix(files: int) -> tuple[int, ...]:
    """Requirements, architecture documents, models, XML files and tests of a project of `files` files."""
    return tuple(max(1, round(files * f)) for f in (0.04, 0.20, 0.01, 0.05, 0.10))


def count_workload(paths: list[Path], root: Path, delta: int) -> dict[str, int]:
    """Documents, models, pairs (document x model) and changed files of a generated project."""
    docs = sum(p.relative_to(root).parts[0] == "docs" for p in paths)
    models = sum(p.relative_to(root).parts[0] == "model" for p in paths)
    return {"documents": docs, "models": models, "pairs": docs * models, "delta": delta}


def generate(out: Path, files: int, seed: int = 20261018) -> list[Path]:
    """Deterministic synthetic project: requirements, architecture docs, PCM models, config XML, Java code and tests."""
    rng = random.Random(seed)
    n_req, n_doc, n_model, n_xml, n_test = file_mix(files)
    n_main = files - n_req - n_doc - n_model - n_xml - n_test
    comps = [f"{a}{b}" for a in ADJ for b in NOUNS][: max(8, files // 12)]
    reqs = [f"REQ-{i}" for i in range(1, n_req * 8 + 1)]
    paths: dict[Path, str] = {Path("sandman.yaml"): KINDS}
    for i in range(n_req):
        body = "".join(
            f"## {r}\n\nThe system shall let {rng.choice(comps)} {rng.choice(VERBS)} {rng.choice(OBJECTS)}.\n\n"
            for r in reqs[i * 8 : i * 8 + 8]
        )
        paths[Path(f"requirements/req-{i:04d}.md")] = f"# Requirements {i}\n\n{body}"
    for i in range(n_doc):
        used = rng.sample(comps, 3)
        text = " ".join(
            f"The {rng.choice(used)} component {rng.choice(VERBS)} {rng.choice(OBJECTS)} for {rng.choice(used)}."
            for _ in range(24)
        )
        paths[Path(f"docs/arch-{i:04d}.md")] = f"# Architecture {i}\n\n{text}\n"
    per_model = math.ceil(len(comps) / n_model)
    for i in range(n_model):
        items = "".join(
            f'  <components__Repository xsi:type="repository:BasicComponent" id="_perf_{c}" entityName="{c}"/>\n'
            for c in comps[i * per_model : (i + 1) * per_model]
        )
        paths[Path(f"model/perf-{i:03d}.repository")] = (
            '<?xml version="1.0" encoding="UTF-8"?>\n<repository:Repository xmi:version="2.0" '
            'xmlns:xmi="http://www.omg.org/XMI" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" '
            'xmlns:repository="http://palladiosimulator.org/PalladioComponentModel/Repository/5.2" '
            f'id="_perf_repo_{i}" entityName="perf{i}">\n{items}</repository:Repository>\n'
        )
    for i in range(n_xml):
        paths[Path(f"config/cfg-{i:04d}.xml")] = (
            f'<?xml version="1.0"?>\n<config id="{i}"><v>{rng.random():.6f}</v></config>\n'
        )
    for kind, count, folder, suffix in (
        ("main", n_main, "src/main/java", ""),
        ("test", n_test, "src/test/java", "Test"),
    ):
        for i in range(count):
            comp = comps[i % len(comps)]
            name = f"{comp}{rng.choice(OBJECTS).title()}{kind.title()}{i}{suffix}"
            ref = f"Implements {rng.choice(reqs)}." if rng.random() < 0.6 else "Helper."
            methods = "".join(
                f"    public int m{j}(int x) {{ return x + {rng.randint(1, 99)}; }}\n" for j in range(rng.randint(3, 8))
            )
            paths[Path(f"{folder}/perf/{comp.lower()}/{name}.java")] = (
                f"package perf.{comp.lower()};\n\n/** {ref} Part of {comp}. */\npublic class {name} {{\n{methods}}}\n"
            )
    for rel, text in paths.items():
        target = out / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(text, encoding="utf-8")
    return sorted(out / rel for rel in paths)


def iso(text: str) -> datetime:
    return datetime.fromisoformat(text)


class Compose:
    def __init__(self, tmp: Path, keep: bool) -> None:
        self.keep = keep
        self.cfg = tmp / "config"
        self.override = tmp / "override.yml"
        self.env = {**os.environ, "SANDMAN_CORENLP_MODE": "local", "COMPOSE_PROJECT_NAME": PROJECT}

    def prepare(self) -> None:
        shutil.copytree(ROOT / "config", self.cfg)
        enrich = self.cfg / "extraction/enrichment.yaml"
        enrich.write_text(re.sub(r"(?m)^enabled: true", "enabled: false", enrich.read_text()))
        approaches = self.cfg / "tlr/approaches.yaml"
        approaches.write_text(
            approaches.read_text()
            .replace("lissa: { enabled: true", "lissa: { enabled: false")
            .replace("stub-name-match: { enabled: true", "stub-name-match: { enabled: false")
        )
        mount = {"volumes": [f"{self.cfg}:/config:ro"]}
        services = {s: dict(mount) for s in ("extraction-agent", "tlr-agent", "inconsistency-agent", "orchestrator")}
        services["query-service"] = {**mount, "networks": ["internal", "edge"], "ports": ["127.0.0.1:18080:8000"]}
        services["neo4j"] = {
            "networks": ["internal", "edge"],
            "ports": ["127.0.0.1:17687:7687", "127.0.0.1:17474:7474"],
        }
        self.override.write_text(yaml.safe_dump({"services": services}))

    def dc(self, *args: str, check: bool = True) -> subprocess.CompletedProcess[str]:
        cmd = [
            "docker",
            "compose",
            "-p",
            PROJECT,
            "-f",
            str(ROOT / "deploy/docker-compose.yml"),
            "-f",
            str(self.override),
        ]
        cmd += ["--profile", "corenlp-local", "--profile", "stubs", *args]
        run = subprocess.run(cmd, capture_output=True, text=True, env=self.env, cwd=ROOT)
        assert not check or run.returncode == 0, f"{' '.join(args)}: {run.stderr[-2000:]}"
        return run

    def up(self) -> float:
        subprocess.run([str(ROOT / "deploy/check-env.sh")], check=True, env=self.env, cwd=ROOT)
        self.dc("down", "-v", "--remove-orphans")
        started = time.monotonic()
        self.dc("up", "-d", "--build", "--wait", "--wait-timeout", "600", *SERVICES)
        return time.monotonic() - started

    def down(self) -> None:
        if not self.keep:
            self.dc("down", "-v", "--remove-orphans", check=False)


def docker_api() -> httpx.Client:
    sock = os.environ.get("DOCKER_HOST", "unix://" + str(Path.home() / ".docker/run/docker.sock"))
    return httpx.Client(transport=httpx.HTTPTransport(uds=sock.removeprefix("unix://")), base_url="http://docker")


def project_containers(api: httpx.Client) -> list[dict[str, Any]]:
    query = json.dumps({"label": [f"com.docker.compose.project={PROJECT}"]})
    return api.get("/containers/json", params={"filters": query, "all": "true"}).json()


class Sampler(threading.Thread):
    """Peak memory per container of the project from `docker stats`."""

    def __init__(self) -> None:
        super().__init__(daemon=True)
        self.stop = threading.Event()
        self.peak: dict[str, float] = {}
        self.limit: dict[str, float] = {}

    def snapshot(self) -> None:
        with docker_api() as api:
            for box in project_containers(api):
                if box["State"] != "running":
                    continue
                stats = api.get(
                    f"/containers/{box['Id']}/stats", params={"stream": "false", "one-shot": "true"}
                ).json()["memory_stats"]
                key = box["Labels"]["com.docker.compose.service"]
                used = (stats["usage"] - stats.get("stats", {}).get("inactive_file", 0)) / 1048576
                self.peak[key] = max(self.peak.get(key, 0.0), used)
                self.limit[key] = stats["limit"] / 1048576

    def run(self) -> None:
        while not self.stop.is_set():
            self.snapshot()
            self.stop.wait(3)


def storage_info(driver: Any) -> dict[str, Any]:
    with driver.session() as s:
        vertices = int(s.run("MATCH (n) RETURN count(n) AS c").single()["c"])
        edges = int(s.run("MATCH ()-[r]->() RETURN count(r) AS c").single()["c"])
    used_mib = 0.0
    with docker_api() as api:
        for box in project_containers(api):
            if box["Labels"]["com.docker.compose.service"] == "neo4j" and box["State"] == "running":
                stats = api.get(
                    f"/containers/{box['Id']}/stats", params={"stream": "false", "one-shot": "true"}
                ).json()["memory_stats"]
                used_mib = (stats["usage"] - stats.get("stats", {}).get("inactive_file", 0)) / 1048576
    return {"vertices": vertices, "edges": edges, "memoryMiB": round(used_mib, 1)}


def snapshot_size(driver: Any, comp: Compose) -> dict[str, float]:
    comp.dc("stop", "neo4j")
    try:
        started = time.monotonic()
        run = subprocess.run(
            [
                "docker",
                "compose",
                "-p",
                PROJECT,
                "-f",
                str(ROOT / "deploy/docker-compose.yml"),
                "-f",
                str(comp.override),
                "run",
                "--rm",
                "--no-deps",
                "-T",
                "--entrypoint",
                "neo4j-admin",
                "neo4j",
                "database",
                "dump",
                "neo4j",
                "--to-stdout",
            ],
            capture_output=True,
            env=comp.env,
            cwd=ROOT,
        )
        took = time.monotonic() - started
        assert run.returncode == 0, run.stderr.decode("utf-8", "replace")[-2000:]
        size = len(run.stdout)
    finally:
        comp.dc("start", "neo4j")
    return {"sizeMiB": round(size / 1048576, 2), "seconds": round(took, 2)}


def ingest_phase(stack: Any, root: Path, label: str, known: set[str], timeout: float) -> dict[str, Any]:
    from sandman_cli.__main__ import main as sandman

    os.environ.update(SANDMAN_URL=HTTP, SANDMAN_TOKEN=stack.alice_token)
    started = time.monotonic()
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(io.StringIO()):
        rc = sandman(
            ["ingest", "--project", stack.project, "--mode", "full", "--revision", label, "--no-review", str(root)]
        )
    upload = time.monotonic() - started
    ingestion = json.loads(buf.getvalue())
    assert rc == 0
    deadline = time.monotonic() + timeout
    done: list[dict[str, Any]] = []
    while time.monotonic() < deadline:
        new = [w for w in stack.workflows() if w["id"] not in known]
        if new and all(w["status"] in ("SUCCEEDED", "FAILED", "CANCELED", "BLOCKED") for w in new):
            done = new
            break
        time.sleep(3)
    total = time.monotonic() - started
    result: dict[str, Any] = {
        "uploadSeconds": round(upload, 2),
        "endToEndSeconds": round(total, 2),
        "ingestionId": ingestion["ingestionId"],
        "createdVersions": len(ingestion["createdVersionIds"]),
        "workflows": [],
    }
    for w in done:
        known.add(w["id"])
        detail = stack.users["alice"].get(f"/v1/workflows/{w['id']}").json()
        steps = {}
        for st in detail["steps"]:
            seconds = (iso(st["endedAt"]) - iso(st["startedAt"])).total_seconds() if st.get("endedAt") else None
            steps[f"{st['skill']}#{st['id'][-4:]}"] = {"status": st["status"], "seconds": seconds}
        result["workflows"].append({"status": detail["status"], "steps": steps})
    result["timedOut"] = not done
    return result


def step_seconds(phase: dict[str, Any], skill: str) -> float | None:
    values = [
        st["seconds"]
        for w in phase["workflows"]
        for key, st in w["steps"].items()
        if key.startswith(skill) and st["seconds"] is not None
    ]
    return round(sum(values), 2) if values else None


def filler_schema(init: str) -> tuple[list[str], list[str]]:
    """Splits init.cypher for the bulk filler: statements to run before the load, unique constraints to run after it.

    On Traverse a unique constraint makes inserts quadratic (20 000 nodes: 19 s with it, 0.4 s with an index only), so
    the filler drops each constraint, keeps an index on its property for the MATCH steps, and recreates the constraint
    after the load. Recreating validates the loaded data.
    """
    stmts = [x.strip().rstrip(";") for x in init.splitlines() if x.strip() and not x.startswith("//")]
    before: list[str] = []
    constraints: list[str] = []
    for stmt in stmts:
        if "VECTOR" in stmt:
            continue
        if m := re.match(
            r"CREATE CONSTRAINT (\w+) (?:IF NOT EXISTS )?FOR \(n:(\w+)\) REQUIRE n\.(\w+) IS UNIQUE", stmt
        ):
            before += [f"DROP CONSTRAINT {m[1]}", f"CREATE INDEX FOR (n:{m[2]}) ON (n.{m[3]})"]
            constraints.append(stmt)
        else:
            before.append(stmt)
    return before, constraints


def seed_clones(driver: Any, target_nodes: int, current: int) -> list[dict[str, Any]]:
    """Loads clones of the five benchmark projects (new ids per copy) until the KG has `target_nodes` nodes."""
    import seed_kg

    original = seed_kg.build

    def cloned(name: str) -> dict[str, list[dict[str, Any]]]:
        base, copy = name.rsplit("-c", 1)
        text = json.dumps(original(base))
        text = re.sub(
            r"\b([a-z]+)_([0-9a-f]{32})\b",
            lambda m: f"{m[1]}_{hashlib.sha256((m[0] + copy).encode()).hexdigest()[:32]}",
            text,
        )
        text = text.replace(f'"id": "{base}"', f'"id": "{name}"')
        return json.loads(text)  # type: ignore[no-any-return]

    seed_kg.build = cloned
    steps = []
    try:
        with driver.session() as s:
            copy = 0
            while current < target_nodes:
                for base in seed_kg.PROJECTS:
                    seed_kg.load(s, f"{base}-c{copy}")
                copy += 1
                info = storage_info(driver)
                current = info["vertices"]
                steps.append({"copies": copy, **info})
    finally:
        seed_kg.build = original
    return steps


def query_latency(driver: Any, copies: int, reps: int) -> dict[str, Any]:
    import seed_kg

    items = [
        i for i in yaml.safe_load((ROOT / "experiments/nlquery/dataset.yaml").read_text())["items"] if i.get("cypher")
    ]
    samples: list[float] = []
    slow: list[tuple[float, str]] = []
    errors = 0
    for rep in range(reps):
        for n, item in enumerate(items):
            project = f"{item['project']}-c{(rep + n) % copies}" if copies else item["project"]
            started = time.perf_counter()
            result = seed_kg.execute(driver, item["cypher"], {"projectId": project})
            took = (time.perf_counter() - started) * 1000
            errors += "error" in result
            samples.append(took)
            slow.append((took, item["id"]))
    return {
        "queries": len(items),
        "samples": len(samples),
        "errors": errors,
        "p50Ms": round(statistics.median(samples), 2),
        "p95Ms": round(percentile(samples, 0.95), 2),
        "maxMs": round(max(samples), 2),
        "slowest": [{"id": i, "ms": round(t, 1)} for t, i in sorted(slow, reverse=True)[:5]],
    }


HTTP_QUERIES = [
    "MATCH (e:Element {projectId: $projectId}) RETURN e.kind AS kind, count(e) AS n ORDER BY kind",
    "MATCH (e:Element {projectId: $projectId, kind: 'class'}) WHERE e.name CONTAINS 'Billing' RETURN e.name LIMIT 50",
    "MATCH (t:TraceLink {projectId: $projectId, active: true})-[:SOURCE]->(s) RETURN s.key, count(t) LIMIT 100",
    "MATCH (i:Inconsistency {projectId: $projectId}) RETURN i.type, i.status, count(i)",
    "MATCH (t:TraceLink {projectId: $projectId, active: true})-[:TARGET]->(g) RETURN g.name, t.approach LIMIT 200",
]


def http_latency(stack: Any, reps: int) -> dict[str, Any]:
    samples = []
    for _ in range(reps):
        for text in HTTP_QUERIES:
            started = time.perf_counter()
            resp = stack.cypher("alice", text)
            samples.append((time.perf_counter() - started) * 1000)
            assert resp.status_code == 200, resp.text
    return {
        "samples": len(samples),
        "p50Ms": round(statistics.median(samples), 2),
        "p95Ms": round(percentile(samples, 0.95), 2),
        "maxMs": round(max(samples), 2),
    }


def impact_latency(stack: Any, ingestion_id: str, reps: int) -> dict[str, Any]:
    samples = []
    for _ in range(reps):
        started = time.perf_counter()
        resp = stack.users["alice"].get(
            f"/v1/projects/{stack.project}/ingestions/{ingestion_id}/impact", params={"depth": 2}
        )
        samples.append(time.perf_counter() - started)
        assert resp.status_code == 200, resp.text
    doc = resp.json()
    return {
        "samples": reps,
        "medianSeconds": round(statistics.median(samples), 3),
        "maxSeconds": round(max(samples), 3),
        "changed": len(doc["changed"]),
        "affected": len(doc["affected"]),
        "truncated": doc["truncated"],
    }


def oom_killed() -> list[str]:
    with docker_api() as api:
        return [
            box["Labels"]["com.docker.compose.service"]
            for box in project_containers(api)
            if api.get(f"/containers/{box['Id']}/json").json()["State"]["OOMKilled"]
        ]


def evaluate(result: dict[str, Any]) -> list[dict[str, Any]]:
    ing, inc, kg = result.get("ingest"), result.get("incremental"), result.get("neo4j") or result.get("traverse")
    values: dict[str, float | None] = {}
    if ing:
        values |= {
            "ingest-upload": ing["uploadSeconds"],
            "ingest-e2e": ing["endToEndSeconds"],
            "ingest-extraction": step_seconds(ing, "extract-artifact-versions"),
            "ingest-tlr": step_seconds(ing, "recover-trace-links"),
            "detection": step_seconds(ing, "detect-inconsistencies"),
        }
    if inc:
        values["incremental-e2e"] = inc["endToEndSeconds"]
        if "impact" in inc:
            values["impact-depth2"] = inc["impact"]["maxSeconds"]
    if kg:
        last = kg["steps"][-1]
        values |= {
            "query-bolt-p50": kg["bolt"]["p50Ms"],
            "query-bolt-p95": kg["bolt"]["p95Ms"],
            "query-http-p95": kg["http"]["p95Ms"],
            "neo4j-memory": last["memoryMiB"],
            "neo4j-bytes-per-node": round(last["memoryMiB"] * 1024 / max(1, last["vertices"]), 2),
            "snapshot-size": kg["snapshot"]["sizeMiB"],
            "snapshot-time": kg["snapshot"]["seconds"],
        }
    mem = result.get("containers", {})
    if mem:
        values["container-memory"] = max(round(100 * v["peakMiB"] / v["limitMiB"], 1) for v in mem.values())
    work = result.get("workload")
    ref_docs, ref_models = file_mix(1000)[1:3]
    ref = {"documents": ref_docs, "models": ref_models, "pairs": ref_docs * ref_models, "delta": REF_DELTA}
    rows = []
    for key, (unit, limit) in BUDGET.items():
        value = values.get(key)
        verdict = "NOT RUN" if value is None else ("PASS" if value <= limit else "FAIL")
        row: dict[str, Any] = {"id": key, "unit": unit, "limit": limit, "value": value, "verdict": verdict}
        if key in PER_UNIT and work:
            label, units = PER_UNIT[key]
            per_limit = round(limit / units(ref), 4)
            per_value = None if value is None else round(value / units(work), 4)
            per_verdict = "NOT RUN" if per_value is None else ("PASS" if per_value <= per_limit else "FAIL")
            row["absoluteVerdict"] = verdict
            row["verdict"] = per_verdict
            row["perUnit"] = {"unit": label, "limit": per_limit, "value": per_value, "verdict": per_verdict}
        rows.append(row)
    return rows


def workflow_failures(result: dict[str, Any]) -> list[str]:
    """Workflows of the ingest phases that did not end with SUCCEEDED (a timeout counts)."""
    bad = []
    for name in ("ingest", "incremental"):
        phase = result.get(name)
        if phase and phase["timedOut"]:
            bad.append(f"{name}: timed out")
        for w in (phase or {}).get("workflows", []):
            if w["status"] != "SUCCEEDED":
                bad.append(f"{name}: {w['status']}")
    return bad


def table(rows: list[dict[str, Any]]) -> str:
    lines = [f"{'budget item':26} {'limit':>8} {'measured':>10}  unit             verdict"]
    lines += [
        f"{r['id']:26} {r['limit']:>8} {'-' if r['value'] is None else r['value']:>10}  {r['unit']:16} {r['verdict']}"
        for r in rows
    ]
    for r in rows:
        if "perUnit" in r:
            u = r["perUnit"]
            lines.append(
                f"  per unit {r['id']:17} {u['limit']:>8} {'-' if u['value'] is None else u['value']:>10}  "
                f"{u['unit']:16} {u['verdict']} (absolute {r['limit']} s: {r['absoluteVerdict']})"
            )
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0] if __doc__ else None)
    ap.add_argument(
        "--files", type=int, default=1000, help="files of the synthetic project (changed files of ingest 1)"
    )
    ap.add_argument("--delta", type=int, default=100, help="files changed for the incremental ingest (0: skip)")
    ap.add_argument("--kg-nodes", type=int, default=200_000, help="seeded KG size for memory and query latency")
    ap.add_argument("--reps", type=int, default=3, help="repetitions of the query set")
    ap.add_argument("--timeout", type=float, default=3600, help="seconds per workflow")
    ap.add_argument("--out", type=Path, default=ROOT / ".work/perf/result.json")
    ap.add_argument("--keep", action="store_true", help="leave project sandman-perf running")
    args = ap.parse_args(argv)
    assert PROJECT != "sandman"

    from kg_canonical_export import connect

    tmp = Path(tempfile.mkdtemp(prefix="sandman-perf-"))
    comp = Compose(tmp, args.keep)
    comp.prepare()
    sampler = Sampler()
    result: dict[str, Any] = {
        "date": datetime.now().astimezone().isoformat(timespec="seconds"),
        "machine": {"platform": platform.platform(), "cpus": os.cpu_count()},
        "files": args.files,
        "delta": args.delta,
    }
    try:
        result["startSeconds"] = round(comp.up(), 1)
        info = subprocess.run(
            ["docker", "info", "--format", "{{.MemTotal}} {{.NCPU}} {{.ServerVersion}}"], capture_output=True, text=True
        )
        total, cpus, version = info.stdout.split()
        result["docker"] = {"memGiB": round(int(total) / 2**30, 1), "cpus": int(cpus), "version": version}
        sampler.start()
        sampler.snapshot()
        result["idleMiB"] = dict(sampler.peak)
        os.environ["SANDMAN_E2E_URL"] = HTTP
        import test_walking_skeleton as e2e

        stack = e2e.Stack(project="perf")
        known: set[str] = set()
        src = tmp / "project"
        result["workload"] = count_workload(generate(src, args.files), src, args.delta)
        result["ingest"] = ingest_phase(stack, src, "perf-1", known, args.timeout)
        result["ingest"]["impact"] = impact_latency(stack, result["ingest"]["ingestionId"], args.reps)
        if args.delta:
            rng = random.Random(1)
            for path in rng.sample(sorted(src.glob("src/main/java/**/*.java")), args.delta):
                path.write_text(path.read_text().rstrip()[:-1] + "    public int extra(int x) { return x; }\n}\n")
            result["incremental"] = ingest_phase(stack, src, "perf-2", known, args.timeout)
            result["incremental"]["impact"] = impact_latency(stack, result["incremental"]["ingestionId"], args.reps)
        with connect(BOLT) as driver:
            steps = [{"copies": 0, **storage_info(driver)}]
            steps += seed_clones(driver, args.kg_nodes, steps[0]["vertices"])
            copies = steps[-1]["copies"]
            result["neo4j"] = {
                "steps": steps,
                "bolt": query_latency(driver, copies, args.reps),
                "http": http_latency(stack, 20),
                "snapshot": snapshot_size(driver, comp),
            }
        sampler.stop.set()
        sampler.join()
        result["containers"] = {
            k: {"peakMiB": round(v, 1), "limitMiB": round(sampler.limit[k], 1)} for k, v in sorted(sampler.peak.items())
        }
        result["oomKilled"] = oom_killed()
    finally:
        sampler.stop.set()
        comp.down()
        shutil.rmtree(tmp, ignore_errors=True)
        args.out.parent.mkdir(parents=True, exist_ok=True)
        result["budget"] = evaluate(result)
        result["workflowFailures"] = workflow_failures(result)
        args.out.write_text(json.dumps(result, indent=1) + "\n")
    print(table(result["budget"]))
    print(f"result: {args.out}")
    if result["workflowFailures"]:
        print("workflows not SUCCEEDED: " + "; ".join(result["workflowFailures"]))
    return (
        1
        if result["oomKilled"] or result["workflowFailures"] or any(r["verdict"] == "FAIL" for r in result["budget"])
        else 0
    )


if __name__ == "__main__":
    raise SystemExit(main())
