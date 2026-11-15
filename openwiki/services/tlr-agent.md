---
type: service
title: "TLR Agent (Trace-Link Recovery)"
description: The Java/Quarkus tlr-agent — the TraceLinkApproach SPI for in-process recovery approaches, config/tlr/approaches.yaml, the recover-trace-links skill with one Run per approach and one tracelinks.updated event, batched link writing with activation in the run's final transaction, and the GET /v1/approaches catalog.
tags: [tlr-agent, traceability, tlr, approaches, quarkus, java, knowledge-graph, provenance]
sources:
  - id: openwiki-source-5db0a1d79c8c05052182b2dd
    resource: repo://config/orchestrator/rules.yaml
  - id: openwiki-source-074410baecfcec8a81f2dc0c
    resource: repo://config/tlr/approaches.yaml
  - id: openwiki-source-39b446fb18e7ddf4812ef534
    resource: repo://deploy/docker-compose.yml
  - id: openwiki-source-bd2e113e89d5e36b5427f5b2
    resource: repo://services/orchestrator/src/sandman_orchestrator/rules.py
  - id: openwiki-source-22f344aed50649e445484dbf
    resource: repo://services/tlr-agent/approach-spi/src/main/java/edu/kit/kastel/mcse/ardoco/sandman/tlr/TraceLinkApproach.java
  - id: openwiki-source-817fe06e2f3316e65e51996c
    resource: repo://services/tlr-agent/pom.xml
  - id: openwiki-source-18956496b8d30833d37abc36
    resource: repo://services/tlr-agent/src/main/java/edu/kit/kastel/mcse/ardoco/sandman/tlr/Approaches.java
  - id: openwiki-source-55b5111ed74e1e8b4999403f
    resource: repo://services/tlr-agent/src/main/java/edu/kit/kastel/mcse/ardoco/sandman/tlr/ApproachesRoute.java
  - id: openwiki-source-4fce3a9b95f725f55e044bb4
    resource: repo://services/tlr-agent/src/main/java/edu/kit/kastel/mcse/ardoco/sandman/tlr/FeedbackAdaptation.java
  - id: openwiki-source-f19179b0962d95c66c26ee74
    resource: repo://services/tlr-agent/src/main/java/edu/kit/kastel/mcse/ardoco/sandman/tlr/LinkStore.java
  - id: openwiki-source-52e5d5c1c2ed798678ce06ed
    resource: repo://services/tlr-agent/src/main/java/edu/kit/kastel/mcse/ardoco/sandman/tlr/PruneTraceLinks.java
  - id: openwiki-source-1bdf60b02c07a217004c8711
    resource: repo://services/tlr-agent/src/main/java/edu/kit/kastel/mcse/ardoco/sandman/tlr/RecoverTraceLinks.java
  - id: openwiki-source-f857e12972dbada9e4b9b74c
    resource: repo://services/tlr-agent/src/test/java/edu/kit/kastel/mcse/ardoco/sandman/tlr/ModuleRulesTest.java
generated: { by: "claude-code", at: "2026-11-15T13:04:40.428Z" }
verified:
  - by: openwiki/0.7.3
    at: 2026-11-15T13:04:40.428Z
---

# TLR Agent (Trace-Link Recovery)

<!-- openwiki: broken internal link [/openwiki/services/inconsistency-agent.md] link "/openwiki/services/inconsistency-agent.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/services/orchestrator.md] link "/openwiki/services/orchestrator.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
`services/tlr-agent` is a Quarkus service (Java 21) that links artifacts: requirements to code, architecture documentation to architecture model, architecture documentation to code and architecture model to code. It runs trace-link approaches, writes the result as inactive `TraceLink` nodes with a `Run`, and publishes `sandman.tracelinks.updated`. Activation of links stays with the [inconsistency agent](/openwiki/services/inconsistency-agent.md) and the user review. The [orchestrator](/openwiki/services/orchestrator.md) starts the agent. Other services see only the A2A skills and one REST route.

## Modules

| Module | Content |
|---|---|
| `approach-spi` | The SPI: `TraceLinkApproach`, `TlrInput`, `TlrContext`, `CandidateLink`, `KindPair`, `ScopeMode`, `Feedback` |
| `approach-lissa` | `LissaApproach`, vendored from ArDoCo/LiSSA-RATLR (commit in `LISSA_COMMIT`) |
| `approach-ardoco` | The ArDoCo, TransArC and ArTEMiS adapters and their helpers (`CodeModelClient`, `ArtemisGateway`, `CappedHttpClient`, `TextCache`, `SentenceRendering`) |
| main module | `RecoverTraceLinks`, `PruneTraceLinks`, `Approaches`, `ApproachesRoute`, `LinkStore`, `FeedbackAdaptation`, `Beans`, and the approaches `StubNameMatch` and `DecisionMention` |

Approaches register through `ServiceLoader`, with one services file per module. `ModuleRulesTest` keeps the module boundaries with ArchUnit: LangChain4j only in the ArDoCo approach package (so never in the LiSSA package), no in-process Stanford CoreNLP pipeline and no models, and no code extraction libraries on the runtime classpath. The ArTEMiS module is the allowed exception for its own dependencies.

## Approach SPI

`TraceLinkApproach` has these members:

| Member | Meaning |
|---|---|
| `id`, `version` | Identity. Both enter the link id. |
| `supports()` | The `KindPair` values (source kind, target kind) the approach can link |
| `recover(TlrInput, TlrContext)` | Returns `CandidateLink` values (source id, target id, link type, confidence, rationale) |
| `usesLlm()` | True if the approach calls the LLM gateway |
| `paramKeys()` | The accepted parameter names. `null` means unrestricted. Other names give `INVALID_INPUT`. |
| `environment(ctx)` | Facts about the dependency (for example the provider version). They enter the config hash. If the dependency is down, it throws `ApproachUnavailableException`. |
| `promptIds(ctx)` | Prompt template ids for the Run record |
| `scopeMode()` | `PAIRWISE` or `WHOLE_PROJECT` |
| `callFinished()` | Cleanup, called for every selected approach in a `finally` block |

`TlrContext` carries the LLM access, the artifact store, a cancellation flag, a log, the parameters, the `LlmClient`, a progress callback (at most one update every 2 s) and optional feedback. A `WHOLE_PROJECT` approach ignores the requested versions. It runs over all current versions of its supported kinds and retires its other links of the project. A `PAIRWISE` approach links only the requested versions.

## Approaches

The file `config/tlr/approaches.yaml` lists every approach with `enabled` and optional `params` and `fallbackFor`. `Approaches` loads it with `contracts.loadConfig("tlr-approaches", file)`. An approach is enabled only if its entry says `enabled: true`.

| Id | Scope | Links | Default |
|---|---|---|---|
| `stub-name-match` | pairwise | all kind pairs, by shared name tokens (camelCase split, `minTokenLength` 4, confidence 0.5) | enabled |
| `decision-mention` | pairwise | a Decision of the architecture documentation to the model and code elements that it mentions by path or whole-word name | enabled |
| `lissa` | pairwise | requirements to code files. Embedding retrieval (`k` 20), then an LLM yes/no classifier per pair (`simple` or `reasoning`) through the gateway | enabled, uses the LLM |
| `ardoco` | whole project | architecture documentation to model (SWATTR). It annotates text through the CoreNLP provider behind `corenlp-gateway`. | enabled, `fallbackFor: artemis` |
| `ardocode` | whole project | architecture documentation to code through the code model of the `code-extractor-ardoco` plugin | disabled |
| `transarc` | whole project | architecture documentation to code and model to code | enabled, `fallbackFor: artemis-transarc` |
| `artemis` | whole project | architecture documentation to model with ArTEMiS (LLM) | enabled |
| `artemis-class`, `artemis-datafile` | whole project | architecture documentation to code by class names or file names | disabled |
| `artemis-transarc` | whole project | TransArC with ArTEMiS in place of SWATTR | enabled |
| `artemis-exarch` | whole project | an LLM derives the architecture, ArTEMiS links its components, ArCoTL links to code | disabled |

Fallback rule: an approach with `fallbackFor: X` runs by default only if `X` is enabled but no LLM route exists. The primary `X` runs only if an LLM route exists. `defaults(llmAvailable)` and `skipped(llmAvailable)` derive both lists. `effective()` merges the request parameters over the file defaults member by member (shallow).

<!-- openwiki: broken internal link [/openwiki/services/code-extractor-ardoco.md] link "/openwiki/services/code-extractor-ardoco.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/concepts/plugins.md] link "/openwiki/concepts/plugins.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
The ArDoCo approaches call two services: the CoreNLP provider through `corenlp-gateway` and the `code-model` skill of `code-extractor-ardoco`. The first has its own gateway token. The second uses the tlr-agent's own inbound token. See [Code extractor (ArDoCo)](/openwiki/services/code-extractor-ardoco.md) and [Plugins](/openwiki/concepts/plugins.md).

## Skill `recover-trace-links`

The input names a project, the source and target version ids, and optional `approaches` and `params` per approach.

1. **Validate.** The agent reads the version kinds from the knowledge graph. An unknown version, or a version of another project, gives the non-retryable `INVALID_INPUT`.
2. **Select.** The kind pairs are the cross product of the source kinds and target kinds. Without an explicit list, the agent takes the defaults for the current LLM route, filtered by the kind pairs. With an explicit list, every id must be an enabled approach. The output lists skipped approaches in `skipped: [{approach, reason}]`. A request with an `approaches` list counts as an LLM route.
3. **Check parameters.** `paramKeys` gives the allowed names. The name `feedback` is always allowed.
4. **Lock.** A whole-project approach takes a lock per (project, approach), held over snapshot, run and finish. The lock lives in the JVM. More than one replica would need a lease in the knowledge graph. The agent polls for cancellation while it waits.
5. **Run each approach.** For each approach the agent computes the effective parameters, the feedback adaptation (below), `environment` and `promptIds`. Then it computes two hashes:
   - `configHash = sha256(JCS(params [+ feedbackSnapshot] [+ environment]))`
   - `inputKey = sha256(JCS({input, tool, configHash [, promptIds]}))`
6. **Record the Run.** The agent removes stale runs with the same `inputKey`, then starts a `Run` with the route, parameters, `configHash`, used versions, workflow and task ids, the actor (or `service:<caller>`) and prompt ids. It completes the Run with tokens and the resolved model.
7. **Ground the candidates.** A candidate is kept only if its source is a source element and its target is a target element. Others give a warning. The feedback threshold filters the rest. The link id is `Ids.stableId("tl", approach.id, version, configHash, sourceId, targetId)`, so equal input gives equal ids.
8. **Write.** `LinkStore.writeInactive` writes the links inactive in batches of 5 000. Existing ids stay as they are. A pairwise run ends with `finish`. A whole-project run ends with `finishWholeProject`, which deactivates the approach's earlier active links between the project's artifacts and returns the changed source and target versions.

<!-- openwiki: broken internal link [/openwiki/integrations/llm-gateway.md] link "/openwiki/integrations/llm-gateway.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/services/llm-replay.md] link "/openwiki/services/llm-replay.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
LLM approaches use `LlmClient`, so calls are budgeted, recorded and replayable (see [LLM gateway](/openwiki/integrations/llm-gateway.md) and [LLM replay](/openwiki/services/llm-replay.md)).

### Failure handling

| Cause | Result |
|---|---|
| Cancellation | The run status is `cancelled` and the Run is marked failed with "cancelled" |
| `ApproachUnavailableException` | The Run fails. After the other approaches finish, the task fails with the retryable `DEPENDENCY_UNAVAILABLE`. |
| `BudgetExceededException` | Non-retryable `BUDGET_EXCEEDED` |
| Policy or settings error | No Run. `INVALID_INPUT`. |
| Other runtime error | The Run fails, its links stay inactive and the other approaches continue |
| Invalid parameters of an approach | Collected, then `INVALID_INPUT` at the end |

### Output and event

<!-- openwiki: broken internal link [/openwiki/concepts/event-bus.md] link "/openwiki/concepts/event-bus.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/concepts/inconsistency-lifecycle.md] link "/openwiki/concepts/inconsistency-lifecycle.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
The output is `{runs: [...], skipped?: [...]}`. The agent publishes one event `sandman.tracelinks.updated` with the project id, the source and target version ids and the runs. The ids include the versions that whole-project runs changed (`withChanged`). The orchestrator then starts inconsistency detection. See [Event bus](/openwiki/concepts/event-bus.md) and [Inconsistency lifecycle](/openwiki/concepts/inconsistency-lifecycle.md).

## Feedback adaptation

If `params.feedback.enabled` is true, `FeedbackAdaptation` uses the reviews of the project. `LinkStore.feedbackEntries` reads the direct reviews. The functions are pure, so an experiment can feed simulated reviews.

- `latest` keeps the newest entry per approach and element pair.
- `threshold` computes a confidence threshold from the reviews of the approach. It needs at least `minReviews` entries (default 10).
- `select` and `feedback` choose `fewShot` examples (default 2). The LiSSA classifier template takes them. Texts are cut to 500 characters (source) and 1 000 (target), and the prompt block is fenced and escaped.
- `snapshotHash` enters the `configHash`, so a new review changes the Run identity.

A `fewShot` below 0 or `minReviews` below 1 gives `INVALID_INPUT`.

## Skill `prune-trace-links`

This retention skill takes `keepVersionsPerArtifact` (default 20), `dryRun` (default true) and `protectedContentHashes`. It removes artifact versions beyond the keep count that are not current, not protected and not referenced by inconsistencies or by active or reviewed links. Then it removes derived links and runs older than 90 days. Links of the extraction agent (`explicit-reference`, `user-declared`, the set `LinkStore.EXTRACTION_OWNED`) are never removed. A dry run counts the rows and rolls back. The skill records a Run and returns `runId`, `removedCount`, `keptCount`, `dryRun` and `removed`. It publishes `sandman.retention.pruned` with `scope: "trace-links"`. The orchestrator drives the nightly schedule from `retention` in `config/orchestrator/rules.yaml`.

## Review route and catalog

| Route | Behavior |
|---|---|
| `POST /v1/links/{linkId}/review` | Body `{status, reason?}` with status `confirmed`, `rejected` or `candidate`. The header `X-Sandman-Actor: user:<name>` is required and checked with `ServiceAuth.trustedActor`. A rejection needs a reason. Inactive links give 409. Links of `explicit-reference` and `user-declared` are not reviewed (409). |
| `GET /v1/approaches` | The enabled approaches with `id`, `version`, `kindPairs`, `usesLlm` and `scopeMode`. Needs a valid service token. |

<!-- openwiki: broken internal link [/openwiki/services/query-service.md] link "/openwiki/services/query-service.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
Both routes answer 401 without a valid token. `LinkStore.review` stores the event for `sandman.tracelink.reviewed` with a stable id in the graph. A timer retries unpublished review events every 30 s, so a failed publish is not lost. The [query service](/openwiki/services/query-service.md) forwards the review from the dashboard and CLI.

## Wiring and deployment

<!-- openwiki: broken internal link [/openwiki/operations/deployment.md] link "/openwiki/operations/deployment.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/operations/observability.md] link "/openwiki/operations/observability.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
`Beans` builds the shared clients from the environment. Compose runs the service with `mem_limit: 5g`, `-XX:MaxRAMPercentage=75`, the config directory read-only and the artifact store read-only. It joins the `internal` network and the `corenlp` network, which has no egress and reaches only `corenlp-gateway`. It has its own LLM keys (`llm_key_tlr`, `llm_key_tlr_local`), its service token and the inbound token for `code-extractor-ardoco`. OpenTelemetry is off unless `OTEL_SDK_DISABLED=false` and an endpoint are set. The health check calls `/readyz`. See [Deployment](/openwiki/operations/deployment.md) and [Observability](/openwiki/operations/observability.md).

## Orchestrator integration

<!-- openwiki: broken internal link [/openwiki/workflows/analysis-pipeline.md] link "/openwiki/workflows/analysis-pipeline.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
`config/orchestrator/rules.yaml` (`tlr.kindPairs`) lists the kind pairs to link after changes. It sets no approaches list, so every enabled approach that supports a pair runs. A change event starts `recover-trace-links`. The events `sandman.tracelinks.updated` and `sandman.tracelink.reviewed` start `detect-inconsistencies` for the touched artifacts. See [Analysis pipeline](/openwiki/workflows/analysis-pipeline.md).

## Tests

- `RecoverTraceLinksTest`, `ApproachesFallbackTest`, `GroundingTest`, `PruneTraceLinksTest`, `FeedbackAdaptationTest`: the skill, the fallback rule, grounding, retention and feedback.
- `StubNameMatchTest`, `DecisionMentionTest`, `LissaApproachTest`, `LissaEmbedderTest`, `ClassifierTest`: the pairwise approaches.
- `ArdocoApproachTest`, `ArdocodeApproachTest`, `TransarcApproachTest`, `ArtemisApproachTest`, `ExarchPortTest`: the ArDoCo family. Incremental, plugin-down and equivalence tests (`TransarcEquivalenceTest`, `BenchmarkEquivalenceTest`, `WarcEquivalenceTest`, `CorenlpParityTest`) pin results against reference runs.
- `CodeModelClientTest`, `CappedHttpClientTest`, `TextCacheTest`, `SentenceRenderingTest`: helpers.
- `ModuleRulesTest`: the ArchUnit rules above. `TestCardTest`: the agent card.

<!-- openwiki: broken internal link [/openwiki/services/orchestrator.md] link "/openwiki/services/orchestrator.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/services/code-extractor-ardoco.md] link "/openwiki/services/code-extractor-ardoco.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/architecture/knowledge-graph.md] link "/openwiki/architecture/knowledge-graph.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/architecture/contracts.md] link "/openwiki/architecture/contracts.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/architecture/agent-libraries.md] link "/openwiki/architecture/agent-libraries.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
Related pages: [Orchestrator](/openwiki/services/orchestrator.md), [Code extractor (ArDoCo)](/openwiki/services/code-extractor-ardoco.md), [Knowledge graph](/openwiki/architecture/knowledge-graph.md), [Contracts](/openwiki/architecture/contracts.md), [Agent libraries](/openwiki/architecture/agent-libraries.md).
