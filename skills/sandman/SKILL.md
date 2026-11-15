---
name: sandman
description: Use SANDMAN to answer questions about a project's requirements, documentation, architecture models, code, trace links and inconsistency findings. Use it when the user mentions SANDMAN, trace links, traceability, or findings. Prefer the sandman MCP tools. Use curl with the REST API if no MCP tools exist.
---

# SANDMAN

SANDMAN keeps a knowledge graph per project. The graph holds requirements, documentation, models, code, trace links and inconsistency findings. This skill tells you how to query it and how to change it safely.

## Check the setup

1. Look for the MCP tools `list_projects` and `ask`. If they exist, use the MCP path.
2. If the tools do not exist, check the environment variables `SANDMAN_URL` and `SANDMAN_TOKEN`.
3. If `SANDMAN_URL` is not set, use `http://127.0.0.1:8080`.
4. If `SANDMAN_TOKEN` is not set, ask the user to create a personal API token. Do not ask the user to paste the token into the chat.
5. Call `list_projects` (MCP) or `GET /v1/projects` (REST) to test the connection.

Warning: Never print, log, store or echo the token. Never write it into a file or a command line. Use `$SANDMAN_TOKEN` in every command.

## Choose the path

| Situation | Path |
|---|---|
| MCP tools exist | Use the MCP tools. See `references/mcp-tools.md`. |
| No MCP tools, `curl` exists | Use the REST API. See `references/rest-api.md`. |
| The user wants a change of state | Use the REST API. The MCP tools are read-only. |

The REST API has authentication with a bearer token only. The console login with a cookie is not for agents. Do not call `login` or `logout`.

## Answer a question

1. Call `list_projects`. Pick the project. If more than one project fits, ask the user.
2. Pass `project_id` in every call that needs it.
3. For a question in natural language, call `ask` with `strategy` `auto`.
4. For a question about code, call `search_code`, then `get_code_element`, or call `code_overview`.
5. For findings, call `list_inconsistencies`, then `get_inconsistency`.
6. For trace links, call `list_trace_links`.
7. If the tools above do not answer the question, call `get_schema`, then `run_cypher`.
8. Report the evidence: keys, paths, trace link confidence and finding ids.

## Use Cypher

Read `references/graph-model.md` before you write Cypher. These rules apply:

- Only read queries run. `CREATE`, `MERGE`, `SET`, `DELETE` and `CALL` fail with `422`.
- Anchor every `MATCH` to the project. Use `{projectId: $projectId}` on the node.
- Read current data only. Use the pattern `CURRENT_VERSION` then `HAS_ELEMENT`.
- Set a small `limit`. If the result has `truncated`, add a filter.
- If the guard rejects the query, read the message and rewrite the query in a plain form.

## Change state

Warning: The following operations change state. Ask the user and wait for a clear "yes" before each call.

- Ingestions: `checkIngestion` (read-only check), `createIngestion`.
- Workflows and requests: `createWorkflow`, `createRequest`, `decideWorkflowApproval`.
- Link reviews: `reviewTraceLink`.
- Transitions: `transitionInconsistency`.
- Suggestions: `createSuggestion`. This call runs a model and records a result.
- Tokens, users, projects and members: `createToken`, `revokeToken`, `createUser`, `updateUser`, `putProject`, `putMember`, `deleteMember`.

Before you ask, tell the user the project, the target object, the exact change and the reason. Make one call for each approval. Do not repeat an approval for a later, different change.

If the token role is too low, the API answers `403`. Tell the user. Do not look for a way around it.

## Handle errors

| Status | Action |
|---|---|
| `401` | The token is wrong or expired. Ask the user for a new token. |
| `403` | The role is too low. Tell the user which role the call needs. |
| `404` | The project or object does not exist, or the token cannot read it. |
| `409` | The state changed. Read the object again, then ask the user. |
| `422` | The request is invalid. Read the `detail` field and correct the request. |
| `503` | A service is not ready. Wait and try again once. |

## Know the limits

- Every MCP result has at most 20 000 characters. Use `limit` or a narrower filter.
- `asOf` and `asOfRevision` read an earlier state. Only `ask` supports them.
- A trace link has a status: `candidate`, `confirmed` or `rejected`. Do not treat `candidate` as confirmed.
- A finding is advice from detectors. The user decides about its status.

## Reference files

- `references/mcp-tools.md`: the 14 MCP tools with parameters.
- `references/rest-api.md`: every REST operation with a `curl` example.
- `references/graph-model.md`: the graph model and ready Cypher queries.
