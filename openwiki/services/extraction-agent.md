---
type: "Reference"
title: "Extraction Agent"
description: The extraction-agent service. It registers projects, ingests artifact snapshots, extracts elements and explicit-reference links, enriches and embeds elements, derives architecture models, and prunes old versions. It covers the REST API, the A2A skills, safety limits, events and tests.
tags: [extraction-agent, ingestion, extraction, enrichment, embedding, a2a, python]
openwiki_generated: true
sources:
  - id: openwiki-source-03fee8bf0f98594bb808898e
    resource: repo://config/extraction/embedding.yaml
  - id: openwiki-source-e0fc710763c94242112efced
    resource: repo://config/extraction/enrichment.yaml
  - id: openwiki-source-b94b42f21da46b11f148864a
    resource: repo://config/extraction/plugins.yaml
  - id: openwiki-source-46056da07ca9053478646d14
    resource: repo://services/extraction-agent/src/sandman_extraction/app.py
  - id: openwiki-source-44afed0c38c4ed78ddb11e98
    resource: repo://services/extraction-agent/src/sandman_extraction/derive.py
  - id: openwiki-source-9d194514fb722f5787d0f96a
    resource: repo://services/extraction-agent/src/sandman_extraction/embed.py
  - id: openwiki-source-0f3d99fa3fc5b7b3852b86ff
    resource: repo://services/extraction-agent/src/sandman_extraction/enrich.py
  - id: openwiki-source-96b25ef1d96737a3f8cf032b
    resource: repo://services/extraction-agent/src/sandman_extraction/extract.py
  - id: openwiki-source-e6983534cddb7cfcb27d6076
    resource: repo://services/extraction-agent/src/sandman_extraction/ingest.py
  - id: openwiki-source-024cc6ea2e6730ada93809bd
    resource: repo://services/extraction-agent/src/sandman_extraction/prune.py
  - id: openwiki-source-bdc43f3f8fc5d6cd9bd23c16
    resource: repo://services/extraction-agent/tests/test_extraction.py
  - id: openwiki-source-ee280b4c1b8bb80abff3a769
    resource: repo://services/extraction-agent/tests/test_golden.py
generated: { by: "claude-code", at: "2026-11-15T13:04:40.428Z" }
verified:
  - by: openwiki/0.7.3
    at: 2026-11-15T13:04:40.428Z
---

# Extraction Agent

The extraction-agent (`sandman-extraction`) is the intake boundary of SANDMAN. It registers projects. It ingests artifact snapshots (full or partial) into the artifact store and the knowledge graph. It extracts structural facts for artifact versions: elements, explicit-reference trace links and relations between elements. It owns the `Project`, `Artifact`, `ArtifactVersion` and `Element` nodes. Other agents read the structural layer. Only this service and its plugins write it.

<!-- openwiki: broken internal link [/openwiki/services/query-service.md] link "/openwiki/services/query-service.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
One ASGI app serves the REST intake API (`/v1/...`) and the A2A skills (mounted at `/`). Start it with `uvicorn --factory sandman_extraction.app:create_app`. Other services call the skills as an agent. The CLI and the [query service](/openwiki/services/query-service.md) use REST.

## Responsibilities

| Responsibility | Where |
|---|---|
| Project registration (name and fixed `llmPolicy`) | `PUT /v1/projects/{projectId}` |
| Deduplicating snapshot upload | `ingestions/check` and `ingestions` in `ingest.py` |
| Graph schema init and stream setup | `Service.start` |
| Skill `extract-artifact-versions` | `extract.py` with `builtin.py`, `enrich.py`, `embed.py` |
| Skill `derive-architecture-model` | `derive.py` |
| Skill `prune-artifact-data` | `prune.py` |
| Event `sandman.ingestion.completed` with retry | `ingest.publish`, `republish_pending` |

## Service state and startup

`Service` needs the settings `kg_uri`, `nats_url` and `artifact_store`. It loads four config files from `config/extraction/` and keeps the sha256 of each as a config hash:

| File | Use | Default if missing |
|---|---|---|
| `plugins.yaml` | Plugins, explicit-reference patterns, built-in extractor and converter timeout | required |
| `enrichment.yaml` | LLM summaries and concepts | enrichment off |
| `embedding.yaml` | Element embeddings | embedding off (also off in the committed file) |
| `model-derivation.yaml` | Limits of the derivation skill | built-in defaults |

<!-- openwiki: broken internal link [/openwiki/services/document-converter.md] link "/openwiki/services/document-converter.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
The service builds a model selector only if the LLM settings (models file, base URL, key) are present. The environment variables `SANDMAN_MAX_ARCHIVE_BYTES` (default 1 GiB) and `SANDMAN_MAX_ENTRY_BYTES` (default 256 MiB) set the upload limits. `SANDMAN_CONVERTER_URL` enables PDF and DOCX conversion through the [document converter](/openwiki/services/document-converter.md).

`Service.start` runs in this order:

1. `kg.init_schema` with `contracts/kg/init.cypher`. This service creates the constraints and indexes for the whole stack.
2. NATS connect and `ensure_stream`.
3. `EventPublisher` creation and `ingest.republish_pending`. If this fails, the service logs the error and retries before the next intake.

`/healthz` is a plain liveness check. `/readyz` runs a read query on Traverse and checks the NATS connection. It answers 503 unless both checks are `ok`. All errors use `application/problem+json`.

## Ingestion flow

```mermaid
sequenceDiagram
    participant C as Caller (CLI or service)
    participant E as extraction-agent
    participant S as ArtifactStore
    participant K as KG (Traverse)
    participant N as NATS JetStream
    C->>E: POST ingestions/check (manifest)
    E->>S: exists? artifact://project/hash
    E-->>C: {missing: [hashes]}
    C->>E: POST ingestions (manifest and/or archive)
    E->>E: republish_pending (before every intake)
    E->>S: store blobs
    E->>K: versioning transaction
    E->>N: publish sandman.ingestion.completed
    E->>K: SET eventPublished = true
    E-->>C: 201 Ingestion
```

`POST .../ingestions/check` returns the hashes that the store does not hold. A repeated upload of an unchanged project sends no data. `POST .../ingestions` is a multipart form with an optional `manifest` JSON string and an optional `archive`. At least one is required. If only an archive is sent, the service hashes every file and builds a partial manifest with no kind rules and no deletions.

### Manifest rules

`Manifest` forbids unknown fields. It has `mode` (`full` or `partial`), `sourceRevision`, `classifierVersion`, `kindRules` (glob, kind, optional format) and `files` (`path` and a 64-hex `sha256`). A manifest has at most 20 000 files and no duplicate path. Kinds are `requirements`, `architecture-doc`, `architecture-model`, `documentation`, `code`, `test`, `build` and `other`.

The server classifies every file with `sandman_agent.classify.resolve`: the kind rules first, then the file head and the path. If the client sends a `classifierVersion` that differs from the server version, the ingestion keeps going and adds a warning. A file that already exists keeps its kind, unless the new verdict comes from a rule, or the new kind is not `other`. Each verdict is stored on the artifact (`kindSource`, `kindReason`, `kindWeak`, `classifierVersion`). Paths under `.sandman/` are reserved for derived artifacts and give `INVALID_INPUT`.

### Safe paths and archive limits

Every path, in the manifest and in an archive, must pass `safe_path`. It must be relative, with forward slashes, and without NUL, drive letters or empty, `.` or `..` segments. `read_archive` accepts zip and tar(.gz). It rejects links, special files, duplicate entries and unsafe paths. It allows at most `2 * 20 000` entries. Tar members also pass `tarfile.data_filter`. The reader takes each entry in bounded steps, so a false zip header or a compression bomb never allocates more than the limits. An oversize archive or entry gives HTTP 400. An archive entry that is not in the manifest, or whose hash differs, gives 422.

### The versioning transaction

`ingest()` stores the blobs first and then updates the graph in one `kg.write_tx`:

1. It increments `Project.ingestionSeq` (404 if the project is missing). The ingestion id is `stable_id("ing", project, seq)`.
2. For every manifest file, it computes the artifact id and the version id `stable_id("ver", artifact, sha256)`. A file whose current version already matches is only counted in `unchangedCount`.
3. It merges the `Artifact` and the `ArtifactVersion`, creates `(Ingestion)-[:ACTIVATED]->(v)` and moves `CURRENT_VERSION`. A revert to known content reactivates the old version.
4. In `full` mode, artifacts that are not in the manifest lose `CURRENT_VERSION`, get `deletedAt` and a `DELETED` edge. A partial ingestion never deletes. A full snapshot never deletes an artifact with origin `derived`.
5. If the knowledge file was deleted, the active `user-declared` links of the project become inactive.

The ingestion also validates a `sandman-knowledge.yaml` in the archive against its schema (`INVALID_INPUT` on error). Only the derivation skill passes `derived` and `retire`, to add and remove derived artifacts through the same transaction.

### Event publication

`eventPublished` starts as `not (items or deleted)`. A no-op ingestion publishes nothing. `publish()` sends `sandman.ingestion.completed` with the event id `uuid5(ingestion id)`, so JetStream removes duplicates. Then it sets `eventPublished = true`. If the publish fails, the route answers 503 "ingestion stored, event not published (re-published later)". The service re-publishes pending events at start and before every intake. The graph transaction never waits for NATS. The flag is the durable outbox marker.

The response follows the OpenAPI `Ingestion` schema and adds `kinds`, the count of files per kind, and `warnings` when they exist. `GET .../ingestions/{ingestionId}` returns the same view.

### Project registration

`PUT /v1/projects/{projectId}` merges a `Project` with `name` and `llmPolicy` (`cloud-allowed` or `local-only`). The id pattern is `^[a-z0-9][a-z0-9-]{1,62}$`. The policy belongs to the project and selects the LLM route of every later LLM call. It is not an ingestion parameter.

## Skill `extract-artifact-versions`

The skill takes `{projectId, artifactVersionIds}` and rewrites the structural facts of these versions. It runs these steps:

<!-- openwiki: broken internal link [/openwiki/services/code-extractor-ardoco.md] link "/openwiki/services/code-extractor-ardoco.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
1. Choose an extractor for each version. A plugin from `plugins.yaml` is used if its `match` lists the kind, the format or a glob of the path. The committed config has one plugin, `code-extractor` for kinds `code`, `test` and `build`. This is [code-extractor-ardoco](/openwiki/services/code-extractor-ardoco.md). Every other version goes to the built-in extractors.
2. Extract with the built-in extractors (`builtin.py`, tool version 2).
3. Match the explicit references.
4. Write elements, links and relations.
5. Enrich and embed the elements.

### Built-in extractors

| Input | Result |
|---|---|
| `requirements` (Markdown, CSV) | file element and one `Requirement` per id heading or row |
| Markdown and text | file, section and sentence `TextUnit` elements with content-based keys |
| PDF and DOCX | the document converter makes Markdown, then the text extractor runs. Line numbers are removed, because they refer to the Markdown. |
| ADR (`adr` format) | the file element becomes a `Decision` with status and date (Nygard and MADR) |
| `sandman-knowledge` file | elements for user-declared names and aliases |
| PCM repository, UML XMI | components and interfaces with `PROVIDES` and `REQUIRES` relations, parsed with `defusedxml` |
| component listing (`Name::Id` lines) | one `ModelElement` per line |
| anything else | one file-level element (`stub_elements`) |

If a built-in extractor raises, the version gets the file-level element, a warning is added and the status is `partial`. With `builtin.enabled: false`, every version gets only the file-level element. A version that a derivation produced marks its `ModelElement` nodes as `inferred`. Warnings per file are capped at 100 entries of 300 characters.

### Explicit references

The patterns in `explicitReferences.patterns` (`REQ-\d+`, `FR-\d+`) run over the content in a worker thread, with a timeout of `timeoutSeconds` (default 30 s). A match belongs to the innermost element that contains its line. A match that only the file element contains belongs to the next element with line numbers. After all element sets are written, each reference to a known `Requirement` key becomes a `TraceLink` with approach `explicit-reference`, confidence 1.0 and status `candidate`. The link runs from the referenced requirement to the referring element. For code and test files, the link type is `implements` or `verifies`. If a plugin returns no references for a file, the service matches the patterns itself. If a requirements artifact changed, `_re_resolve` checks the explicit links of the whole project and writes only the difference. The same step resolves the user-declared links of the knowledge file (approach `user-declared`, status `confirmed`).

### Plugin routing

For each plugin the skill sends the artifacts of the run and `context.currentArtifacts`, the whole current set that the plugin handles. It calls the plugin skill with `A2aPluginClient`, the token of `tokenFile` and the configured timeout. A plugin failure is not fatal. The plugin run is marked failed, a warning is added, the status is `partial`, and the versions get file-level elements. The skill records one `Run` for the built-in extraction and one for each plugin.

### Writes, runs and result

Each version gets one transaction for its elements (`_write_elements`). It replaces the complete element set, removes stale `HAS_ELEMENT` edges and writes `CONTAINS` relations. A second transaction per version (`_write_links`) deactivates the explicit links that are no longer found, activates the found ones and writes the other relations. Every element and link has `(Run)-[:PRODUCED]->` provenance. `cleanup_stale` on the input key (input, tool and config hash) makes a repeated run idempotent. The skill returns `{runId, status, elementCount, explicitLinkCount, pluginRuns, warnings}` and publishes `sandman.extraction.completed`.

### Enrichment and embedding

After extraction, each version goes through two optional steps. Each step has its own `Run` and never changes the extraction result. Only budget exhaustion stops the skill.

| Step | Tool | Behavior |
|---|---|---|
| Enrichment (`enrich.py`) | `llm-enrichment` | A summary and concepts for `Requirement` and section `TextUnit` elements. Each answer must match a JSON schema, with one retry. The limits are 200 elements per call, 8 concepts and 400 summary characters. The prompt holds only the name and text, so replay cassettes keep stable keys. It is on in the committed config. |
| Embedding (`embed.py`) | `element-embedding` | One vector for requirements, sections, model elements and code types. The model comes from the project policy (`embed-default` or `embed-local`). The service cuts vectors to the index dimension (2560) and normalizes them. It copies vectors of unchanged elements. The limits are 500 elements per call and batches of 32. It is off in the committed config. |

Both steps check the project policy. A `local-only` project never gets a cloud client. If no route exists, the step adds a warning. A request can switch both steps off (`options.llmEnrichment`, `options.embedding`).

## Skill `derive-architecture-model`

The skill derives component names from each current `architecture-doc` with a port of ExArch (ArDoCo 2.1.0). It sends two prompts as two user turns to the chat route of the project policy, at temperature 0 with a seed. It sorts the names and writes a component listing, one `Name::Name` line per component. The listing is a derived artifact at `.sandman/derived/exarch/<path>.components` with kind `architecture-model`, and it goes through the normal ingestion transaction. The skill is idempotent: a Run with the same input key, model and parameters is reused. It skips a document that has no text or more than `maxInputChars` characters. It drops names with `::`, a line break, control characters or more than `maxNameLength` characters. If the project has a user-supplied `architecture-model`, the skill retires all derived artifacts. If a source document is gone, it retires the derived listing. A derivation failure only adds a warning, and budget exhaustion stops the skill.

## Skill `prune-artifact-data`

The skill removes old versions of a project with their elements, links, concepts, ingestions and runs. It keeps the newest `keepVersionsPerArtifact` versions (default 20) and the current versions. It never removes a version that has `protectedContentHashes`, or an element that an inconsistency or a live or confirmed link uses. The default is a dry run: the skill runs the deletes in one transaction and rolls it back. A real run deletes in batches of 50. It publishes `sandman.retention.pruned`.

## Security and callers

<!-- openwiki: broken internal link [/openwiki/concepts/auth-and-roles.md] link "/openwiki/concepts/auth-and-roles.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/services/orchestrator.md] link "/openwiki/services/orchestrator.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
REST routes need a verified service token. `PUT /v1/projects/...` and ingestion routes take the trusted actor from `X-Sandman-Actor` (pattern `^(user|service):[A-Za-z0-9._@-]+$`). The service uses the caller identity if no actor header exists. Only trusted callers may send the header. See [Auth and roles](/openwiki/concepts/auth-and-roles.md). Plugin calls use a separate token per plugin. The [orchestrator](/openwiki/services/orchestrator.md) calls the skills through A2A. In compose the service runs on the `internal` network with `mem_limit: 2g`. It does not wait for the converter or the code plugin at start. If they are missing, the affected files get file-level elements.

## Focused tests

`services/extraction-agent/tests` covers the areas with these files:

- `test_extraction.py`: versioning, deletion in full mode, no-op re-ingestion, revert and re-add, publish retry, plugin fallback and idempotent re-extraction. It runs against real Traverse and NATS containers.
- `test_ingest_result.py`, `test_classify.py`, `test_actor_forwarding.py`: response shape, kind rules, classifier version and the actor header.
- `test_text.py`, `test_requirements.py`, `test_decisions.py`, `test_models.py`, `test_component_listing.py`, `test_documents.py`: the built-in extractors.
- `test_explicit_links.py`, `test_plugin_routing.py`: references, link resolution and plugin routing.
- `test_enrichment.py`, `test_enrich_unit.py`, `test_enrichment_replay.py`, `test_embedding.py`: LLM steps with scripted clients and recorded cassettes.
- `test_derive.py`, `test_derived_intake.py`, `test_prune.py`: derivation and retention.
- `test_knowledge_*.py`: the knowledge file.
- `test_golden.py`: golden outputs for a benchmark project.

## Relationships

<!-- openwiki: broken internal link [/openwiki/architecture/knowledge-graph.md] link "/openwiki/architecture/knowledge-graph.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
- It owns the structural layer of the knowledge graph. See [Knowledge graph](/openwiki/architecture/knowledge-graph.md).
<!-- openwiki: broken internal link [/openwiki/concepts/event-bus.md] link "/openwiki/concepts/event-bus.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
- It publishes `sandman.ingestion.completed` and `sandman.extraction.completed`. See [Event bus](/openwiki/concepts/event-bus.md).
<!-- openwiki: broken internal link [/openwiki/concepts/plugins.md] link "/openwiki/concepts/plugins.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/services/code-extractor-ardoco.md] link "/openwiki/services/code-extractor-ardoco.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/services/document-converter.md] link "/openwiki/services/document-converter.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
- It routes code files to a plugin and sends documents to the converter. See [Plugins](/openwiki/concepts/plugins.md), [Code extractor (ArDoCo)](/openwiki/services/code-extractor-ardoco.md) and [Document converter](/openwiki/services/document-converter.md).
<!-- openwiki: broken internal link [/openwiki/integrations/llm-gateway.md] link "/openwiki/integrations/llm-gateway.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
- It uses the LLM gateway. See [LLM gateway](/openwiki/integrations/llm-gateway.md).
<!-- openwiki: broken internal link [/openwiki/workflows/analysis-pipeline.md] link "/openwiki/workflows/analysis-pipeline.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/integrations/cli.md] link "/openwiki/integrations/cli.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
- It is part of the [Analysis pipeline](/openwiki/workflows/analysis-pipeline.md). Users reach it through the [CLI](/openwiki/integrations/cli.md).
