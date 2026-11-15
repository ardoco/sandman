---
type: concept
title: Query strategies
description: How POST /v1/query/nl answers natural-language questions with the cypher, graphrag, explore and auto strategies, how auto picks one, how asOf reads past versions, and the shared safety rules.
tags: [query-service, natural-language, strategies, graphrag, as-of]
verified:
  - by: openwiki/0.7.3
    at: 2026-11-15T13:04:40.428Z
sources:
  - id: openwiki-source-2f1f2b2f4828c37359014701
    resource: repo://config/query/strategies.yaml
  - id: openwiki-source-4668cf21e6f05c0f5bdf50f4
    resource: repo://services/query-service/src/sandman_query/asof.py
  - id: openwiki-source-b507d63a7ae28ffb3e65531c
    resource: repo://services/query-service/src/sandman_query/nl.py
  - id: openwiki-source-fdfb7d0c4f96c6ee0be6a902
    resource: repo://services/query-service/src/sandman_query/strategies/auto.py
  - id: openwiki-source-2a5284256dbfb56b28d65038
    resource: repo://services/query-service/src/sandman_query/strategies/explore.py
  - id: openwiki-source-ce870fe7b39f15a18fd94eb2
    resource: repo://services/query-service/src/sandman_query/strategies/graphrag.py
generated: { by: "claude-code", at: "2026-11-15T13:04:40.428Z" }
---

# Query strategies

`POST /v1/query/nl` (query-service) answers one question about one project. The request field `strategy` selects the method: `auto`, `cypher`, `graphrag` or `explore`. ADR-0018 records the decision. `NlService` in `services/query-service/src/sandman_query/nl.py` holds the strategy registry and dispatches to one function per strategy.

## Strategies

| Strategy | Mechanism | Fits |
|---|---|---|
| `cypher` | Fixed intents first (`intentsFirst`), then an LLM writes one Cypher query. The guard checks it. Up to `maxRepairs` repair rounds feed the rejection text back to the LLM. | counts, filters, lists, structural gaps |
| `graphrag` | Embeds the question, runs the vector index `element_embedding`, keeps hits of the project, then expands with fixed parameterized Cypher (CONTAINS/DEPENDS_ON/PROVIDES/REQUIRES neighbours and active trace links). | fuzzy content questions |
| `explore` | Bounded loop. The LLM picks one fixed tool per turn: `list_types`, `find_elements`, `get_element`, `neighbors`, `trace_links`, `finish`. It writes no Cypher. | multi-hop questions |
| `auto` | One cheap classifier call returns `{strategy, confidence, reason}`. | default |

The response always names the resolved `strategy`. For `auto` it adds `classification`. `graphrag` and `explore` add `evidence`. `explore` adds `steps`.

## Availability

`config/query/strategies.yaml` enables strategies and sets budgets. Only `cypher` is enabled in the shipped file. A disabled or unregistered strategy answers 501. `auto` considers only enabled strategies. If one strategy is enabled, `auto` makes no classifier call.

`graphrag` needs element embeddings. If the project has none, it answers 409. If no LLM or embedding access exists, it answers 503. The dimension (2560) must match the vector index. `graphrag` cuts longer vectors and normalizes them again. A shorter vector is an error.

## How auto chooses

1. If one strategy is enabled, use it.
2. If the question matches a fixed intent, use `cypher`.
3. If no LLM is configured, use the first enabled strategy (`cypher`).
4. Ask the classifier. Its output counts only if the strategy is in the allowlist and the confidence is a number from 0 to 1.
5. If the confidence is below `classifierThreshold` (default 0.6), or the call fails, or the output is invalid, use the fallback and record the reason in `classification`.

The question is the only classifier input. The prompt marks it as data.

## Shared safety rules

<!-- openwiki: broken internal link [/openwiki/concepts/cypher-guard.md] link "/openwiki/concepts/cypher-guard.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
- Every Cypher statement, including templates and tool calls, runs through the scope guard and a read transaction. See [Cypher guard](/openwiki/concepts/cypher-guard.md).
- `graphrag` post-checks vector hits with `check_scope`. A hit of another project gives 422.
- `explore` stops when steps, tokens, rows or seconds run out. Defaults: 8 steps, 20 000 tokens, 100 rows, 60 s.
- Tool results are wrapped as untrusted data in the `explore` prompt.
- Answer synthesis (`synthesis.py`) runs after the strategy when rows exist, mode is `answer`, and an LLM is available. It has no tools.
- The project `llmPolicy` selects the chat and embedding route. An unknown policy stays local.
- There is no fallback between strategies. If the chosen strategy fails, the response reports it.

## As-of reads

`asOf` (timestamp) or `asOfRevision` (source revision) read past versions. Send exactly one, otherwise 422. `asof.py` replays `Ingestion` nodes (`ACTIVATED`, `DELETED`) up to the cutoff to get the artifact version ids. It then rewrites `(:Artifact)-[:CURRENT_VERSION]->(:ArtifactVersion)` into a match on those ids. A generated query that cannot be rewritten is rejected. The response adds `asOf` info and a warning: trace links and inconsistencies keep no end time. An `asOf` older than the retained history gives 422.

## Related pages

<!-- openwiki: broken internal link [/openwiki/concepts/cypher-guard.md] link "/openwiki/concepts/cypher-guard.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/services/query-service.md] link "/openwiki/services/query-service.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/architecture/knowledge-graph.md] link "/openwiki/architecture/knowledge-graph.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
Related pages: [Cypher guard](/openwiki/concepts/cypher-guard.md), [Query service](/openwiki/services/query-service.md), [Knowledge graph](/openwiki/architecture/knowledge-graph.md).
