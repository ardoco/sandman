---
status: accepted
date: 2026-10-06
---

# Graph database: Memgraph Community

## Context and Problem Statement

The task prescribes Memgraph as knowledge graph. Memgraph Community is licensed under BSL 1.1 (source-available, not OSI open source; each version converts to Apache-2.0 at its change date), while the project prefers open source and avoids Enterprise features (Q-10). The user chose to keep Memgraph because speed is key and considers Neo4j slow (Q-11) and asked to look for alternatives. Which graph database do we use, and what is the fallback?

## Decision Drivers

* Query and write latency for interactive use and agent batch writes (graphs ≤ ~200k nodes per project, several projects).
* Cypher over Bolt with the official Neo4j drivers (Python and Java) — no driver rewrites, LLM-generated Cypher works.
* Multi-statement ACID transactions and read-only transactions (query guard, ADR-0009).
* License: OSI preferred; free features sufficient (no Enterprise).
* Maturity and maintenance.

## Considered Options

Research 2026-10-06 (GitHub metadata, vendor docs, published benchmarks):

* Memgraph Community 3.13 (BSL 1.1, in-memory, Bolt)
* Neo4j Community (GPL-3.0, Bolt, reference Cypher)
* ArcadeDB (Apache-2.0, Bolt 4.4/5.x with certified Neo4j drivers per vendor CI, native openCypher engine with 97.8 % TCK per vendor, multi-model, JVM, disk with cache)
* FalkorDB (SSPL-1.0, Redis module, in-memory)
* Screened out: Kùzu (archived 2025-10) and its fork LadybugDB (embedded, schema-first, no production Bolt server); Apache AGE (Cypher only inside SQL, no Bolt); NebulaGraph (nGQL, no Bolt, no release since 2024-05); TuGraph (Bolt caveats, slowing releases); HugeGraph (Gremlin-first); DuckPGQ (SQL/PGQ only); Grafeo and Engram (< 1 year old, watch list).

## Decision Outcome

Chosen option: "Memgraph Community", because it is the user's preference for speed, it is in-memory, speaks Bolt with the Neo4j drivers, supports multi-statement transactions, read-access transactions, constraints, triggers, vector and text indexes in Community, and is prescribed by the task. Internal research use fits the BSL "internal business purposes" grant; the repository references the official image and does not redistribute Memgraph.

**Fallback: ArcadeDB** (first) — the only OSI-licensed candidate combining Bolt with certified Neo4j drivers, near-complete openCypher, free multi-database and an active release cadence. **Second fallback: Neo4j Community** (maximum compatibility, GPL-3.0, single database, uniqueness constraints only).

Evidence caveat: the speed driver is not backed by independent data for our workload size. Vendor benchmarks (Memgraph 2022: Memgraph ahead; FalkorDB: FalkorDB ahead) are biased and old; one 2026 third-party test (AIMultiple, 381k nodes, 80/20 read/write) measured FalkorDB 837 QPS, Neo4j 738 QPS and Memgraph 467 QPS with undisclosed tuning; an academic study (KubeGraphBench 2026) reports Memgraph ahead on write-heavy loads and on small graphs. Therefore task **T1.8** benchmarks Memgraph, Neo4j Community and ArcadeDB on SANDMAN's own workload; the decision is revisited only if Memgraph is clearly slower or its license terms change.

### Consequences

* Good, because fast in-memory engine with the features we use, no driver changes.
* Good, because portability is kept: contract tests use portable Cypher; Engine-specific constructs stay in one place (query-service guard).
* Bad, because BSL is not OSI; distribution to third parties as part of a product would need a license review.
* Bad, because Community lacks multi-tenancy and RBAC (projects share one database; isolation limits in ADR-0013).
* Bad, because the whole graph must fit in RAM (retention, Stage 1 §4.2).

### Confirmation

T1.8 benchmark report (latency p50/p95 for the walking-skeleton and M1 workloads, ingestion throughput, memory) with all three engines; contract test suite runs green against the fallback (ArcadeDB) at least once per milestone (nightly job, non-blocking).

## Pros and Cons of the Options

### Memgraph Community

* Good, because in-memory speed (write-heavy advantage per academic study), Bolt, triggers/vector/text in Community.
* Bad, because BSL, no multi-tenancy/RBAC, RAM-bound.

### Neo4j Community

* Good, because reference Cypher and drivers, OSI (GPL-3.0), competitive in the 2026 third-party test.
* Bad, because single database, only uniqueness constraints, no RBAC; perceived slower by the user.

### ArcadeDB

* Good, because Apache-2.0, Bolt with certified drivers, multi-database free, vector support.
* Bad, because JVM/disk-based, young Cypher engine, schema introspection procedures undocumented, all compatibility numbers vendor-reported.

### FalkorDB

* Good, because fast in published (vendor and third-party) tests, multi-graph per instance.
* Bad, because SSPL (not OSI), Bolt experimental, no multi-statement transactions (conflicts with batch writes and driver transaction semantics).

## More Information

* Related: ADR-0005, ADR-0009, ADR-0013.
* Sources: research notes summarized in the Stage 1/3 documents (2026-10-06).

## Amendments

* 2026-10-06, review decision D-7 (R-052): the three-way benchmark (T1.8) and the nightly ArcadeDB job are dropped. Memgraph is checked against the T5.4 performance budget; the fallback order (ArcadeDB, Neo4j) is revisited only if it fails or the license changes. Memory: `--memory-limit` below the container limit (deployment).
* 2026-10-18, review item R-009: NFR-13 (Stage 1 §3) now names the BSL exception for Memgraph Community. It runs as a separate service from the official image and is not redistributed. The decision is unchanged.
* 2026-10-18, T5.4 performance budget: Memgraph passes. At 200 000 nodes it used 537 MiB resident, the Bolt p95 was 18.5 ms, the HTTP p95 was 42 ms, and the snapshot had 144 MiB (`docs/tasks/T5.4-performance-budget.md`). The fallback (ArcadeDB, Neo4j) is not started. The decision is unchanged. The ingest budget items fail because of ArDoCo, not because of the database (follow-up F-1).
* 2026-10-19, T5.4 follow-up F-2: the four ingest time items (`ingest-e2e`, `ingest-tlr`, `detection`, `incremental-e2e`) are judged per document, per document plus pair, per pair and per changed file. The limits are the absolute limits divided by the reference workload of 1 000 files (200 documents, 10 models, 2 000 pairs, 100 changed files): 4.5 s, 0.218 s, 0.06 s and 3 s. The absolute limits stay in the spec. The reason: the cost of ArDoCo grows with documents times models, so a file count alone does not describe the load, and the 1 000 file run does not end in 2 hours with `transarc`. The Memgraph items and the Memgraph decision are unchanged. The harness fails a run if a workflow does not end with SUCCEEDED (`docs/tasks/T5.4-performance-budget.md`).
* 2026-11-06, replacement of Memgraph by Truespar Traverse 0.9.1 (checks in `spikes/traverse/`). Reason: Memgraph Community is BSL 1.1 (see Context) and the project prefers a store without that licence. Traverse speaks Bolt and openCypher, so the contract tests, the guard and the drivers stay. Memgraph stays only as a reference; the T0.4 spike files are unchanged. Consequences:
  * Traverse is version 0.9.x. Expect breaking changes and bugs. The image is pinned by digest.
  * The image exists for amd64 only. On arm64 hosts it runs emulated.
  * There is no per-query memory limit. The server flag `--query-memory-limit` applies to all queries. The guard still rejects a user-written `QUERY MEMORY LIMIT`. The agents map the error code `Neo.TransientError.General.MemoryPoolOutOfMemoryError` to the non-retried memory-limit error.
  * Vector dimension is not validated by the index. The embedding writer checks the dimension (2560 since 2026-11-13, see ADR-0018). Verified on 2026-11-13 with Traverse 0.9.1 (image `truespar/traverse@sha256:e39b5739…`): the index `element_embedding` (cosine) is created with 2560 and 4096 dimensions. Traverse also accepts 4097 and 100000, so no limit was found. A node with a 2560-dimension vector is written and found by `db.index.vector.queryNodes`. The index does not reject a 768-dimension vector. `SHOW VECTOR INDEXES` has no dimension column (`name`, `type`, `entityType`, `labelsOrTypes`, `properties`), so `init_schema` cannot compare dimensions. `init_schema` does not compare the dimension of an existing index with the configured one. An existing index of 768 dimensions must be dropped and created again (docs/user/operations.md).
  * The image has no shell and no healthcheck tool. A sidecar service `traverse-health` checks `GET /api/ready`.
  * `SHOW STORAGE INFO` is replaced by `GET /api/health`. `CREATE SNAPSHOT` is replaced by `POST /api/save` plus a copy of `/data/traverse.tvdb`.
  * `CREATE INDEX` and `CREATE VECTOR INDEX` have no `IF NOT EXISTS`. `init_schema` ignores the error "already exists".
  * In a read transaction, Traverse rejects any query text that contains the words drop, set, delete, create, merge or remove, also in string literals. Use parameters.
  * The Java Neo4j driver rejects a server that does not identify as Neo4j. The server flag `--server-agent Neo4j/5.26.0` is the workaround.
  * Licence decision and check, 2026-11-07: Traverse is dual-licensed MIT OR Apache-2.0 (repository `github.com/truespar/traverse`, PyPI `traverse-http` 0.9.1). This project takes the MIT option. MIT is compatible with the repository licence AGPL-3.0. Third-party parts keep their own licences (THIRD-PARTY-NOTICES). Container check of the pinned image `truespar/traverse@sha256:e39b5739…`: the startup banner prints "v0.9.1" and "MIT OR Apache-2.0". The log shows no licence-key, trial or limit notice. Auth is disabled by default. The image contains no LICENSE or THIRD-PARTY-NOTICES file. Not verified: that the image is built from the public source, and whether a hidden limit applies at high node or edge counts. Before a release, read the LICENSE and THIRD-PARTY-NOTICES files of the pinned version in the source repository.
  * Fallback order if Traverse fails: ArcadeDB, then Neo4j.
  * A unique constraint makes inserts slow on Traverse. The cost grows faster than the node count. The batch size has no effect. Keep the constraints in the normal ingest path (ADR-0005). Only the `make perf` filler creates them after the bulk load.
* 2026-12-27, replacement of Truespar Traverse 0.9.1 by **Neo4j 5.26 Community** (`neo4j:5.26-community@sha256:1d8d184679210c332c1ce719bc6b4d17dbed03ee80c419d0c10296fe6ecf3fd5`, GPL-3.0, native `linux/arm64` and `linux/amd64`). Reason: 200 000-node benchmarks (NFR-15 scale, 229 benchmark project clones, 580 744 edges) showed that Traverse 0.9.1's unique-constraint linear scan degrades inserts to ~25 nodes/s (~20 s per 500 elements; >60 s rollback on 2 000 elements) while Traverse also lacks composite range indexes and runs amd64-emulated on arm64. Tuned Neo4j 5.26 Community (`512m–1536m` heap, `512m` pagecache, G1GC, `256m` per-transaction memory cap, `100M` tx-log retention, plus secondary-label and composite range indexes in `contracts/kg/init.cypher`) outperformed Traverse across every workload while keeping all 10 unique constraints active:
  * **Writes at 200k nodes (with unique constraints):** 500 elements via `MERGE` in 20–38 ms (vs. 19–21 s on Traverse, ~900× faster); 25 per-file transactions in 0.16 s (vs. 21.5 s).
  * **NL benchmark queries (156 gold queries × 3):** p50 1.41 ms, p95 2.75 ms, max 5.17 ms, 0 errors (vs. Traverse-opt 2.36 / 4.35 / 432.6 ms and Traverse-base 9 timeouts >10 s).
  * **Concurrent reads (8 workers):** 1 042 QPS with tuned `512m–1.5g` heap / `512m` pagecache (1 335 QPS with `2g`/`2g`) vs. 338 QPS on Traverse-opt.
  * **Vector search (1 000 × 2 560-dim cosine):** 2.6 s write, 6.8 ms p50 / 8.8 ms p95 query (vs. Traverse 4.8 s write, 15.3 / 17.7 ms query).
  * **Memory and disk at 200k nodes:** 1 298 MiB (6.64 KiB/node; 1 390 MiB with 1 000 vectors), well inside the T5.4 4 096 MiB / 16 KiB budget; 131 MiB store on disk.
  * **Compatibility:** all 154 SANDMAN Python KG integration and security isolation tests passed unchanged against Neo4j 5.26 Community, including `Neo.TransientError.General.MemoryPoolOutOfMemoryError`, read-transaction write rejection, `asOf`, impact, traceview, and `init.cypher` idempotency.
  * **Operational consequences:**
    * The `traverse-health` sidecar and `--server-agent` workaround are removed; Neo4j uses its built-in HTTP `7474` healthcheck (`wget`) and native `arm64`/`amd64` images.
    * Dashboard health and memory polling runs directly over Bolt (`count(n)`, `count(r)`, and `CALL dbms.queryJmx('java.lang:type=Memory')`), removing `traverse_api_key` and `traverse.toml`.
    * Because Neo4j Community lacks online backup, `scripts/backup.sh` briefly stops only the `neo4j` container, streams a crash-consistent `neo4j-admin database dump neo4j --to-stdout` archive (`neo4j.dump`), and restarts `neo4j` via a cleanup trap; `scripts/restore.sh` restores via `neo4j-admin database load neo4j --from-stdin --overwrite-destination=true`.
    * Licence: Neo4j Community is GPL-3.0 (OSI-approved), compatible with SANDMAN's AGPL-3.0 and external service deployment.
