---
type: service
title: Code extractor (ArDoCo)
description: The code-extractor-ardoco plugin (Quarkus, Java 21). It stages project files, runs ArDoCo's AllLanguagesExtractor and returns CodeUnit/TestCase elements (sandman.plugin.extract) or the raw code model ACM (sandman.plugin.code-model). It covers caller checks, staging safety, determinism, limits and container hardening.
tags: [plugin, java, ardoco, code-model, extraction, security]
verified:
  - by: openwiki/0.7.3
    at: 2026-11-15T13:04:40.428Z
sources:
  - id: openwiki-source-39b446fb18e7ddf4812ef534
    resource: repo://deploy/docker-compose.yml
  - id: openwiki-source-d14e0d908a9f52578a437ead
    resource: repo://services/code-extractor-ardoco/Dockerfile
  - id: openwiki-source-17b68e23dc8aad88df4a8a28
    resource: repo://services/code-extractor-ardoco/src/main/java/edu/kit/kastel/mcse/ardoco/sandman/code/CodeModelSkill.java
  - id: openwiki-source-8f222b24d114e0f19398c655
    resource: repo://services/code-extractor-ardoco/src/main/java/edu/kit/kastel/mcse/ardoco/sandman/code/CodeService.java
  - id: openwiki-source-3b464e48a8f09bff20faea78
    resource: repo://services/code-extractor-ardoco/src/main/java/edu/kit/kastel/mcse/ardoco/sandman/code/ElementMapping.java
  - id: openwiki-source-563ee71728af9709ee03c2ed
    resource: repo://services/code-extractor-ardoco/src/main/java/edu/kit/kastel/mcse/ardoco/sandman/code/ExtractSkill.java
  - id: openwiki-source-470db7616de187c87c51fcd0
    resource: repo://services/code-extractor-ardoco/src/main/java/edu/kit/kastel/mcse/ardoco/sandman/code/Limits.java
  - id: openwiki-source-499d011f6335b79412d83551
    resource: repo://services/code-extractor-ardoco/src/main/java/edu/kit/kastel/mcse/ardoco/sandman/code/Staging.java
generated: { by: "claude-code", at: "2026-11-15T13:04:40.428Z" }
---

# Code extractor (ArDoCo)

<!-- openwiki: broken internal link [/openwiki/architecture/agent-libraries.md] link "/openwiki/architecture/agent-libraries.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
`services/code-extractor-ardoco` is a Quarkus plugin that turns source files into code structure. It uses ArDoCo's `AllLanguagesExtractor` (Java via Eclipse JDT, other languages typed by Magika). It exposes two A2A skills on port 8000 through the shared Java agent libraries (see [Agent libraries](/openwiki/architecture/agent-libraries.md)). The agent card is `contracts/agent-cards/code-extractor-ardoco.json`.

## Skills and callers

| Skill | Caller | Result |
|---|---|---|
| `sandman.plugin.extract` | `extraction-agent` | `PluginExtractOutput`: elements, relations and warnings for the artifacts of the call |
| `sandman.plugin.code-model` | `tlr-agent`, `inconsistency-agent` | `{acm}`: the ArDoCo code model (ACM) of all current code artifacts, as ArDoCo writes it |

<!-- openwiki: broken internal link [/openwiki/concepts/plugins.md] link "/openwiki/concepts/plugins.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/concepts/auth-and-roles.md] link "/openwiki/concepts/auth-and-roles.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
Each skill checks `ctx.caller()` and answers `FORBIDDEN` for any other caller. The caller comes from the inbound token: compose gives the plugin one token file per caller (`SANDMAN_PLUGIN_INBOUND_TOKEN_FILES`). The plugin makes no outbound call and has no service token. At start, `CodeService` requires the settings `pluginInboundTokens` and `artifactStore`. See [Plugins](/openwiki/concepts/plugins.md) and [Auth and roles](/openwiki/concepts/auth-and-roles.md).

## Flow

1. The caller sends project paths with absolute `storagePath` values inside the shared artifact store (mounted read-only at `/artifacts`). The extract input also carries `context.currentArtifacts`, so the model sees the whole project and not only the changed files.
2. `Staging.stage` validates the items and copies them into a fresh temporary directory at their project paths.
3. `IdentifierProvider.reset()` runs, then `AllLanguagesExtractor` extracts a `CodeModel` with metamodel `CODE_WITH_COMPILATION_UNITS_AND_PACKAGES`.
4. For `extract`, `ElementMapping` maps the model. For `code-model`, ArDoCo writes the ACM and `canonicalizeCodeFiles` normalizes it.
5. The staging directory and Magika's temporary files are deleted.

## Element mapping

`ElementMapping` builds keys from paths, qualified names and method names, never from ACM ids, because ACM ids depend on extraction order. Elements get the label `CodeUnit` for artifacts of kind `code` and `TestCase` for kind `test`. Kinds are `type`, `method`, `test-class` and `test-method`. Relations use type `DEPENDS_ON` and point only to files in the current set. If an artifact yields no elements, a warning says that only the file element is returned. ArDoCo percent-encodes paths, so the mapping decodes them (Java paths fully, shell paths only in the directory part).

## Determinism

ArDoCo takes ids from one JVM-global counter. A static lock allows one extraction at a time, and every call resets the counter first, so equal input gives an equal ACM. If the lock is not free within `SANDMAN_CODE_LOCK_TIMEOUT_SECONDS` (default 300), the call fails with the retryable `DEPENDENCY_UNAVAILABLE`. Magika returns files in an order that depends on the random staging directory. `canonicalizeCodeFiles` therefore sorts `codeFiles` by path, reuses the ids in sorted order and removes repeated entries of one path and unit.

## Input safety

Customer input is untrusted. `Staging` rejects, with `INVALID_INPUT`:

- project paths that are empty, longer than 4096 characters, absolute, or that contain a backslash, NUL, or an empty, `.` or `..` segment;
- a path used twice with different content, or paths that conflict as file and directory;
- a `storagePath` that is not absolute and normalized, lies outside the store, passes a symbolic link, is not a regular file, or is a hard link (link count above 1);
- more files or bytes than the limits allow, including a file that grows while it is copied.

Copying uses `NOFOLLOW_LINKS`. Nothing outside the store is read and nothing outside the staging directory is written. Unexpected failures return `INTERNAL` with the exception class and message.

## Limits and resources

| Variable | Default | Meaning |
|---|---|---|
| `SANDMAN_CODE_MAX_FILES` | 20 000 | files per call |
| `SANDMAN_CODE_MAX_BYTES` | 64 MB | total bytes per call |
| `SANDMAN_CODE_MAX_FILE_BYTES` | 4 MB | bytes per file |

A value outside 1 to the maximum, or a non-number, stops the process at start (`IllegalArgumentException`). The body limit is 32 MB. In compose the container has `-Xmx2560m`, `mem_limit: 4g`, `pids_limit: 512`, a read-only root file system, no capabilities, `no-new-privileges`, no egress network and no published port. `/tmp` is a 320 MB `noexec` tmpfs. `MaxCapInputTest` shows that 64 MB of dense Java needs 1.5 to 2.0 GB of heap, because ArDoCo keeps every AST.

Magika writes `tmp_magika*.tmp` copies of every classified file and never deletes them. Each call deletes them before and after the extraction, so customer code does not stay in the temporary directory.

## Image

The Dockerfile uses digest-pinned Maven and Temurin images. The build runs `scripts/ardoco-id-bootstrap.sh` first. Onnxruntime is unpacked at build time to `/opt/onnxruntime` and `-Donnxruntime.native.path` points to it, because the `noexec` `/tmp` blocks `dlopen`. Magika and JDT are inside the jar, so the image downloads nothing at run time. The process runs as user `sandman` (uid 10001).

## Tests

The tests in `src/test` pin these behaviors:

- `ElementMappingTest`: keys, relations and test classification on fixtures.
- `CodeModelEquivalenceTest` and `CodeModelSkillTest`: the `code-model` output and its stability.
- `MixedLanguagesTest`: Java, C++, Python and shell input.
- `HostileInputTest`: path, link and size attacks on `Staging`.
- `MaxCapInputTest`: the largest input under the caps.
- `PluginServiceTest`: caller checks and the A2A surface.

<!-- openwiki: broken internal link [/openwiki/services/extraction-agent.md] link "/openwiki/services/extraction-agent.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/services/tlr-agent.md] link "/openwiki/services/tlr-agent.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/services/inconsistency-agent.md] link "/openwiki/services/inconsistency-agent.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/concepts/plugins.md] link "/openwiki/concepts/plugins.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/operations/deployment.md] link "/openwiki/operations/deployment.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
Related pages: [Extraction agent](/openwiki/services/extraction-agent.md), [TLR agent](/openwiki/services/tlr-agent.md), [Inconsistency agent](/openwiki/services/inconsistency-agent.md), [Plugins](/openwiki/concepts/plugins.md), [Deployment](/openwiki/operations/deployment.md).
