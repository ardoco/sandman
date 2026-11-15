---
type: service
title: Orchestrator
description: The rule-based workflow engine of SANDMAN. It covers SQLite state, the event-to-step rules with debounce and actionKey dedup, the executor loop with per-project lock and retries, the approval-gated LLM planner, and the workflows, requests and dead-events REST API.
tags: [orchestrator, workflows, rules, sqlite, executor, a2a, events, retries, rest-api]
sources:
  - id: openwiki-source-5db0a1d79c8c05052182b2dd
    resource: repo://config/orchestrator/rules.yaml
  - id: openwiki-source-0235ce3c8137ab64a972ef47
    resource: repo://services/orchestrator/src/sandman_orchestrator/app.py
  - id: openwiki-source-1eb3fbc3ea558798a36624ea
    resource: repo://services/orchestrator/src/sandman_orchestrator/metrics.py
  - id: openwiki-source-9d722d8d3427215562864d64
    resource: repo://services/orchestrator/src/sandman_orchestrator/migrations/001_init.sql
  - id: openwiki-source-0762df6792097a712ded0948
    resource: repo://services/orchestrator/src/sandman_orchestrator/migrations/005_plans.sql
  - id: openwiki-source-51064013ce95515bb02832c1
    resource: repo://services/orchestrator/src/sandman_orchestrator/orchestrator.py
  - id: openwiki-source-2f6145cae4a99295af9c441d
    resource: repo://services/orchestrator/src/sandman_orchestrator/planner.py
  - id: openwiki-source-bd2e113e89d5e36b5427f5b2
    resource: repo://services/orchestrator/src/sandman_orchestrator/rules.py
  - id: openwiki-source-7a994906a44d530280d744c5
    resource: repo://services/orchestrator/tests/test_executor.py
generated: { by: "claude-code", at: "2026-11-15T13:04:40.428Z" }
verified:
  - by: openwiki/0.7.3
    at: 2026-11-15T13:04:40.428Z
---

# Orchestrator

<!-- openwiki: broken internal link [/openwiki/workflows/analysis-pipeline.md] link "/openwiki/workflows/analysis-pipeline.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
`services/orchestrator` is the rule-based workflow engine (ADR-0006). It reads events from NATS, turns them into steps with fixed Python rules, and runs each step as an A2A task on an agent. It keeps all state in SQLite. It reads the knowledge graph (Traverse) only to look up artifact versions, projects and the project LLM policy. It never writes to the graph. See [Analysis pipeline](/openwiki/workflows/analysis-pipeline.md) for the end-to-end flow.

## Entry points and wiring

`app.build()` reads the `SANDMAN_*` settings plus `SANDMAN_STATE_DB` (default `/data/orchestrator.db`) and `SANDMAN_AGENTS` (`name=url,...`). It loads `config/orchestrator/rules.yaml` through the contracts library. The FastAPI lifespan then:

1. connects to NATS and ensures the stream;
2. calls `Orchestrator.recover()`;
3. starts two tasks: the executor loop (`run`) and the durable event consumer (`consume`).

<!-- openwiki: broken internal link [/openwiki/services/dashboard.md] link "/openwiki/services/dashboard.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/operations/deployment.md] link "/openwiki/operations/deployment.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
`/readyz` reports `sqlite`, `executor` and `nats`. It answers 503 if one is down. `/v1/status` returns running steps, running workflows and pending steps for the [dashboard](/openwiki/services/dashboard.md). Compose gives the service the agent URLs, a service token, an LLM key file, read-only `config` and `experiments` mounts, and the state volume. See [Deployment](/openwiki/operations/deployment.md).

If `llm_models_file`, `llm_base_url` and `llm_key` are set, `build()` creates a `ModelSelector`. The planner uses it to pick a client for the project policy. Without them the planner has no model.

## Persistence model

SQLite (`sqlite3`, migrations in `migrations/`) holds:

| Table | Content |
|---|---|
| `workflows` | id, project, trigger JSON, derived status, timestamps |
| `steps` | agent, skill, input, `action_key`, `mergeable`, status, attempts, A2A task id, result and error JSON, timing |
| `messages` | `message_id` to `step_id`, one row per submitted attempt |
| `inbox` | processed events by id (exactly-once intake) |
| `dead_events` | events that could not be processed |
| `plans` | one row per LLM plan (migration 005) |

The migrations add columns to `steps` over time: `traceparent` (002, so a step continues the trace of its trigger), `merged_into` (003), and `activity_text` and `activity_at` (004, live progress text of a running step).

## Event intake: exactly once, with a dead-event outlet

The consumer has the durable name `orchestrator` and subscribes to `sandman.>`. `EventConsumer.config()` sets `max_deliver` 5 with backoff 5, 30, 120 and 300 s. `Orchestrator.consume()` validates each event against `events.schema.json`, then calls `handle()`.

- `handle()` skips an event whose inbox row has `processed_at`. Otherwise it plans the follow-up steps and, in one SQLite transaction, writes the inbox row, completes the matching step and inserts new steps.
- A contract-invalid event goes to `dead_events` at once. Any other failure is redelivered until the last delivery (5), then it goes to `dead_events` and the message is acknowledged.
- An `inconsistency.status.changed` event writes an audit log line and creates no step.

## The rule table

`SKILL_AGENT` maps each skill to its agent:

| Skill | Agent |
|---|---|
| `extract-artifact-versions`, `prune-artifact-data`, `derive-architecture-model` | `extraction-agent` |
| `recover-trace-links`, `prune-trace-links` | `tlr-agent` |
| `detect-inconsistencies` | `inconsistency-agent` |

`rules.plan(event)` returns the follow-up steps of one event:

| Event | Steps |
|---|---|
| `ingestion.completed` | `extract` for created and reactivated versions. For deleted artifacts: `detect` (the findings of deleted artifacts resolve) and, if derivation is enabled and the actor is not `system:model-derivation`, `derive`. |
| `extraction.completed` | One `tlr` step per configured kind pair and changed side, with the counterpart current versions. Changed versions not covered by a link step get a `detect` step. A changed user-owned `architecture-doc` or `architecture-model` also starts `derive`. |
| `tracelinks.updated`, `tracelink.reviewed` | `detect` for the artifacts of the source and target versions |
| `retention.pruned` (scope `trace-links`) | `prune-artifact-data`, with the keep count, dry-run flag and protected hashes of the event |
| `inconsistencies.updated` | none; it closes the workflow |
| `inconsistency.status.changed` | none; audit only |

A change of the knowledge file `sandman-knowledge.yaml` detects the whole project, because declared links join elements of any artifact. The derived models (origin `derived`) do not start another derivation, so the loop ends.

<!-- openwiki: broken internal link [/openwiki/workflows/analysis-pipeline.md] link "/openwiki/workflows/analysis-pipeline.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
The [Analysis pipeline](/openwiki/workflows/analysis-pipeline.md) page shows how these steps chain. The kind pairs come from `rules.yaml`. No `approaches` list is set, so every enabled approach that supports a pair runs.

## Debounce, coalescing and actionKey dedup

- `actionKey` is `sha256(JCS {agent, skill, input, triggerId})`. A step is skipped if a step with the same key exists and is not `FAILED` or `CANCELED`. `force` disables the check.
- Mergeable steps (`tlr`, `detect`, `derive`) start after `debounceSeconds`. A new step of the same project and skill joins a pending, never attempted, mergeable step if `merge()` finds equal inputs apart from the id lists. The id lists are united. An absent scope means the whole project.
- If the merged step belongs to an older workflow, it moves to the newest workflow. The old workflow keeps a `SUCCEEDED` marker step with `merged_into` (R-023).

## The executor loop and its invariants

`tick()` runs after each wake-up or after the tick interval:

1. `schedule_retention()` and `expire_plans()`.
2. Start due `PENDING` steps. One running step per project holds the pipeline lock. A step waiting for a retry keeps the lock. At most `maxConcurrentPerAgent` steps run on one agent.
3. Poll due `RUNNING` steps.

`_start()` stores the `messageId` in `messages` before `SendMessage`, so a fast completion event always matches. A retry reuses the last message id if the previous attempt never got a task id. The step carries the `traceparent` and passes the actor to the agent (the manual actor, or `approvedBy` for an approved plan).

A step completes only on its completion event. `_complete()` finds the step by `causationId` equal to the message id. It ignores events for steps that are no longer active or whose message is not the newest. Polling only detects failures:

| Agent state | Result |
|---|---|
| `FAILED` with `BUDGET_EXCEEDED` | step `BLOCKED` |
| `FAILED` | retry if retryable, else `FAILED` |
| `REJECTED` | `FAILED`, not retryable |
| `CANCELED` | step `CANCELED` |
| `COMPLETED` or running, past the timeout | cancel the task (not if completed), then retry with `TIMEOUT` |
| agent unreachable | keep polling until the timeout |

Retries use `retry.maxAttempts` (3) and `backoff` (30 s, 2 m, 10 m). The poll interval grows from `poll.initial` to `poll.max`. The poll also stores the agent's activity text, cut to 200 characters. `recover()` at start schedules an immediate poll for running steps and processes unprocessed inbox rows.

### Workflow status

`workflow_status()` derives the status from the steps: `PENDING` if all steps are pending, `RUNNING` while any step is pending or running, else `BLOCKED`, `FAILED`, `CANCELED` or `SUCCEEDED`, in that order.

A completed step suppresses follow-up steps for single-step manual workflows (types other than `full` and `prune`) and for planner workflows. Event-triggered workflows, and manual `full` and `prune` workflows, chain through the event rules.

## Manual triggers

`POST /v1/workflows` accepts the types `full`, `extract`, `tlr`, `detect`, `prune` and `derive`.

| Type | Steps |
|---|---|
| `full`, `extract` | `extract` for all current versions; `full` then chains through the events |
| `tlr` | one step per kind pair, with all current versions |
| `detect` | one `detect` step with the given params |
| `derive` | one `derive` step |
| `prune` | `prune-trace-links`, with the keep count, dry-run flag and protected hashes of experiment manifests |

`trigger()` validates every step input against its `skills.schema.json` input definition. It raises `ValueError` if nothing can run. A scheduler also starts a `prune` workflow for each project every `retention.interval` (actor `system:retention-scheduler`). Retention is on by default with `dryRun: true`.

## LLM planner

The planner (ADR-0006, `planner.py`, `rules.yaml` section `planner`) is off by default. `POST /v1/requests` returns 501 if it is disabled.

1. `create_plan()` reads the project `llmPolicy` from the graph (404 for an unknown project) and selects a client.
2. `planner.propose()` asks the model for JSON that matches a strict schema. The step types are `extract`, `tlr`, `detect` and `derive`. Each step has `params` and a `rationale`. The model call uses temperature 0. The goal text is fenced as untrusted JSON with `<` and `>` escaped.
3. `planner.expand()` checks that the plan has at least one and at most `maxSteps` steps. It allows only fixed parameters per type and builds the concrete steps through `manual()`. The version ids come from the graph. The model cannot set them. Every input is validated against its skill schema. All broken rules are returned together (400).
4. The workflow is stored with `BLOCKED` steps and a `plans` row (`AWAITING`, with goal, model, resolved model, prompt hash, requester and expiry). Nothing runs.

`POST /v1/workflows/{id}/approval` decides the plan. Only an actor `user:...` may decide (403 for a service). Approval turns the `BLOCKED` steps into `PENDING` exactly once. Rejection cancels them. A plan whose `approvalTtl` (default 24 h) has passed is marked `EXPIRED`, and approval returns 409. `retry` does not start a plan that still awaits approval.

<!-- openwiki: broken internal link [/openwiki/operations/observability.md] link "/openwiki/operations/observability.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
`metrics.py` exports the gauges `sandman.orchestrator.plans.awaiting_approval` and `sandman.orchestrator.plans.oldest_waiting_age`. It also exports the counter `sandman.orchestrator.plans.outcomes`. See [Observability](/openwiki/operations/observability.md).

## REST API and security

The contract is `contracts/openapi/orchestrator.yaml`. Errors use `application/problem+json`. Every route except health needs a service token (`require_service`).

| Endpoint | Callers | Behavior |
|---|---|---|
| `GET /v1/workflows`, `GET /v1/workflows/{id}` | any service | List with `projectId`, `status`, `limit` and an offset `cursor`, or one workflow with its steps and plan |
| `POST /v1/workflows` | `query-service` | Create a manual workflow (202) |
| `POST /v1/workflows/{id}/cancel` | `query-service`, `dashboard` | Cancel pending and running steps; 409 if none is active |
| `POST /v1/workflows/{id}/retry` | `query-service`, `dashboard` | Make the `BLOCKED` steps pending; 409 if not `BLOCKED` |
| `POST /v1/requests` | `query-service` | Create a plan from text |
| `POST /v1/workflows/{id}/approval` | `query-service`, `dashboard` | Approve or reject a plan |
| `GET /v1/dead-events`, `POST /v1/dead-events/{id}/replay` | read: any; replay: `query-service`, `dashboard` | List or replay dead events |

Only `query-service` creates workflows and requests. Cancel, retry, approval and replay also allow `dashboard`. Other callers get 403.

<!-- openwiki: broken internal link [/openwiki/concepts/auth-and-roles.md] link "/openwiki/concepts/auth-and-roles.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
The actor comes from `trusted_actor`. Only a trusted caller may forward `X-Sandman-Actor`, and it must match `user:[A-Za-z0-9._@-]+`. Without it the actor is `service:<caller>`. See [Auth and roles](/openwiki/concepts/auth-and-roles.md).

## Dead events and replay

`GET /v1/dead-events` lists them. A replay moves the event back into the inbox, deletes the dead row and processes it again. If handling fails again, the event returns to `dead_events`.

## Configuration

`config/orchestrator/rules.yaml`:

| Key | Default | Meaning |
|---|---|---|
| `debounceSeconds` | 10 | Delay of mergeable steps |
| `maxConcurrentPerAgent` | 2 | Running steps per agent |
| `timeouts` | 15 m extract, 60 m tlr, 30 m detect, prune and derive | Per skill |
| `poll` | 30 s to 2 m | Failure polling |
| `retry` | 3 attempts, 30 s, 2 m, 10 m | Retryable failures |
| `tlr.kindPairs` | requirements to code, architecture-doc to model and to code, model to code | Pairs to link after changes |
| `modelDerivation` | enabled, per-project override | Derived architecture models |
| `retention` | enabled, 24 h, keep 20 versions, `dryRun: true`, `/experiments` | Scheduled prune |
| `planner` | disabled, 5 steps, 24 h | LLM planner |

<!-- openwiki: broken internal link [/openwiki/operations/configuration.md] link "/openwiki/operations/configuration.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
The rules themselves are fixed in code. See [Configuration](/openwiki/operations/configuration.md).

## Focused tests

| Test | Covers |
|---|---|
| `test_rules.py`, `test_rules_unit.py` | event to step rules, merge, config loading |
| `test_derive.py` | model derivation rules |
| `test_executor.py` | locks, retries, timeouts, completion events, coalescing |
| `test_planner.py` | plan schema, validation, approval, expiry |
| `test_rest.py`, `test_actor_forwarding.py` | API, caller checks, actor handling |
| `test_nats.py` | consumer, redelivery, dead events |

`tests/fakes.py` holds the fake agent and graph. `tests/e2e/test_walking_skeleton.py` runs the whole chain.

<!-- openwiki: broken internal link [/openwiki/workflows/analysis-pipeline.md] link "/openwiki/workflows/analysis-pipeline.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/concepts/event-bus.md] link "/openwiki/concepts/event-bus.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/concepts/inconsistency-lifecycle.md] link "/openwiki/concepts/inconsistency-lifecycle.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/services/query-service.md] link "/openwiki/services/query-service.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/services/dashboard.md] link "/openwiki/services/dashboard.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/services/extraction-agent.md] link "/openwiki/services/extraction-agent.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/services/tlr-agent.md] link "/openwiki/services/tlr-agent.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/services/inconsistency-agent.md] link "/openwiki/services/inconsistency-agent.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
Related pages: [Analysis pipeline](/openwiki/workflows/analysis-pipeline.md), [Event bus](/openwiki/concepts/event-bus.md), [Inconsistency lifecycle](/openwiki/concepts/inconsistency-lifecycle.md), [Query service](/openwiki/services/query-service.md), [Dashboard](/openwiki/services/dashboard.md), [Extraction agent](/openwiki/services/extraction-agent.md), [TLR agent](/openwiki/services/tlr-agent.md), [Inconsistency agent](/openwiki/services/inconsistency-agent.md).
