---
type: "Reference"
title: "Inconsistency agent"
openwiki_generated: true
verified:
  - by: openwiki/0.7.3
    at: 2026-11-15T13:04:40.428Z
sources:
  - id: openwiki-source-79aef4efe59a238d05cc9894
    resource: repo://config/inconsistency/plugins.yaml
  - id: openwiki-source-9b5187dc9c95ea71948c52ed
    resource: repo://contracts/skills.schema.json
  - id: openwiki-source-39b446fb18e7ddf4812ef534
    resource: repo://deploy/docker-compose.yml
  - id: openwiki-source-e089c8c7ea3c259e926a6119
    resource: repo://services/inconsistency-agent/detector-spi/src/main/java/edu/kit/kastel/mcse/ardoco/sandman/inconsistency/InconsistencyDetector.java
  - id: openwiki-source-56f92e5524a0f646881792ea
    resource: repo://services/inconsistency-agent/src/main/java/edu/kit/kastel/mcse/ardoco/sandman/inconsistency/DetectionService.java
  - id: openwiki-source-341f1f203deb3318f6cec89c
    resource: repo://services/inconsistency-agent/src/main/java/edu/kit/kastel/mcse/ardoco/sandman/inconsistency/DetectorRegistry.java
  - id: openwiki-source-de34b0699e1516ea694240a2
    resource: repo://services/inconsistency-agent/src/main/java/edu/kit/kastel/mcse/ardoco/sandman/inconsistency/InconsistencyStore.java
  - id: openwiki-source-09338eb6e640aa0f8720a6a9
    resource: repo://services/inconsistency-agent/src/main/java/edu/kit/kastel/mcse/ardoco/sandman/inconsistency/ModelCodeDetector.java
  - id: openwiki-source-9283791ac0aa5d49ac294808
    resource: repo://services/inconsistency-agent/src/main/java/edu/kit/kastel/mcse/ardoco/sandman/inconsistency/PluginDetector.java
  - id: openwiki-source-dbb514ba3230fa1fd8712669
    resource: repo://services/inconsistency-agent/src/main/java/edu/kit/kastel/mcse/ardoco/sandman/inconsistency/TriageRoutes.java
  - id: openwiki-source-af9069619f55fa2995c4442e
    resource: repo://services/inconsistency-agent/src/main/java/edu/kit/kastel/mcse/ardoco/sandman/inconsistency/TriageService.java
  - id: openwiki-source-7a04b5dbb7087c5caed377a4
    resource: repo://services/inconsistency-agent/src/test/java/edu/kit/kastel/mcse/ardoco/sandman/inconsistency/DetectionScenarioTest.java
generated: { by: "claude-code", at: "2026-11-15T13:04:40.428Z" }
---


# Inconsistency agent

`services/inconsistency-agent` is a Quarkus service (Java 21, port 8000). It finds inconsistencies between artifacts and keeps their lifecycle in the knowledge graph (Traverse). It has two surfaces:

- the A2A skill `detect-inconsistencies` (class `DetectSkill`), which runs detectors and writes the result;
<!-- openwiki: broken internal link [/openwiki/services/query-service.md] link "/openwiki/services/query-service.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
- the triage REST API, which the [query service](/openwiki/services/query-service.md) forwards for users.

<!-- openwiki: broken internal link [/openwiki/architecture/agent-libraries.md] link "/openwiki/architecture/agent-libraries.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
The agent runs on the shared [agent libraries](/openwiki/architecture/agent-libraries.md). Related decisions: ADR-0011 (console), ADR-0012 (pluggable detectors) and ADR-0015 (ArDoCo integration).

```mermaid
flowchart LR
  O[Orchestrator] -->|detect-inconsistencies| S[DetectSkill]
  S --> D[DetectionService]
  D --> R[DetectorRegistry]
  R --> I[In-process detectors]
  R --> P[HTTP plugin detectors]
  D --> KG[(KG Traverse)]
  Q[Query service] -->|triage API| T[TriageRoutes]
  T --> KG
  D -->|sandman.inconsistencies.updated| E[NATS]
  T -->|sandman.inconsistency.status.changed| E
```

## Modules

| Module | Content |
|---|---|
| `services/inconsistency-agent` | The service, `DetectionService`, `DetectorRegistry`, triage, and the detectors `stub-untraced` and `model-code` |
| `services/inconsistency-agent/detector-spi` | `InconsistencyDetector`, `DetectorContext`, `Finding`, `DetectionScope` |
| `services/inconsistency-agent/detector-ardoco` | The ArDoCo based detectors, with their own `ServiceLoader` entry |
| `libs/java/ardoco-text`, `libs/java/ardoco-shadow` | Text rendering and CoreNLP client code used by the ArDoCo detectors |

`ModuleRulesTest` guards the module boundaries.

## Detector SPI

A detector implements `InconsistencyDetector`. The required methods are `id()`, `version()`, `types()` and `detect(scope, ctx)`. Optional methods have defaults:

| Method | Meaning |
|---|---|
| `detectWithWarnings` | Returns `Detection(findings, warnings)`. Warnings show in the run output. |
| `paramKeys()` | The names allowed under `detectors.<id>.params` in the config. |
| `scopeMode()` | `PAIRWISE` (default): the scope limits the run. `WHOLE_PROJECT`: the detector reads all current versions, and a completed run resolves its own items. |
| `configIdentity(ctx)` | The environment part of the run identity, for example the CoreNLP provider. It may throw. |
| `usesLlm()`, `kind()`, `description()` | Metadata. `kind` is `in-process` by default. |

`DetectorContext` gives a detector the KG client, the `llmPolicy` of the project, the query-service URL, its params, the artifact store (null if not configured) and a cancel flag.

## Registry and configuration

`DetectorRegistry` loads `config/inconsistency/plugins.yaml` (contract `inconsistency-plugins`). Compose can override the file path with `sandman.inconsistency.plugins-file`.

- **In-process detectors.** `ServiceLoader` finds them. The config switches each one on by id. An unknown id or an unknown `params` key (checked against `paramKeys()`) stops the start with `ConfigException`.
- **HTTP plugins.** A plugin must use `transport: http`, otherwise `ConfigException`. The agent reads `tokenFile` at start. `timeout` accepts `ms`, `s`, `m` or `h` (default 10 minutes). `PluginDetector` reads `GET /manifest` for version, types, `usesLlm` and description, and calls `POST /v1/detect` with the plugin inbound token. A plugin may return warnings.
- **Fallback pairing.** `fallbackFor: <primary>` ties a detector to a primary. `defaults(llmAvailable)` runs the fallback only if the primary is enabled and the project has no LLM route. It runs the primary only with an LLM route. Detectors without a pair always run. `skipped(llm)` returns the skipped ids with a reason.

## Detector catalog

| Id | State in `plugins.yaml` | Types | Notes |
|---|---|---|---|
| `stub-untraced` | enabled | untraced requirements | Simple built-in detector |
| `model-code` | enabled | `model-element-without-code`, `code-without-model-element` | `WHOLE_PROJECT`. Reads active, not rejected links between model elements and code units. |
| `ardoco-id` | enabled, `fallbackFor: artemis-id` | `undocumented-model-element`, `missing-model-element` | `WHOLE_PROJECT`. ArDoCo inconsistency detection on text and model, fed by the stored links. |
<!-- openwiki: broken internal link [/openwiki/integrations/llm-gateway.md] link "/openwiki/integrations/llm-gateway.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
| `artemis-id` | enabled | the same two types | `WHOLE_PROJECT`, uses an LLM through the [LLM gateway](/openwiki/integrations/llm-gateway.md) |
| `programming-language-id` | disabled | `programming-language-mismatch` | LLM validation agent with read-only code tools |
| `architectural-style-id` | disabled | `architectural-style-mismatch` | Same base class as above |
| `detect-stub` | HTTP plugin on `plugin-stubs:8001` | by manifest | Example plugin with the token `plugin_in_plugin-stubs` |

### model-code

`ModelCodeDetector` has params `modelKinds`, `codeKinds`, `modelElementKinds`, `codeElementKinds`, `excludeGlobs`, `linkApproaches` (default `all`) and `maxFindingsPerType` (default 500). A guard query counts the active links between code and model elements. If the count is 0, the detector returns no findings and warns that no model-code links exist. The user must then enable TransArC or declare links. Without this guard, every element would look unlinked.

### ardoco-id

`ArdocoIdDetector` runs ArDoCo once per current document and model version. It takes the active links of the configured approaches as input. It calls CoreNLP through `CorenlpClient` and checks the memory pool before it starts. `configIdentity` includes the CoreNLP provider. Compose gives the agent only its own gateway token for CoreNLP and the network `corenlp`.

### artemis-id

<!-- openwiki: broken internal link [/openwiki/services/code-extractor-ardoco.md] link "/openwiki/services/code-extractor-ardoco.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
`ArtemisIdDetector` runs ArDoCo ArTEMiS with the strategies component, class and datafile (param `strategies`). The class and datafile strategies need the code model (ACM). `PluginCodeModelSource` fetches it from [code-extractor-ardoco](/openwiki/services/code-extractor-ardoco.md) with the skill `sandman.plugin.code-model`. Without a code model source, these strategies are skipped with a warning. `ArtemisRunner` and `ArtemisChatModel` send the LLM calls through the gateway. Without an LLM route the detector answers `llm-unavailable`.

### Code statement detectors

`CodeStatementDetector` is the abstract base for the two LLM detectors. A validation agent checks statements of the documentation against the code. Its tools are read-only. The params are `textKinds` and `codeKinds`.

## Detection run

`DetectionService.detect` takes `Request(projectId, scopeArtifactIds, detectors, workflowId, taskId, actor, cancelled, progress)`.

1. **Select detectors.** Explicit ids are validated: an unknown or disabled id gives `INVALID_INPUT`. Without ids, `registry.defaults(llm)` decides. The service reads the `llmPolicy` of the project and checks that the gateway settings give a chat route.
2. **Run identity.** Each detector gets a `configHash`: a canonical (JCS) sha256 of its params and `configIdentity`. The run `inputKey` includes `detectors[]@version` and the config hashes, so a changed config is a new run. If `configIdentity` throws, the hash is null and only that detector fails.
3. **Run detectors.** The service reports progress `running detector X (n/m)` and passes the cancel flag to each detector.
4. **Write findings and transitions** (next section).
5. **Record provenance.** The run info has skill `detect-inconsistencies`, with tool and tool version as the comma-joined ids and versions.

Output of the skill:

| Field | Meaning |
|---|---|
| `runId`, `status` | The run and its status. `partial` if fewer detectors completed than were selected. |
| `newIds`, `reopenedIds`, `autoResolvedIds`, `stillOpenCount` | Lifecycle result |
| `detectorRuns[]` | `{detector, status: completed or failed or skipped, findingCount, error?, warnings?, reason?}` |

For whole runs without explicit ids, skipped detectors from the registry appear in `detectorRuns` with `status: skipped` and the reason. The event `sandman.inconsistencies.updated` carries the ids and counts. It has no `detectorRuns`. It has `scopeArtifactIds` only when the run was scoped. `DetectSkill` returns the result with that event.

## Fingerprints and lifecycle

<!-- openwiki: broken internal link [/openwiki/concepts/inconsistency-lifecycle.md] link "/openwiki/concepts/inconsistency-lifecycle.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
A finding has a fingerprint `sha256(type ␟ detectorId ␟ keys)`. The inconsistency id is `inc_<sha256(projectId ␟ fingerprint)[:32]>`. The detector version is not part of the fingerprint, so a new version keeps the identity. Notes: [Inconsistency lifecycle](/openwiki/concepts/inconsistency-lifecycle.md).

Re-detection applies these rules in order:

1. Items whose artifacts were deleted are resolved first.
2. A re-detected item stays open, or reopens if it was resolved by an earlier run. See the lifecycle page for the exact transitions.
3. A not re-detected open item resolves as `not-redetected`. For a detector with `WHOLE_PROJECT` that completed, this holds regardless of the scope (`wholeProjectIds`). For other detectors, the scope must contain all artifacts of the item.
4. Writes are conditional (`WHERE i.status = $observed`), so a concurrent user transition wins and is not overwritten.

A detector that failed resolves nothing.

## Triage API

`TriageRoutes` serves these endpoints. Auth is the service token (`ServiceAuth`).

| Endpoint | Behavior |
|---|---|
| `GET /v1/detectors` | The detectors with state, types and description |
| `GET /v1/projects/{projectId}/inconsistencies` | List with filters for status, type, severity, artifact and since. `limit` is 1 to 500, `cursor` is an offset. The answer has `nextCursor`. |
| `GET /v1/inconsistencies/{id}` | Detail with history and `allowedTransitions`. 404 if unknown. |
| `POST /v1/inconsistencies/{id}/transitions` | Body `{to, expectedStatus, reason?, cause?}` |

Transition rules in `TriageService`:

- The `expectedStatus` must match, otherwise 409 (optimistic concurrency).
- A transition outside the table gives 422, and so does a missing `reason` where a reason is required, or a `cause` that is not allowed for the target status.
- The reason has at most 2000 characters.
- A user transition to `RESOLVED` sets `verification = pending`. A transition from `RESOLVED` back sets it to `none`.
- A transition to `ACCEPTED` or `REJECTED` stores `acceptedEvidenceHash`, so a later change of evidence is visible.
- Each transition writes a history entry and publishes `sandman.inconsistency.status.changed`. If the publish fails, the transition stays and the error is logged.

<!-- openwiki: broken internal link [/openwiki/concepts/auth-and-roles.md] link "/openwiki/concepts/auth-and-roles.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
The actor comes from the header `X-Sandman-Actor`. `ServiceAuth.trustedActor` accepts it only from the caller `query-service`. Another caller that sends it gets 403. Errors use `application/problem+json`: 401, 403, 404, 409, 422, 400 for invalid input, and 500 as `internal error`. See [Auth and roles](/openwiki/concepts/auth-and-roles.md).

## Notifications

`Notifications` writes one JSON line per relevant change through the logger `sandman.notification`. The file is `SANDMAN_LOG_FILE`. It is the only notification channel.

## Deployment

<!-- openwiki: broken internal link [/openwiki/operations/deployment.md] link "/openwiki/operations/deployment.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/operations/observability.md] link "/openwiki/operations/observability.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
Compose gives the service `mem_limit: 5g` and `-XX:MaxRAMPercentage=75`. It uses the networks `internal` and `corenlp` (no egress). The secrets are the Traverse password, the service tokens, an LLM key (and a local key), the plugin token for `detect-stub`, the CoreNLP client token and the token for `code-extractor-ardoco`. The agent needs the `SANDMAN_CORENLP_URL` and `SANDMAN_CODE_MODEL_URL` variables for the ArDoCo detectors. At start it creates the KG schema from `contracts/kg/init.cypher`. It writes logs as JSON and exports traces if OpenTelemetry is on. See [Deployment](/openwiki/operations/deployment.md) and [Observability](/openwiki/operations/observability.md).

## Tests

- `DetectionScenarioTest`, `LifecycleTest`, `TransitionTableTest`, `FingerprintTest`, `WholeProjectTest`: run flow, re-detection and resolve rules.
- `DetectorRegistryTest`, `PluginTest`: config validation, fallback pairing and HTTP plugins.
- `ModelCodeDetectorTest`, `ArdocoIdDetectionTest`, `ArtemisIdDetectionTest`, `CodeStatementDetectionTest`: detectors against a test KG.
- `TlrLinksEquivalenceKgTest` and, in `detector-ardoco`, `BenchmarkEquivalenceTest`, `TlrLinksEquivalenceTest`: equivalence checks of the ArDoCo detectors.
- `NotificationsTest`, `AgentTest`, `SmokeTest`, `ModuleRulesTest`.
- In `detector-ardoco`: `MappingTest`, `CorenlpInterimSplitTest`, `CodeStatementToolsTest`, `PluginCodeModelSourceTest`, `ArtemisRunnerTest`.

<!-- openwiki: broken internal link [/openwiki/services/extraction-agent.md] link "/openwiki/services/extraction-agent.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/services/tlr-agent.md] link "/openwiki/services/tlr-agent.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/concepts/plugins.md] link "/openwiki/concepts/plugins.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/concepts/inconsistency-lifecycle.md] link "/openwiki/concepts/inconsistency-lifecycle.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/workflows/analysis-pipeline.md] link "/openwiki/workflows/analysis-pipeline.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
Related pages: [Extraction agent](/openwiki/services/extraction-agent.md), [TLR agent](/openwiki/services/tlr-agent.md), [Plugins](/openwiki/concepts/plugins.md), [Inconsistency lifecycle](/openwiki/concepts/inconsistency-lifecycle.md), [Analysis pipeline](/openwiki/workflows/analysis-pipeline.md).
