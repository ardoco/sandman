---
type: workflow
title: End-to-End Analysis Pipeline
description: The cross-service SANDMAN chain from a CLI snapshot ingestion through extraction, trace-link recovery and inconsistency detection to triage and auto-resolution — the orchestrator's event-to-step rules, manual triggers, the per-project pipeline lock, and the walking-skeleton e2e test that proves the whole flow.
tags: [analysis-pipeline, orchestrator, workflows, ingestion, extraction, trace-links, inconsistency-detection, events, e2e, walking-skeleton]
sources:
  - id: openwiki-source-5db0a1d79c8c05052182b2dd
    resource: repo://config/orchestrator/rules.yaml
  - id: openwiki-source-f76f7647bb4863904698e6a8
    resource: repo://docs/user/workflows.md
  - id: openwiki-source-e6983534cddb7cfcb27d6076
    resource: repo://services/extraction-agent/src/sandman_extraction/ingest.py
  - id: openwiki-source-0235ce3c8137ab64a972ef47
    resource: repo://services/orchestrator/src/sandman_orchestrator/app.py
  - id: openwiki-source-51064013ce95515bb02832c1
    resource: repo://services/orchestrator/src/sandman_orchestrator/orchestrator.py
  - id: openwiki-source-bd2e113e89d5e36b5427f5b2
    resource: repo://services/orchestrator/src/sandman_orchestrator/rules.py
  - id: openwiki-source-7a994906a44d530280d744c5
    resource: repo://services/orchestrator/tests/test_executor.py
  - id: openwiki-source-6839f4b36ea347c01db70560
    resource: repo://services/orchestrator/tests/test_rules.py
  - id: openwiki-source-978bfb5a18e1159117bc728b
    resource: repo://tests/e2e/test_walking_skeleton.py
generated: { by: "claude-code", at: "2026-11-15T13:04:40.428Z" }
verified:
  - by: openwiki/0.7.3
    at: 2026-11-15T13:04:40.428Z
---

# End-to-End Analysis Pipeline

<!-- openwiki: broken internal link [/openwiki/services/extraction-agent.md] link "/openwiki/services/extraction-agent.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/services/orchestrator.md] link "/openwiki/services/orchestrator.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
One ingestion starts a chain of reactions. The user or CI uploads a project snapshot with the CLI. The [extraction agent](/openwiki/services/extraction-agent.md) stores the versions and publishes `sandman.ingestion.completed`. From there the [orchestrator](/openwiki/services/orchestrator.md) runs the analysis agents step by step. Each step starts when the completion event of the earlier step arrives. The step types are `extract-artifact-versions`, `recover-trace-links` and `detect-inconsistencies`. The last event, `sandman.inconsistencies.updated`, closes the workflow. Users then triage the findings in the console. Later ingestions resolve or reopen findings through the same chain.

This page describes the flow across services. The service pages describe the internals.

Events are the only signal the orchestrator chains steps on. The chaining rules are fixed Python code, not an LLM (ADR-0006). The same ingestion therefore gives the same workflow, and the rules run in unit tests without containers.

## The chain

```mermaid
sequenceDiagram
    autonumber
    actor Dev as CI or maintainer
    participant CLI as sandman CLI
    participant QS as query-service
    participant EX as extraction-agent
    participant KG as Traverse
    participant BUS as NATS JetStream
    participant ORC as orchestrator
    participant TLR as tlr-agent
    participant INC as inconsistency-agent

    Dev->>CLI: sandman ingest --mode full --revision REV DIR
    CLI->>QS: check hashes, then upload only missing files
    QS->>EX: forward with service token and actor
    EX->>KG: versioning transaction
    EX->>BUS: publish ingestion.completed
    BUS->>ORC: deliver event, inbox exactly once
    ORC->>EX: A2A extract-artifact-versions
    EX->>KG: elements, relations, explicit links
    EX->>BUS: publish extraction.completed
    BUS->>ORC: step SUCCEEDED, plan tlr per kind pair
    ORC->>TLR: A2A recover-trace-links
    TLR->>KG: trace links, activated in one final transaction
    TLR->>BUS: publish tracelinks.updated
    BUS->>ORC: step SUCCEEDED, plan detect
    ORC->>INC: A2A detect-inconsistencies
    INC->>KG: findings and lifecycle transitions in one transaction
    INC->>BUS: publish inconsistencies.updated
    BUS->>ORC: no follow-up, workflow SUCCEEDED
```

Three transports work together:

| Transport | Use |
|---|---|
| REST | User intake (CLI to query-service to extraction agent) and triage (console to query-service to inconsistency agent) |
| A2A | Commands from the orchestrator to the agents |
| NATS JetStream | Domain events that move the chain forward |

<!-- openwiki: broken internal link [/openwiki/architecture/system-overview.md] link "/openwiki/architecture/system-overview.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/concepts/event-bus.md] link "/openwiki/concepts/event-bus.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
See [System overview](/openwiki/architecture/system-overview.md) and [Event bus](/openwiki/concepts/event-bus.md). The workflow id travels as `correlationid` on events and as `sandman.workflowId` in A2A metadata. Each completion event carries `causationid`, the `messageId` of the A2A request that started the task.

## The rule table

The rules are in `rules.plan()`. `rules.yaml` sets only timings, limits, kind pairs, retention, derivation and the planner. `SKILL_AGENT` routes each skill to its agent:

| Skill | Agent |
|---|---|
| `extract-artifact-versions`, `prune-artifact-data`, `derive-architecture-model` | `extraction-agent` |
| `recover-trace-links`, `prune-trace-links` | `tlr-agent` |
| `detect-inconsistencies` | `inconsistency-agent` |

| Event | Planned steps |
|---|---|
| `sandman.ingestion.completed` | `extract` for created and reactivated versions (not debounced). If artifacts were deleted: a mergeable `detect` for the deleted artifacts, so their findings resolve. In the same case a `derive` step, if the actor is not `system:model-derivation` and derivation is on for the project. |
| `sandman.extraction.completed` | Resolve the changed versions with a read-only graph query. For each kind pair and each changed side, one `tlr` step: changed versions against the current versions of the other kind. Every changed version that no `tlr` step covers gets a mergeable `detect`. If a changed version is a user-owned `architecture-doc` or `architecture-model`, a `derive` step follows. |
| `sandman.tracelinks.updated`, `sandman.tracelink.reviewed` | One mergeable `detect` for the artifacts of the source and target versions |
| `sandman.retention.pruned` (scope `trace-links`) | `prune-artifact-data` with keep count, dry-run flag and protected hashes |
| `sandman.inconsistencies.updated` | none; the last step closes the workflow |
| `sandman.inconsistency.status.changed` | none; audit log line only |

Rules about scope:

- Detection scope is always a set of artifact ids. A change of `sandman-knowledge.yaml` detects the whole project, because declared links join elements of any artifact.
- The orchestrator reads the graph only through the read-only `Graph` protocol (`versions`, `current`, `projects`, `policy`).
- Derived models (origin `derived`) do not start another derivation, so the loop ends.
- The kind pairs are configuration. The shipped pairs are requirements to code, architecture-doc to architecture-model, architecture-doc to code and architecture-model to code. No `approaches` list is set, so every enabled approach that supports a pair runs. Without a pair, `extraction.completed` plans only detection.

### The starting gate

`sandman.ingestion.completed` is published only if the ingestion created, reactivated or deleted something. The extraction agent stores an `eventPublished` flag on the `Ingestion` node. It starts as `true` if nothing changed. The event id is a `uuid5` of the ingestion id, so JetStream drops a duplicate publish. The agent publishes pending events again at start and before each intake. An unchanged snapshot therefore starts no workflow. The e2e test checks this.

## Step completion

Each agent publishes one completion event per A2A task. The orchestrator uses it like this:

1. `_start` stores the `messageId` and sets the step to `RUNNING` before `SendMessage`. A completion event that arrives before the HTTP answer still finds its step.
2. `_complete` finds the step by `causationid`. The step becomes `SUCCEEDED` with the event payload as result. The follow-up steps join the same workflow. A2A `GetTask` polling detects only failures, never success.
3. A late or duplicate event is inert. If the step is no longer `PENDING` or `RUNNING`, or the message is not the newest of the step, the event is logged as stale and `_complete` suppresses all follow-ups.
4. A completion event with an unknown `causationid` is treated like a fresh event and starts a new workflow.
5. Follow-ups are also suppressed for planner workflows and for manual workflows other than `full` and `prune`. These are single-step by design.
6. `handle` writes the inbox row and the new steps in one SQLite transaction. A redelivered event with a processed inbox row returns at once. An event that keeps failing goes to `dead_events` on the fifth delivery. An invalid event goes there at once. An operator replays it with `POST /v1/dead-events/{eventId}/replay`.

## Sequencing: lock, debounce, dedup

Detection must not run on half-written links. `tick` therefore enforces these limits:

- At most one step of a project is `RUNNING`. A step that waits for a retry keeps the lock. Different projects run in parallel.
- `maxConcurrentPerAgent` (2) limits the running steps on one agent across projects.

Triggers during a busy period are coalesced:

- Mergeable steps (`tlr`, `detect`, `derive`) start `debounceSeconds` (10) after insertion.
- A new spec joins a `PENDING` step of the same skill and project that never ran. `merge()` requires equal members apart from the id lists (`artifactVersionIds`, `sourceVersionIds`, `targetVersionIds`, `scopeArtifactIds`). It unites the lists. If a list exists on one side only, it is dropped. An absent `scopeArtifactIds` means the whole project, so a merge widens the scope. The debounce window restarts.
- If the target step belongs to an older workflow, it moves to the newer one.
- `extract`, prune and every manual step start as soon as they are due.

`actionKey` is a hash of agent, skill, input and trigger id. A step is skipped if a step with the same key exists and is not `FAILED` or `CANCELED`. `force` disables the check. The trigger id is the event id or the manual request id. Only a duplicate of the same trigger is suppressed. A revert, which reactivates old versions, publishes a new event and plans new steps.

## Manual triggers

`POST /v1/workflows` on the orchestrator accepts the types `full`, `extract`, `tlr`, `detect`, `prune` and `derive`. `manual()` plans them:

| Type | Steps |
|---|---|
| `detect` | one `detect` step with `{projectId, **params}` |
| `derive` | one `derive` step |
| `prune` | one `prune-trace-links` step with keep count, dry-run flag and protected hashes |
| `extract`, `full` | one `extract` step over all current versions; `full` then chains through the event rules in one workflow |
| `tlr` | one `tlr` step per kind pair with all current versions of the pair |

<!-- openwiki: broken internal link [/openwiki/services/orchestrator.md] link "/openwiki/services/orchestrator.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
Every step input is validated against the input definition in `skills.schema.json`. If nothing can run, the call fails. The REST answer is 400. Only `query-service` and `dashboard` may call the orchestrator for writes, and users trigger through the query-service with `POST /v1/projects/{projectId}/workflows`. The query-service forwards the acting user in `X-Sandman-Actor`, and the orchestrator passes it to the agent. A scheduler also starts a `prune` workflow per project every retention interval. See [Orchestrator](/openwiki/services/orchestrator.md).

## What each step does

| Step | Agent | Result |
|---|---|---|
<!-- openwiki: broken internal link [/openwiki/services/extraction-agent.md] link "/openwiki/services/extraction-agent.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/services/code-extractor-ardoco.md] link "/openwiki/services/code-extractor-ardoco.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
| `extract-artifact-versions` | [Extraction agent](/openwiki/services/extraction-agent.md) | Elements, relations and explicit-reference links. Plugins such as the [code extractor](/openwiki/services/code-extractor-ardoco.md) add code elements. Event: `extraction.completed`. |
<!-- openwiki: broken internal link [/openwiki/services/tlr-agent.md] link "/openwiki/services/tlr-agent.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
| `recover-trace-links` | [TLR agent](/openwiki/services/tlr-agent.md) | One `Run` per approach. Links are written inactive in batches and activated in one final transaction. Event: one `tracelinks.updated` with all runs. |
<!-- openwiki: broken internal link [/openwiki/services/inconsistency-agent.md] link "/openwiki/services/inconsistency-agent.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
| `detect-inconsistencies` | [Inconsistency agent](/openwiki/services/inconsistency-agent.md) | Detector runs, fingerprints and lifecycle transitions in one transaction. Event: `inconsistencies.updated` with new, reopened and auto-resolved ids. |
| `derive-architecture-model` | Extraction agent | A derived architecture model, if the project has none from users. |

<!-- openwiki: broken internal link [/openwiki/concepts/inconsistency-lifecycle.md] link "/openwiki/concepts/inconsistency-lifecycle.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
The detection step applies the [Inconsistency lifecycle](/openwiki/concepts/inconsistency-lifecycle.md). A user decision wins, because every system write is conditional on the status seen before the detectors ran.

## Failure behavior

- A retryable failure retries up to `maxAttempts` (3) with the waits 30 s, 2 min and 10 min. The timeouts per skill are 15 min (extract), 60 min (tlr) and 30 min (detect, prune, derive).
- A non-retryable error fails the step and the workflow. The chain stops. A later ingestion or a manual trigger starts a new one.
- `BUDGET_EXCEEDED` sets the step to `BLOCKED`. The workflow waits for an operator.
- A partial result still completes the chain. A failed plugin or detector marks the run `partial`, and the event shows it.
- Events are not lost in practice. Producers publish pending events again, JetStream drops duplicates, and the orchestrator inbox and dead events cover the consumer side.

## The walking-skeleton e2e test

`tests/e2e/test_walking_skeleton.py` runs the whole chain against a real stack. No LLM key is needed.

### Run it

<!-- openwiki: broken internal link [/openwiki/testing/testing-and-ci.md] link "/openwiki/testing/testing-and-ci.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
- `make e2e` runs the e2e files in strict replay mode on the compose `stubs` profile. See [Testing and CI](/openwiki/testing/testing-and-ci.md). The `stubs` profile adds the `plugin-stubs` container, which serves the extract stub over A2A and the detect stub over HTTP.
- The test skips unless `SANDMAN_E2E` is set. It first requires `GET /readyz` on `SANDMAN_E2E_URL` (default `http://127.0.0.1:8080`, the edge proxy).
- The admin account must change its bootstrap password. The test logs in with `admin_bootstrap_password`, sets the password from `e2e_admin_password`, and creates a personal token in the console. It tries the new password first, because an earlier run already changed it. `make e2e` therefore changes the admin password of the stack. Run it only on a throwaway deployment.
- Every run creates a project `e2e-<6 hex>` and the users `alice` (maintainer), `bob` (triager) and `carol` (viewer).
- The test polls workflows every 2 s with a 240 s limit. After the unchanged re-send it waits 15 s, longer than the debounce window.

### Scenario

The fixture `tests/e2e/fixtures/mini` has snapshot `s1` (six files) and `s2` (one changed heading and one deleted file).

| Phase | Check |
|---|---|
| Snapshot 1 through the CLI | 6 created versions. The first workflow has four `SUCCEEDED` steps: `derive-architecture-model`, `extract-artifact-versions`, `recover-trace-links` and `detect-inconsistencies`. |
| Graph content | Three `Requirement` nodes, `MediaCache` as `CodeUnit`, runs by `code-extractor`, `stub-name-match` and a detector run that lists `artemis-id`, `stub-untraced` and `detect-stub`. |
| Links | Active `explicit-reference` (REQ-1 to `MediaCacheTest`) and `stub-name-match` (REQ-1 to `MediaCache`). |
| Detectors | `artemis-id` completes. `ardoco-id` is skipped. A plugin warning reaches `detectorRuns[].warnings`. |
| Findings | Two `OPEN` `untraced-requirement` findings, with one notification line each. |
| Triage | carol gets 403. A stale `expectedStatus` gets 409. bob defers REQ-3. |
| Read isolation, export | An anchored count works for carol. An unanchored query gives 422. The CSV export holds both approaches. |
| Snapshot 2 | One created, one deleted. The workflow succeeds. REQ-2 becomes `RESOLVED` with `verification: confirmed` and actor `system:stub-untraced`. |
| Unchanged re-send | All id lists are empty. No new workflow after 15 s. |
| Revert to `s1` | Two reactivated versions, none created. REQ-2 becomes `REOPENED`. REQ-3 stays `DEFERRED`. |
| Manual `tlr` with `force` | One workflow with only `recover-trace-links`. Exactly one active explicit link remains. |
| Changed requirements file | One new version. The explicit link points to the current REQ-1 element, and no active link points to a non-current element. |

## Focused tests

<!-- openwiki: broken internal link [/openwiki/services/orchestrator.md] link "/openwiki/services/orchestrator.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
`services/orchestrator/tests` runs the real orchestrator against fake A2A agents without a network. `test_rules.py` and `test_rules_unit.py` pin the rule rows and the merge. `test_executor.py` pins chaining, retries, timeouts, `BLOCKED`, restart recovery and replay. `test_derive.py`, `test_planner.py`, `test_rest.py` and `test_nats.py` cover derivation, the planner, the API and the consumer. See [Orchestrator](/openwiki/services/orchestrator.md). The e2e files `test_link_review_and_cause.py`, `test_change_impact.py` and `test_knowledge_declared.py` cover follow-up chains such as link review and declared knowledge.

<!-- openwiki: broken internal link [/openwiki/services/orchestrator.md] link "/openwiki/services/orchestrator.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/concepts/event-bus.md] link "/openwiki/concepts/event-bus.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/services/extraction-agent.md] link "/openwiki/services/extraction-agent.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/services/tlr-agent.md] link "/openwiki/services/tlr-agent.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/services/inconsistency-agent.md] link "/openwiki/services/inconsistency-agent.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/concepts/inconsistency-lifecycle.md] link "/openwiki/concepts/inconsistency-lifecycle.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/integrations/cli.md] link "/openwiki/integrations/cli.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/testing/testing-and-ci.md] link "/openwiki/testing/testing-and-ci.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/operations/deployment.md] link "/openwiki/operations/deployment.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/operations/configuration.md] link "/openwiki/operations/configuration.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
Related pages: [Orchestrator](/openwiki/services/orchestrator.md), [Event bus](/openwiki/concepts/event-bus.md), [Extraction agent](/openwiki/services/extraction-agent.md), [TLR agent](/openwiki/services/tlr-agent.md), [Inconsistency agent](/openwiki/services/inconsistency-agent.md), [Inconsistency lifecycle](/openwiki/concepts/inconsistency-lifecycle.md), [CLI](/openwiki/integrations/cli.md), [Testing and CI](/openwiki/testing/testing-and-ci.md), [Deployment](/openwiki/operations/deployment.md), [Configuration](/openwiki/operations/configuration.md).
