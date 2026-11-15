---
type: integration
title: SANDMAN CLI
description: The sandman CLI (tools/cli) classifies and ingests project snapshots, lists and waits for workflows, exports trace links or inconsistencies, reports change impact, and runs the offline evaluation harness; online commands use the query-service API behind the edge proxy.
tags: [cli, ingestion, integration, http-client, ci]
sources:
  - id: openwiki-source-347cd1bc79ebcafdfaf73fed
    resource: repo://contracts/openapi/query-service.yaml
  - id: openwiki-source-978bfb5a18e1159117bc728b
    resource: repo://tests/e2e/test_walking_skeleton.py
  - id: openwiki-source-e4ba50b6d12e6f0659bbaa6e
    resource: repo://tools/cli/src/sandman_cli/__main__.py
  - id: openwiki-source-92cf716eaaba8ae15651738c
    resource: repo://tools/cli/src/sandman_cli/classification.py
  - id: openwiki-source-ebbd30e57fe6f2ce77cdb447
    resource: repo://tools/cli/tests/test_cli.py
generated: { by: "claude-code", at: "2026-11-15T13:04:40.428Z" }
verified:
  - by: openwiki/0.7.3
    at: 2026-11-15T13:04:40.428Z
---

# SANDMAN CLI

<!-- openwiki: broken internal link [/openwiki/services/query-service.md] link "/openwiki/services/query-service.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
The `sandman` command (`tools/cli`, package `sandman_cli`, entrypoint `tools/cli/src/sandman_cli/__main__.py`) is the machine-facing front door of SANDMAN. It turns a directory (typically a Git checkout) into a manifest plus a tar archive and uploads it as an *ingestion*. It also lists or waits for the analysis workflows, exports results, and reports change impact. It is a thin HTTP client over the [query-service API](/openwiki/services/query-service.md). It implements no analysis itself.

## Connection and authentication

<!-- openwiki: broken internal link [/openwiki/services/extraction-agent.md] link "/openwiki/services/extraction-agent.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
Online commands send every request to one base URL, `$SANDMAN_URL` (default `http://127.0.0.1:8080`, the edge proxy). They carry a personal bearer token from `--token-file` or `$SANDMAN_TOKEN`. If no token exists, the command stops with an error. The query-service forwards ingestions to the [extraction-agent](/openwiki/services/extraction-agent.md) and workflow calls to the orchestrator, so the CLI needs no other URL. Offline commands (`classify`, `eval ...`) need no token and make no HTTP call. Project ids must match `[a-z0-9][a-z0-9-]{1,62}`. Workflow ids must match `wf_[0-9a-f]{32}`. Ingestion ids must match `ing_[0-9a-f]{32}`.

## Commands

| Command | Purpose | Network |
|---|---|---|
| `ingest` | Upload a full or partial snapshot | yes |
| `classify` | Preview and correct file classification | no |
| `workflows` | List workflows or wait for one | yes |
| `export` | Export trace links or inconsistencies | yes |
| `impact` | Show changed and affected elements of an ingestion | yes |
| `eval` | Evaluation harness (compare, equal, pilot, contamination, perturb, removal, label-sample, label-score, nlquery) | no, except `nlquery classify` |

### `sandman ingest`

```text
sandman ingest --project ID --mode full|partial [--revision REV] [--kind-rule 'glob=kind' ...] [--review|--no-review] DIR
```

Mode `full` means the snapshot is the complete project state, and the server deletes paths that are missing. Mode `partial` uploads only the given files. `--revision` is recorded as `sourceRevision`.

```mermaid
sequenceDiagram
    participant CLI as sandman CLI
    participant QS as query-service (edge proxy)
    participant EX as extraction-agent (via forward)
    CLI->>CLI: classify files, build manifest
    CLI->>QS: POST /v1/projects/ID/ingestions/check (manifest JSON)
    QS->>EX: forward manifest
    EX-->>CLI: 200 { missing: [sha256...] }
    CLI->>CLI: build gzipped tar of files with missing hashes
    CLI->>QS: POST /v1/projects/ID/ingestions (multipart: manifest + archive)
    EX-->>CLI: 201 Ingestion JSON (printed to stdout)
```

Steps:

1. Load the project and run the review gate (see Classification). Files with kind `ignored` are dropped. If no files remain, the command exits with an error.
2. Build the manifest: `mode`, `classifierVersion`, `kindRules` (without `ignored` rules), optional `sourceRevision`, and `files` with `path` and `sha256`.
3. Post the manifest to `/ingestions/check`. The response lists the hashes the server does not know.
4. Build the archive in memory as a gzipped tar of the missing files. If nothing is missing, omit the archive part and send the manifest only.
5. Post the multipart request. The `Ingestion` JSON goes to stdout. Counts and warnings go to stderr.
6. Compare the kind counts of the server with the local preview. Print a warning if they differ.

A continuous-integration job can run `sandman ingest --mode full --revision <commit>` on every push. Only changed files create versions, and an unchanged snapshot triggers no workflow.

### Classification (`classify` and the review gate)

The scan returns sorted relative POSIX paths. It skips symlinks, any path with a dot-prefixed part, and `sandman.yaml`. The file `sandman.yaml` is project-local config and is never ingested.

Files are ignored if `.gitignore` excludes them or if a folder name is in the fixed list (`node_modules`, `target`, `build`, `dist`, `out`, `venv`, `__pycache__`, `vendor`). A user rule can override this.

The rule precedence is:

1. `--kind-rule 'glob=kind'` (repeatable);
2. `kindRules` written by hand in `DIR/sandman.yaml`;
3. `reviewedRules` in the managed block of `sandman.yaml`;
4. built-in ADR folder rules;
5. the classifier heuristic from `sandman_agent` (`CLASSIFIER_VERSION`).

`sandman classify DIR` prints the folded classification tree. Options:

| Option | Effect |
|---|---|
| `--open PATH`, `--all` | Expand folders |
| `--files` | Flat tab-separated list: path, kind, format, source, reason |
| `--json` | Machine output (used by the desktop app) |
| `-i` | Review weak classifications interactively, then write |
| `--write`, `--rules-stdin` | Write the managed block; stdin takes JSON corrections |
| `--check` | Exit 1 if weak files are not reviewed |
| `--pin-legacy` | Write rules that keep the previous kind of files the classifier changed |
| `--force` | Overwrite a hand-edited managed block |

During `ingest`, the review gate prints the tree. If weak classifications exist and are not yet reviewed, it asks whether to review, proceed or abort. Without a terminal it exits with code 2 and asks for `classify -i` or `--no-review`. `--review` forces the session.

### `sandman workflows`

```text
sandman workflows --project ID
sandman workflows --project ID --wait ID [--timeout 600] [--poll 2]
```

Without `--wait`, it prints the first page of workflows as tab-separated `id status trigger.kind createdAt`. With `--wait`, it polls `GET /v1/workflows/ID` every `--poll` seconds until the status is `SUCCEEDED`, `FAILED`, `CANCELED` or `BLOCKED`. It prints step transitions and activity text to stderr. After `--timeout` seconds it exits with `sandman: timeout waiting for ID`. Only `SUCCEEDED` exits 0. `BLOCKED` means the workflow waits for a user action, so the wait ends with exit 1.

### `sandman export`

```text
sandman export --project ID tracelinks|inconsistencies [--format csv|json|<benchmark format>] [--approach A] [--code-root P]
```

For `csv` and `json`, it fetches `GET /v1/projects/ID/export/<what>` and writes the body to stdout. Benchmark formats (`FORMATS`) are valid for `tracelinks` only. They read links through `POST /v1/query/cypher` and convert them locally.

### `sandman impact`

```text
sandman impact --project ID ING_ID [--depth 1..4] [--format json|markdown]
```

It reads `GET /v1/projects/ID/ingestions/ING_ID/impact`. Markdown output has a warning if the analysis is incomplete, a table of up to 50 affected elements, and a link to the console report.

### `sandman eval`

<!-- openwiki: broken internal link [/openwiki/concepts/query-strategies.md] link "/openwiki/concepts/query-strategies.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
The `eval` commands support the evaluation protocol in `experiments/PROTOCOL.md`. Most run offline on exported files. They compute metrics with confidence intervals, test exact equality of link sets, plan run counts, give a memorization verdict, rename identifiers, evaluate the removal protocol, and prepare or score blinded rater sheets. `eval nlquery` checks the NL query evaluation set. Its `classify` subcommand posts questions with strategy `auto` and writes the chosen strategies (see [Query strategies](/openwiki/concepts/query-strategies.md)).

## Tests and related pages

- `tools/cli/tests/test_cli.py` tests the CLI against `httpx.MockTransport`: kind-rule order, manifest of the `mini/s1` fixture, upload of only missing files, manifest-only upload, wait polling and step output, list and export output, impact output, HTTP error exit, and symlink skipping.
- `tools/cli/tests/test_classification.py` and `test_classify_cases.py` cover classification; the `test_evaluation_*` files cover the harness.
- The e2e walking skeleton (`tests/e2e/test_walking_skeleton.py`, gated on `SANDMAN_E2E=1`) calls `sandman_cli.__main__.main(["ingest", ...])` in-process against a running stack and checks created, reactivated and deleted counts.

<!-- openwiki: broken internal link [/openwiki/services/query-service.md] link "/openwiki/services/query-service.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/services/extraction-agent.md] link "/openwiki/services/extraction-agent.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/workflows/analysis-pipeline.md] link "/openwiki/workflows/analysis-pipeline.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/concepts/auth-and-roles.md] link "/openwiki/concepts/auth-and-roles.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
Related pages: [Query service](/openwiki/services/query-service.md), [Extraction agent](/openwiki/services/extraction-agent.md), [Analysis pipeline](/openwiki/workflows/analysis-pipeline.md), [Auth and roles](/openwiki/concepts/auth-and-roles.md).
