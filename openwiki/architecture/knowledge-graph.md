---
type: architecture
title: Knowledge Graph Schema and Persistence
description: The Truespar Traverse knowledge graph contract — node labels and relationships from contracts/kg/schema.yaml, the single-writer-per-node-type rule, active-facts visibility, Run provenance, and the deterministic id/key/fingerprint conventions that make re-runs idempotent.
tags: [knowledge-graph, traverse, schema, provenance, persistence]
sources:
  - id: openwiki-source-54c763813e18742934fc28a9
    resource: repo://adr/0005-kg-schema-provenance-versioning.md
  - id: openwiki-source-0517edf830038334c945fc75
    resource: repo://adr/0014-graph-database.md
  - id: openwiki-source-b7350de7aeb59ad28a4a509c
    resource: repo://contracts/kg/init.cypher
  - id: openwiki-source-60dc76e4e54349aa6793a8db
    resource: repo://contracts/kg/schema.yaml
  - id: openwiki-source-dfcb9751d73c103425cc2459
    resource: repo://libs/java/agent-lib/src/main/java/edu/kit/kastel/mcse/ardoco/sandman/agent/KgClient.java
  - id: openwiki-source-a3bb26f7bfcc407951a6ac4a
    resource: repo://libs/python/sandman-agent/src/sandman_agent/kg.py
generated: { by: "claude-code", at: "2026-11-15T13:04:40.428Z" }
verified:
  - by: openwiki/0.7.3
    at: 2026-11-15T13:04:40.428Z
---

# Knowledge Graph Schema and Persistence

SANDMAN persists all extracted facts (artifacts, elements, trace links, inconsistencies, decisions) in a **Truespar Traverse** graph database (ADR-0014, replacing Memgraph on 2026-11-06). Traverse speaks Bolt and openCypher, so the official Neo4j drivers, the Cypher guard and the contract tests stay. The graph is governed by an explicit, versioned contract, `contracts/kg/schema.yaml` (currently `version: 0.11.0`), which is the source of truth for writers, contract tests, and the NL-to-Cypher prompt.

## Design decisions

The schema follows ADR-0005's choices **L1 + P1 + V1**, plus a **single-writer rule**:

1. **L1 — reified trace links.** Links are `TraceLink` nodes with `SOURCE`/`TARGET` edges to `Element`, not relationships between elements. This lets several approaches produce links for the same pair, gives each link confidence/status/origin properties, and lets `Inconsistency` nodes reference links via `INVOLVES`.
2. **P1 — `Run` provenance nodes.** Every fact node carries `projectId` and `runId` plus an incoming `PRODUCED` (or `DETECTED`) edge from its `Run`. Failed runs can be cleaned up by `runId`.
3. **V1 — immutable artifact-version snapshots.** Each content change creates a new immutable `ArtifactVersion` holding its own element set. Earlier experiment results stay queryable after artifacts change.

**Store choice (ADR-0014).** Memgraph Community is BSL 1.1, so the project replaced it by Traverse 0.9.x (MIT OR Apache-2.0; the project takes MIT). The image is pinned by digest. Traverse is pre-1.0, so breaking changes are expected. The fallback order is ArcadeDB, then Neo4j. Two Traverse behaviors matter for writers and readers: a unique constraint makes bulk inserts slow, so the normal ingest path keeps the constraints and only the `make perf` filler creates them after the load; and a read transaction rejects any query text that contains the words drop, set, delete, create, merge or remove, even in string literals, so callers pass parameters.

## Node types and ownership

The schema declares a closed vocabulary of node labels. Each node type has exactly **one owning component** (the single-writer rule):

| Node type | Owner | Purpose |
|---|---|---|
| `Project` | extraction-agent | Analysed software project (`id` = slug; `ingestionSeq` = last ingestion sequence) |
| `Ingestion` | extraction-agent | One intake request; `ing_` id, per-project `seq`, `kindCounts` and `warnings`, records `ACTIVATED`/`DELETED` state changes |
| `Artifact` | extraction-agent | A file identified by path; `deletedAt`, `origin` (derived artifacts), and the classification fields `kindSource`, `kindReason`, `kindWeak`, `classifierVersion` |
| `ArtifactVersion` | extraction-agent | Immutable content at one point in time (`ver_` id, `contentHash`, `storageUri`); `derivedFrom` and `derivationRunId` for derived versions |
| `Element` | extraction-agent | Extracted unit of a version; carries exactly one secondary label |
| `Concept` | extraction-agent | LLM-extracted named concept mentioned in elements |
| `TraceLink` | tlr-agent (co-owned: extraction-agent writes `explicit-reference` and `user-declared` links only) | Candidate/confirmed/rejected link between two elements; review fields `reviewedBy`, `reviewedAt`, `reviewReason`, `reviewOrigin` |
| `Inconsistency` | inconsistency-agent | Potential inconsistency with lifecycle status (ADR-0007) |
| `StatusChange` | inconsistency-agent | Lifecycle transitions, actor-tagged; `cause` (triage cause, user transitions only) and an optional `from` |
| `Run` | each writer for its own runs | One invocation of an agent tool; `mixedModels` flags runs that used several models |
| `SchemaVersion` | kg-migrate (`init.cypher`) | Singleton node `id: 'kg'` that records the applied schema step |

`Element` carries exactly one of the secondary labels `Requirement`, `TextUnit`, `ModelElement`, `CodeUnit`, `TestCase`, `Decision`; its `kind` selects the variant. `Decision` elements come from ADR files and carry `decisionStatus` and `decisionDate`. Other optional element properties: `aliases` (alias elements from `sandman-knowledge.yaml`), `inferred` (model elements of a derived artifact version), `references` (unresolved explicit-reference texts, re-resolved after every ingestion), and the required `contentHash`. The internal properties `embedding` (2560 dimensions) and `embeddingModel` back the vector index `element_embedding`. The `Run` node records full provenance: agent and version, skill, tool and toolVersion, logical `model` and `resolvedModel`, parameters (JSON), prompt ids, `inputKey`, workflow/task ids, `replayMode`, token usage, and `status` (`running`/`completed`/`partial`/`failed`).

```mermaid
erDiagram
    Project ||--o{ Artifact : has
    Project ||--o{ Ingestion : has
    Ingestion ||--o{ ArtifactVersion : activates
    Ingestion ||--o{ Artifact : deletes
    Artifact ||--o{ ArtifactVersion : has_version
    Artifact ||--o| ArtifactVersion : current_version
    ArtifactVersion ||--o{ Element : has_element
    Element ||--o{ Element : contains
    Element ||--o{ Element : depends_on
    Element ||--o{ Element : provides
    Element ||--o{ Element : requires
    Element ||--o{ Concept : mentions
    TraceLink }o--|| Element : sources
    TraceLink }o--|| Element : targets
    Inconsistency }o--o{ Element : involves
    Inconsistency }o--o{ TraceLink : involves
    Inconsistency ||--o{ StatusChange : has_status_change
    Run ||--o{ ArtifactVersion : uses
    Run ||--o{ Element : produces
    Run ||--o{ Concept : produces
    Run ||--o{ TraceLink : produces
    Run ||--o{ Inconsistency : detects
```

`CURRENT_VERSION` points from an `Artifact` to at most one `ArtifactVersion`; `HAS_ELEMENT` connects a version to its elements; `CONTAINS`/`DEPENDS_ON`/`PROVIDES`/`REQUIRES` relate elements; `INVOLVES` connects an `Inconsistency` to elements and trace links (with a `role`); `USED` records which artifact versions a Run consumed.

## Deterministic ids, keys, fingerprints and derivations

Idempotency rests on conventions in `schema.yaml` (`ids`, `keys`, `fingerprint`, `evidence_hash`, `reserved_paths`, `derivations`):

- **Ids**: `stableId(...)` per `common.schema.json#/$defs/StableId` (`prefix_hex32`): `art_` = stableId(projectId, path), `ver_` = stableId(artifactId, contentHash), `el_` = stableId(artifactVersionId, localKey), `tl_` = stableId(approach, approachVersion, configHash, sourceId, targetId), `inc_` = stableId(projectId, fingerprint), `ing_` = stableId(projectId, seq), `con_` = stableId(projectId, normalizedName). Only **Run ids are random**.
- **Element keys**: `Element.key = artifactId + '#' + localKey`, stable across versions. TextUnit local keys are content-based, so inserting text does not change other keys.
- **Fingerprints** (for `Inconsistency`): sha256 of the type, the detector id without version, and the involved keys sorted byte-wise and joined by U+001F.
- **`evidence_hash`**: `Inconsistency.evidenceHash` is the sha256 over the sorted set of `key=contentHash` pairs of all involved elements (for a trace link, both endpoints). `Element.contentHash` is therefore required.
- **`derivations`**: `Run.inputKey` is sha256 of the RFC 8785 canonical JSON of input, tool and config hash (plus prompt ids). The orchestrator `actionKey` hashes agent, skill, input and trigger id. Contract vectors live in `contracts/conformance/vectors.json`.
- **Reserved paths**: the prefix `.sandman/` is reserved for system-derived artifacts (`Artifact.origin = derived`). Intake rejects a manifest path under it, and a full snapshot never deletes a derived artifact. The root file `sandman-knowledge.yaml` carries user-declared aliases and links.

Timestamps are ISO-8601 UTC strings.

## Current elements and active facts

- **current** (`conventions.current`): an element is current iff `(:Artifact)-[:CURRENT_VERSION]->(:ArtifactVersion)-[:HAS_ELEMENT]->(element)`. A link is current iff `active = true` **and both endpoints are current**.
- **active_facts** (`conventions.active_facts`): *readers never see facts of unfinished runs.*
  - The **extraction-agent** writes the complete element set of one artifact version in **one transaction**; re-extraction replaces the set.
  - The **tlr-agent** writes trace links in batches with `active = false` and **activates them in the run's final transaction**, which also deactivates earlier links of the same approach between the run's source and target versions.
  - The **inconsistency-agent** writes one detection run in one transaction.

Readers never need to check `Run.status`. A path that reverts to earlier content re-activates the existing version.

## Persistence access: KgClient (Java and Python)

Both agent stacks access Traverse over Bolt via the official Neo4j drivers with a shared `KgClient` shape (`KgClient.java`, `sandman_agent/kg.py`):

- **`read()`** runs in a **read transaction** that rejects writes, which is also the basis of the Cypher query guard (see [/openwiki/concepts/cypher-guard.md]). A read whose rows feed an LLM must end in `ORDER BY` on a stable key.
- **`write()` / `writeTx()`** run in **write transactions**; the driver retries transient errors automatically.
- **`initSchema(cypher_file)`** executes `contracts/kg/init.cypher` statement by statement, stripping `//` comment lines and splitting on `;`. It ignores an "already exists" error, because `CREATE INDEX` and `CREATE VECTOR INDEX` have no `IF NOT EXISTS` on Traverse.

### MemoryLimitError is never retried

Traverse reports a query that hits its memory limit as the transient error `Neo.TransientError.General.MemoryPoolOutOfMemoryError`, so the driver's retry loop would retry it and allocate memory again. Both clients wrap every transaction in `noRetryOnMemoryLimit` / `_no_retry_on_memory_limit`, which re-raises it as a `MemoryLimitException` (Java) / `MemoryLimitError` (Python) outside the driver's retry loop. Deployment starts Traverse with `--query-memory-limit` so the error surfaces as a real failure instead of an OOM kill.

### Run provenance recording

The Python `RunRecorder` (`sandman_agent/kg.py`) creates a running `Run` with its `USED` edges in one write, then marks it `completed`/`partial` or `failed`. `cleanup_stale(input_key)` marks non-completed runs with that input key `failed` and detaches/deletes the facts they produced, so aborted runs leave no visible garbage.

## Schema initialization and evolution

`contracts/kg/init.cypher` creates a unique `id` constraint (`CREATE CONSTRAINT c_<Label>_id IF NOT EXISTS FOR (n:<Label>) REQUIRE n.id IS UNIQUE`) for `Project`, `Ingestion`, `Artifact`, `ArtifactVersion`, `Element`, `Concept`, `TraceLink`, `Inconsistency`, `Run` and `SchemaVersion`. It adds single-property indexes (`:Element(key)`, `:Element(projectId)`, `:Inconsistency(fingerprint)`, `:Run(inputKey)`, several `projectId`s) and the cosine vector index `element_embedding` (2560 dimensions). It ends with `SchemaVersion` bumps. It is applied at startup of each writer (by the kg-migrate service). The index does not validate the vector dimension, and `init_schema` cannot compare it, so a changed dimension needs a manual drop and re-create.

Schema evolution is versioned (`schema.yaml` header): **additive changes bump the minor version**; **renames or removals require a major version bump plus a migration script**. The header changelog runs from 0.3.0 to 0.11.0.

## Traverse dialect notes

Cypher in the repo follows `dialect_notes` in the schema:

- **No pattern expressions inside `size()`**: use `OPTIONAL MATCH` + `count()`.
- **Vector search**: `CALL db.index.vector.queryNodes('element_embedding', k, $vector) YIELD node, score`. It has no pre-filter, so filter by `projectId` afterwards and over-fetch `k`.
- **Internal ids (`id()` / `elementId()`) are not stable**: always match on the `id` property.

## Relationships to other components

- The **extraction-agent** ([/openwiki/services/extraction-agent.md]) owns Project/Ingestion/Artifact/ArtifactVersion/Element/Concept, and writes `explicit-reference` and `user-declared` trace links.
- The **tlr-agent** ([/openwiki/services/tlr-agent.md]) owns `TraceLink` nodes and the inactive-batch to final-activation discipline.
- The **inconsistency-agent** ([/openwiki/services/inconsistency-agent.md]) owns `Inconsistency`/`StatusChange`; see [/openwiki/concepts/inconsistency-lifecycle.md].
- The overall data flow is in [/openwiki/workflows/analysis-pipeline.md].
