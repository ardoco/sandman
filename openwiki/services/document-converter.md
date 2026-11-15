---
type: service
title: Document converter
description: The document-converter service (FastAPI, Docling). It converts PDF and DOCX files of the artifact store to Markdown for the extraction-agent, in a resource-limited offline worker process. It covers the API, path safety, queueing, limits, model prefetch and tests.
tags: [document-converter, docling, python, extraction, security]
verified:
  - by: openwiki/0.7.3
    at: 2026-11-15T13:04:40.428Z
sources:
  - id: openwiki-source-3370405efb3988c154f4e3fe
    resource: repo://services/document-converter/src/sandman_document_converter/app.py
  - id: openwiki-source-80601a1b4a24f8c7ba588a09
    resource: repo://services/document-converter/src/sandman_document_converter/convert.py
  - id: openwiki-source-a5b65f12e5211a1875e84762
    resource: repo://services/document-converter/src/sandman_document_converter/prefetch.py
  - id: openwiki-source-df625747e90f314e77ff3ba4
    resource: repo://services/document-converter/src/sandman_document_converter/worker.py
generated: { by: "claude-code", at: "2026-11-15T13:04:40.428Z" }
---

# Document converter

<!-- openwiki: broken internal link [/openwiki/services/extraction-agent.md] link "/openwiki/services/extraction-agent.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
`services/document-converter` turns one PDF or DOCX file of the artifact store into Markdown. Only the [extraction agent](/openwiki/services/extraction-agent.md) may call it. The agent uses the Markdown to build document elements. If the converter is not available, the extraction agent does not depend on it at start, so a missing converter does not stop ingestion of other files. The service uses Docling for layout and table structure, with no OCR.

## API

| Endpoint | Behavior |
|---|---|
| `POST /v1/convert` | Body `{path, format}` with `format` `pdf` or `docx`. `path` is relative to the artifact store root. The answer is `{markdown}`. Only the caller `extraction-agent` is allowed, otherwise 403. |
| `GET /v1/status` | Any service token may read it. The details show `maxPages` and `waiting`. |
| `GET /healthz`, `GET /readyz` | `readyz` answers 503 if the artifact store is not mounted. |

<!-- openwiki: broken internal link [/openwiki/concepts/auth-and-roles.md] link "/openwiki/concepts/auth-and-roles.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
The service verifies bearer tokens with the shared service-token file (`SANDMAN_SERVICE_VERIFY_FILE`). It mounts the artifact store read-only. See [Auth and roles](/openwiki/concepts/auth-and-roles.md).

Error mapping:

| Status | Cause |
|---|---|
| 400 | absolute, NUL or outside path, a file that cannot be opened, a non-regular file, or wrong magic bytes (`%PDF-` for pdf, `PK\x03\x04` for docx) |
| 404 | file not found |
| 422 | `conversion failed: <reason>` with a short reason: file too large, timeout, worker failed or output too large |
| 503 | queue full (with `Retry-After: 10`) or client disconnected |

## Path and file safety

`open_in` resolves the path strictly below the artifact store and rejects paths outside it. It opens the file once with `O_NOFOLLOW | O_NONBLOCK | O_CLOEXEC`, so a FIFO does not block the service. It accepts regular files only and checks the magic bytes of the requested format. The worker reads that open descriptor as `/dev/fd/<fd>`. A file swapped after validation is therefore not read.

## Queue

A semaphore allows `SANDMAN_CONVERTER_CONCURRENCY` conversions at once (default 1). `SANDMAN_CONVERTER_MAX_QUEUE` more requests may wait (default 4). Beyond that the service answers 503 with `Retry-After`. A waiting request whose client has disconnected is not converted. Invalid values stop the service at start.

## Worker process

`to_markdown` runs `sandman_document_converter.worker` as a subprocess. Only the worker module imports Docling. The subprocess has these limits:

- its own session, with the whole process group killed on every exit (also grandchildren);
- a minimal environment (`PATH`, `HOME`, locale, temp and thread variables, the models directory). It has no service secrets or tokens (`worker_env`). Hugging Face offline mode and no telemetry are forced;
- a wall-clock timeout, `RLIMIT_CPU` of twice the timeout (CPU time adds all threads) and, on Linux, an address-space limit set by the worker before it imports Docling and torch;
- stdout capped at 5 MB, stderr kept as the last 2000 bytes. An error message shows only the last stderr line, with control characters removed and cut to 300 characters;
- stdout is replaced by stderr inside the worker, so libraries cannot pollute the Markdown;
- Docling runs with `do_ocr=False`, `enable_remote_services=False`, only the formats PDF and DOCX, and models from `SANDMAN_MODELS_DIR`.

| Variable | Default |
|---|---|
| `SANDMAN_CONVERTER_TIMEOUT_SECONDS` | 120 |
| `SANDMAN_CONVERTER_MEMORY_BYTES` | 8 GiB (address space; torch and docling-parse reserve about 6 GiB) |
| `SANDMAN_CONVERTER_MAX_PAGES` | 300 |
| `SANDMAN_CONVERTER_MAX_FILE_BYTES` | 50 MiB |

Caution: the module does not isolate the network at OS level. Offline mode only stops the Hugging Face client. The compose network `internal` provides the isolation: no egress and no published port.

## Models

`prefetch.py` runs at image build. It downloads the layout model (`docling-layout-heron`) and the TableFormer accurate model at pinned Hugging Face commits. It checks every file against a pinned sha256 and fails on any mismatch, missing file or extra file. It then converts a bundled PDF (`selfcheck.pdf`) offline with an empty Hugging Face cache. This shows that the models come only from the models directory. Downloads retry on HTTP 429, 5xx and connection errors with backoff. Update the pins together with Docling. Licenses are in `THIRD-PARTY.md`.

## Deployment

<!-- openwiki: broken internal link [/openwiki/services/dashboard.md] link "/openwiki/services/dashboard.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/operations/deployment.md] link "/openwiki/operations/deployment.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
Compose runs it with `mem_limit: 3g`, `pids_limit: 512`, the artifact store mounted read-only and no published port. It is one of the `SANDMAN_TARGETS` of the [dashboard](/openwiki/services/dashboard.md). See [Deployment](/openwiki/operations/deployment.md).

## Tests

- `test_app.py`: caller check, path traversal and symlink rejection, FIFO, NUL bytes, swapped file, serialized conversions, full queue 503, disconnected client, startup bounds and health.
- `test_convert.py`: timeout, grandchildren kill, memory limit, output cut, crash by signal, no secrets in the worker environment, prefetch verification and retry, limits from the environment, and golden Markdown for `teastore.pdf`, `teastore.docx` and `structure.docx`. It also checks that sentence keys match text extraction and that DOCX headings equal the Markdown sections.

<!-- openwiki: broken internal link [/openwiki/services/extraction-agent.md] link "/openwiki/services/extraction-agent.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/workflows/analysis-pipeline.md] link "/openwiki/workflows/analysis-pipeline.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/operations/deployment.md] link "/openwiki/operations/deployment.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
Related pages: [Extraction agent](/openwiki/services/extraction-agent.md), [Analysis pipeline](/openwiki/workflows/analysis-pipeline.md), [Deployment](/openwiki/operations/deployment.md).
