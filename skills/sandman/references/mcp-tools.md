# MCP tools

The server `sandman-mcp` offers 14 tools. Every tool is read-only. Tool names and parameter names use `snake_case`.

Each result is text with at most 20 000 characters. A longer result ends with a `truncated` note.

## Tools

| Tool | Use it to | Parameters |
|---|---|---|
| `list_projects` | find the projects that the token may read | none |
| `get_schema` | read the graph model before you write Cypher | none |
| `ask` | ask a question in natural language | `project_id`, `question`, `strategy`, `mode`, `as_of`, `as_of_revision` |
| `run_cypher` | run read-only Cypher in one project | `project_id`, `cypher`, `params`, `limit`, `timeout_ms` |
| `list_trace_links` | list trace links | `project_id`, `approach`, `min_confidence`, `include_rejected` |
| `list_inconsistencies` | list findings | `project_id`, `status`, `type`, `severity`, `artifact_id`, `changed_since`, `limit`, `cursor` |
| `get_inconsistency` | read one finding with evidence and history | `inconsistency_id` |
| `get_element` | read one element of the trace view | `project_id`, `element_id` |
| `get_ingestion_impact` | read the impact of one ingestion | `project_id`, `ingestion_id`, `depth`, `limit` |
| `list_workflows` | list the workflows of a project | `project_id`, `status`, `limit`, `cursor` |
| `get_workflow` | read the state of one workflow | `workflow_id` |
| `search_code` | find current code elements by part of a name | `project_id`, `query`, `kind`, `limit` |
| `get_code_element` | read one code element by `key` | `project_id`, `key`, `limit` |
| `code_overview` | count code elements per artifact and kind, and list the elements without a trace link | `project_id` |

## Order of use

1. Call `list_projects` first.
2. Call `ask` for a question in natural language.
3. Call `search_code`, then `get_code_element`, for questions about code.
4. Call `list_inconsistencies`, then `get_inconsistency`, for findings.
5. Call `get_schema`, then `run_cypher`, if no other tool fits.

## Notes

- `ask` strategies: `auto`, `cypher`, `graphrag`, `explore`. Modes: `answer`, `cypher-only`.
- `as_of` is an ISO-8601 time. `as_of_revision` is a source revision, for example a Git commit. Send at most one of them.
- `search_code` kinds: `file`, `package`, `type`, `method`. The query is not case-sensitive.
- `get_code_element` returns the summary, the text (2000 characters at most), the parent, the children, the dependencies and the active trace links.
- The limit of `search_code` and `get_code_element` is 1 to 200. The default is 50.
- `run_cypher` has `limit` 1 to 1000 and `timeout_ms` 100 to 30 000.
- A failed call returns the HTTP status and the `detail` of the problem document.

## No tool for a change

Warning: No MCP tool changes state. For ingestions, workflows, link reviews and transitions, use `references/rest-api.md`. Ask the user first.
