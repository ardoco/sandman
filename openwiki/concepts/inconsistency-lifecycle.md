---
type: "Reference"
title: "Inconsistency Lifecycle"
openwiki_generated: true
sources:
  - id: openwiki-source-bbedf8c17d3f9bd019af1fdf
    resource: repo://adr/0007-inconsistency-lifecycle.md
  - id: openwiki-source-74be08f2b608e1180daad686
    resource: repo://libs/java/agent-lib/src/main/java/edu/kit/kastel/mcse/ardoco/sandman/agent/Ids.java
  - id: openwiki-source-56f92e5524a0f646881792ea
    resource: repo://services/inconsistency-agent/src/main/java/edu/kit/kastel/mcse/ardoco/sandman/inconsistency/DetectionService.java
  - id: openwiki-source-8be8ea983e006fc9b4075965
    resource: repo://services/inconsistency-agent/src/main/java/edu/kit/kastel/mcse/ardoco/sandman/inconsistency/Lifecycle.java
  - id: openwiki-source-af9069619f55fa2995c4442e
    resource: repo://services/inconsistency-agent/src/main/java/edu/kit/kastel/mcse/ardoco/sandman/inconsistency/TriageService.java
  - id: openwiki-source-7a04b5dbb7087c5caed377a4
    resource: repo://services/inconsistency-agent/src/test/java/edu/kit/kastel/mcse/ardoco/sandman/inconsistency/DetectionScenarioTest.java
  - id: openwiki-source-315a45623f5b5671a76979fd
    resource: repo://services/query-service/src/sandman_query/query.py
generated: { by: "claude-code", at: "2026-11-15T13:04:40.428Z" }
verified:
  - by: openwiki/0.7.3
    at: 2026-11-15T13:04:40.428Z
---


# Inconsistency Lifecycle

Detected inconsistencies are not one-shot events: users triage them (accept, reject, defer, resolve) and detectors run again and again as artifacts change. ADR-0007 (`adr/0007-inconsistency-lifecycle.md`) fixes a six-state machine — `OPEN`, `DEFERRED`, `ACCEPTED`, `REJECTED`, `RESOLVED`, `REOPENED` — with two disjoint transition sources (user and system), deterministic re-detection matching via fingerprints, and full provenance via `StatusChange` nodes. This page documents the rules precisely and where each rule lives in code.

## Where the machine lives

The canonical definition is `Lifecycle` in the inconsistency-agent — a pure, I/O-free Java class:

```java
public enum Status { OPEN, DEFERRED, ACCEPTED, REJECTED, RESOLVED, REOPENED }
```

- `Lifecycle.userTargets(from)` — user-choosable targets per status (`services/inconsistency-agent/src/main/java/edu/kit/kastel/mcse/ardoco/sandman/inconsistency/Lifecycle.java`).
- `Lifecycle.systemTargets(from)` — system targets after a detection run (`Lifecycle.java`).
- `Lifecycle.reasonRequired(to)` — a reason is mandatory for `ACCEPTED`, `REJECTED` and `DEFERRED` (`Lifecycle.java`).
- `Lifecycle.autoResolvable(status, verification)` — which items a *non-detection* cause may auto-resolve (`Lifecycle.java`).

The query-service mirrors the *user* transition table as a literal dict `USER_TRANSITIONS` in `services/query-service/src/sandman_query/query.py`, explicitly commented "mirrors the inconsistency-agent lifecycle (ADR-0007)". Any change to `Lifecycle.userTargets` must be mirrored there by hand — the two tables are not generated from a shared source.

## The state machine

```mermaid
stateDiagram-v2
    [*] --> OPEN: detector creates finding
    RESOLVED --> OPEN: user
    OPEN --> DEFERRED: user, reason required
    OPEN --> ACCEPTED: user, reason required
    OPEN --> REJECTED: user, reason required
    OPEN --> RESOLVED: user
    REOPENED --> DEFERRED: user, reason required
    REOPENED --> ACCEPTED: user, reason required
    REOPENED --> REJECTED: user, reason required
    REOPENED --> RESOLVED: user
    DEFERRED --> OPEN: user
    DEFERRED --> ACCEPTED: user, reason required
    DEFERRED --> REJECTED: user, reason required
    DEFERRED --> RESOLVED: user
    ACCEPTED --> OPEN: user
    REJECTED --> OPEN: user
    OPEN --> RESOLVED_SYS: system, not redetected and fully in scope
    DEFERRED --> RESOLVED_SYS: system, not redetected and fully in scope
    REOPENED --> RESOLVED_SYS: system, not redetected and fully in scope
    OPEN --> REOPENED_SYS: system, re-detected
    DEFERRED --> REOPENED_SYS: system, re-detected
    RESOLVED --> REOPENED_SYS: system, re-detected
    ACCEPTED --> REOPENED_SYS2: system, evidence hash changed
    REJECTED --> REOPENED_SYS2: system, re-detected with changed evidence
    RESOLVED_SYS --> RESOLVED: verification confirmed
    REOPENED_SYS --> REOPENED
    REOPENED_SYS2 --> REOPENED
```

*User and system transitions of the ADR-0007 inconsistency lifecycle. Solid labels marked "user" are chosen via the triage API; labels marked "system" are applied automatically after a detection run (see the system rules below). Every transition writes a `StatusChange` node.*

### User transitions

From the ADR and `Lifecycle.userTargets`:

| from | allowed user targets |
|---|---|
| `OPEN`, `REOPENED` | `DEFERRED`, `ACCEPTED`, `REJECTED`, `RESOLVED` |
| `DEFERRED` | `OPEN`, `ACCEPTED`, `REJECTED`, `RESOLVED` |
| `ACCEPTED`, `REJECTED` | `OPEN` (re-open a decision) |
| `RESOLVED` | `OPEN` (re-open a resolved item; `verification` returns to `none`) |

A reason is **required** for `ACCEPTED`, `REJECTED` and `DEFERRED` (`Lifecycle.reasonRequired`); blank reasons are rejected with HTTP 422 by `TriageService.transition`. An optional `cause` (enum `TriageCause` in `contracts/common.schema.json`, e.g. `extraction-error`, `link-error`, `detector-error`) is stored on the `StatusChange` and published in the event; a `cause` together with a transition to `OPEN` is rejected with 422.

**Optimistic concurrency.** The user names the status they believe the item is in (`expectedStatus`). `TriageService.transition` first checks `Lifecycle.userAllowed(expected, to)` — the caller's *expected* status, not the stored one — then executes a guarded Cypher update `MATCH ... WHERE i.status = $expected ...` (`TriageService.java`). If the stored status has since changed, the write matches zero rows and the user gets HTTP **409** ("status is no longer ...") (`TriageService.java`). This is why a forbidden transition yields 422 while a stale expectation yields 409.

Side effects on other properties (`TriageService.java`):

- A user `RESOLVED` sets `verification = 'pending'` — the user *claims* fixed; the system later confirms via re-detection.
- Leaving `RESOLVED` (to `OPEN`) resets `verification` to `none`.
- A user `ACCEPTED` or `REJECTED` snapshots the current `evidenceHash` into `acceptedEvidenceHash` — the evidence the decision was made against.

On success the agent publishes `sandman.inconsistency.status.changed` via the A2A event sink; a publish failure is logged but the transition stays committed (an outbox is a documented future option) (`TriageService.java`).

### System transitions (after a detection run with scope S)

`DetectionService.detect` runs detectors, prepares validated findings, and then applies all writes in a single transaction (`DetectionService.java`). System rules (ADR-0007 + amendment, implemented in `DetectionService.write`, `DetectionService.java`):

1. **Re-detected `RESOLVED` → `REOPENED`** (`reason = 're-detected'`), regardless of whether the user or system produced the `RESOLVED`.
2. **Re-detected `ACCEPTED`/`REJECTED` → `REOPENED` only if `evidenceHash` differs from `acceptedEvidenceHash`** — i.e. the underlying content actually changed. If the hash matches, the decision stands and only `lastRunId`/`detectorVersion` are touched (`TOUCH`) (`DetectionService.java`).
3. **Re-detected `OPEN`/`REOPENED`/`DEFERRED` → refreshed** in place (props updated, `INVOLVES` edges re-linked), status unchanged.
4. **Not re-detected and fully inside scope → `RESOLVED` with `verification = 'confirmed'`** (`reason = 'not-redetected'`). "Fully inside scope" means *every* artifact of the item's involved keys is in the run's `scopeArtifactIds`; a run without `scopeArtifactIds` means the whole project. Detectors with scope mode `WHOLE_PROJECT` skip the per-artifact scope check. Additionally, only items whose detector **completed** in this run may be auto-resolved — a detector that was not selected, disabled, or failed leaves its items untouched (`DetectionService.java`, guard `completed.contains(...)`).
5. **Outside scope → untouched** (the scope check in rule 4 is what enforces this).
6. **Deleted artifacts → `RESOLVED` (`reason = 'artifact-deleted'`, `verification = 'confirmed'`)**: any auto-resolvable item that involves an artifact with no current version is resolved by *every* detection run, independent of scope and of which detectors ran (`DetectionService.java`). If the artifact returns and the finding is re-detected, rule 1 reopens it.
7. **Auto-resolvable states only**: non-detection resolution applies to `OPEN`, `REOPENED`, `DEFERRED`, and `RESOLVED` with `verification = 'pending'` (`Lifecycle.autoResolvable`). `ACCEPTED`, `REJECTED` and confirmed `RESOLVED` are never changed by these rules.

Every system write is **conditional on the observed status** — each Cypher batch statement guards with `WHERE i.status = x.observed` (and, for resolution, `i.verification = x.verification`) against a snapshot taken *before the detectors ran* (`DetectionService.java`). If a user transitioned an item concurrently, the user's decision wins and the system write silently matches zero rows. A failing detector only makes the run `partial` (and its types never auto-resolve); it does not fail the whole run (`DetectionService.java`).

## Fingerprints and evidence hashes

### Fingerprint (identity across runs)

An inconsistency's identity is `Ids.stableId("inc", projectId, fingerprint)`, where

```
fingerprint = sha256(type + U+001F + detectorId + U+001F + k1 + U+001F + ... + kn)
```

with (`libs/java/agent-lib/src/main/java/edu/kit/kastel/mcse/ardoco/sandman/agent/Ids.java`):

- the involved keys `k1..kn` **sorted byte-wise by UTF-8**;
- a key is either an **element key** or, for a finding that involves a trace link, `sourceKey->targetKey` (`DetectionService.prepare`, `DetectionService.java`);
- the **detector id without its version** (`InconsistencyDetector.id()` is documented as "stable id without version; part of the fingerprint").

Consequences (ADR-0007):

- **Survives new artifact versions.** Element keys are stable across versions (a new `ArtifactVersion` gets new element *ids* but the same *keys*), so re-detection after a re-ingest matches the existing `Inconsistency` node and triage decisions persist. This is why option M2 (matching by element ids) was rejected: it breaks on every version.
- **Survives detector upgrades** (version excluded) and new link ids (`sourceKey->targetKey` instead of the `TraceLink.id`).
- **Breaks on renames.** A renamed element gets a new key, so the fingerprint changes and the finding appears as a *new* inconsistency. Accepted as a ceiling; cross-rename key mapping is a possible later amendment.

The fingerprint is stored on the node and indexed (`contracts/kg/init.cypher`: `CREATE INDEX FOR (n:Inconsistency) ON (n.fingerprint);`), and returned by the triage detail view (`TriageService.java`).

### Evidence hash (content change detection)

`Prepared.evidenceHash` is `Ids.evidenceHash`: sha256 over the distinct, byte-wise sorted `key=contentHash` pairs of the involved elements' **current content hashes**: it captures *what the evidence is now*, not just *which elements are involved*. Stored as `evidenceHash` on refresh, and snapshotted into `acceptedEvidenceHash` on user ACCEPT/REJECT — this pair drives rule 2 above.

## StatusChange provenance

Every transition — user and system, including the initial `detected` creation — creates a `StatusChange` node attached via `HAS_STATUS_CHANGE` with fields `from`, `to`, `actor`, optional `reason`, optional `cause` (user), `at`, and (system) `runId`:

- **User**: `actor = user:<name>`, written by `TriageService.transition`'s `TRANSITION` Cypher (`TriageService.java`).
- **System**: `actor = system:<detector>` — the detector id for detection writes (`DetectionService.java`), or `system:<detector>` via the item's stored detector for resolution (`DetectionService.java`) — with machine reasons `re-detected`, `not-redetected`, or `artifact-deleted`.

The triage detail view returns the full `history` ordered by `at` (`TriageService.java`), and the query-service's `INCONSISTENCIES` export assembles the same history (`services/query-service/src/sandman_query/query.py`). The detail view also returns `allowedTransitions` computed live from `Lifecycle.userTargets`, so clients never hardcode the table; the query-service computes the same list from its mirrored `USER_TRANSITIONS`.

## Verification lifecycle

`verification` is a companion property, not a state: `none` while open/reopened/deferred, `pending` after a user claims `RESOLVED`, and `confirmed` when the system confirms via `not-redetected` or `artifact-deleted` resolution (`TriageService.java`, `DetectionService.java`). A `pending`-verified `RESOLVED` item is still auto-resolvable — the system may overwrite the user's unverified claim.

## Confirmation

Per ADR-0007, the decision is confirmed by state-machine unit tests covering every allowed/forbidden transition, and a scenario test `detect → accept → change artifact → re-detect → REOPENED` (`services/inconsistency-agent/src/test/java/edu/kit/kastel/mcse/ardoco/sandman/inconsistency/DetectionScenarioTest.java`), plus `FingerprintTest` checking fingerprints against contract vectors (`contracts/conformance/vectors.json` referenced from `Ids`).

## Related pages

<!-- openwiki: broken internal link [/openwiki/services/inconsistency-agent.md] link "/openwiki/services/inconsistency-agent.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
- [/openwiki/services/inconsistency-agent.md](/openwiki/services/inconsistency-agent.md) — the service that owns `Lifecycle`, `DetectionService` and `TriageService`.
<!-- openwiki: broken internal link [/openwiki/services/query-service.md] link "/openwiki/services/query-service.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
- [/openwiki/services/query-service.md](/openwiki/services/query-service.md) — the mirrored `USER_TRANSITIONS` table and the export queries.
<!-- openwiki: broken internal link [/openwiki/architecture/knowledge-graph.md] link "/openwiki/architecture/knowledge-graph.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
- [/openwiki/architecture/knowledge-graph.md](/openwiki/architecture/knowledge-graph.md) — `Inconsistency`/`StatusChange` nodes and indexes.
<!-- openwiki: broken internal link [/openwiki/workflows/analysis-pipeline.md] link "/openwiki/workflows/analysis-pipeline.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
- [/openwiki/workflows/analysis-pipeline.md](/openwiki/workflows/analysis-pipeline.md) — where detection runs are triggered.
