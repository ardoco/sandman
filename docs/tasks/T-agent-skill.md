# Agent skill: use SANDMAN through MCP or REST

Milestone: agent access (follow-up of `T-mcp-code-tools.md`) · Effort S · Depends on: T-mcp-server, T-mcp-code-tools

Status: planned (2026-11-15)

## Context

The MCP server gives an agent tools. An agent still needs to know how to use them: which tool first, how to scope a question, when to use Cypher, and what to do without MCP. The REST API has more endpoints than the MCP server (ingestions, workflows, link reviews, transitions, exports).

## Goal

A user installs one skill. The agent then knows how to work with SANDMAN: it prefers the MCP tools, falls back to the REST API with `curl`, and asks before it changes state.

## Decisions

| # | Question | Decision |
|---|----------|----------|
| 1 | Format | Agent Skills format: a folder with `SKILL.md` (YAML front matter `name`, `description`) and reference files. Works in Claude Code and other clients that read this format. |
| 2 | Location | `skills/sandman/` in the repository. |
| 3 | Install | Copy or symlink the folder to `~/.claude/skills/sandman` (user) or `.claude/skills/sandman` (project). Documented in `docs/user/agents-mcp.md`. No install script. |
| 4 | Structure | `SKILL.md` stays short: setup check, decision flow, rules. `references/mcp-tools.md` lists the tools. `references/rest-api.md` lists the endpoints with a `curl` example each. `references/graph-model.md` summarizes the graph model and has ready Cypher for code, trace links and findings. |
| 5 | Auth | The skill reads `SANDMAN_URL` and `SANDMAN_TOKEN` from the environment. It never prints or stores the token. |
| 6 | Writes | Read operations run without asking. The skill tells the agent to ask the user before every state change: ingestion, workflow, request, approval, link review, transition, suggestion. |
| 7 | Source of truth | The skill lists the tools and endpoints from `tools/mcp` and `contracts/openapi/query-service.yaml`. A test fails if a tool or an operation is missing from the reference files. |

## Steps

Each step ends with its check. Keep the handoff note `.work/T-agent-skill.md` up to date. Commit each step.

1. `skills/sandman/SKILL.md` and the three reference files. Write the prose in short sentences (see the writing rules in `CLAUDE.md` of the user, controlled language).
   Check: a pytest in `tools/mcp/tests` that parses the front matter (`name: sandman`, non-empty `description`), asserts every registered MCP tool name appears in `references/mcp-tools.md`, and every `operationId` of `contracts/openapi/query-service.yaml` appears in `references/rest-api.md`.
2. Docs: section "Install the skill" in `docs/user/agents-mcp.md`, with the copy and symlink commands. Link from `docs/user/README.md` if it lists agent pages.
   Check: links valid, `make lint`.

## Acceptance criteria

- `uv run pytest tools/mcp`, `make lint` pass.
- Every `curl` example in `rest-api.md` uses `$SANDMAN_URL` and `$SANDMAN_TOKEN`. No literal token appears.
- `SKILL.md` has fewer than 150 lines.
