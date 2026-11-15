# Agent access through MCP

The Model Context Protocol (MCP) server `sandman-mcp` gives an agent read-only tools on SANDMAN. Claude Code and Claude Desktop are MCP clients. The server calls the REST API of the query-service. The query-service checks the token, the project scope and the Cypher guard.

## Set up

1. Create a personal API token. See [projects-and-access.md](projects-and-access.md).
2. Start the SANDMAN stack. See [getting-started.md](getting-started.md).
3. Add the server to Claude Code from a checkout:

```sh
claude mcp add sandman --env SANDMAN_TOKEN=<token> --env SANDMAN_URL=http://127.0.0.1:8080 \
  -- uv run --directory /path/to/sandman sandman-mcp
```

4. Ask the agent to list the projects.

| Variable | Meaning |
|---|---|
| `SANDMAN_TOKEN` | Bearer token. Required. The server exits at start if it is missing. |
| `SANDMAN_URL` | Base URL of the edge proxy. Default `http://127.0.0.1:8080`. |

## Transports

| Option | Effect |
|---|---|
| `--transport stdio` | Default. The client starts the server and talks over standard input and output. |
| `--transport streamable-http` | Serves HTTP on `127.0.0.1` only. |
| `--port N` | Sets the port of `streamable-http`. Default 8000. |

## Tools

Every tool is read-only. Tool and parameter names use `snake_case`. The server maps them to the REST fields.

| Tool | Use it to |
|---|---|
| `list_projects` | find the projects that the token may read |
| `get_schema` | read the graph model before you write Cypher |
| `ask` | ask a question in natural language. Parameters: `project_id`, `question`, `strategy`, `mode`, `as_of`, `as_of_revision` |
| `run_cypher` | run read-only Cypher in one project. Parameters: `project_id`, `cypher`, `params`, `limit`, `timeout_ms` |
| `list_trace_links` | list trace links. Filters: `approach`, `min_confidence`, `include_rejected` |
| `list_inconsistencies` | list findings. Filters: `status`, `type`, `severity`, `artifact_id`, `changed_since`, `limit`, `cursor` |
| `get_inconsistency` | read one finding with evidence and history |
| `get_element` | read one element of the trace view |
| `get_ingestion_impact` | read the impact of one ingestion. Parameters: `depth`, `limit` |
| `list_workflows` | list the workflows of a project. Filters: `status`, `limit`, `cursor` |
| `get_workflow` | read the state of one workflow |

`ask` and `run_cypher` work in one project. Pass `project_id` every time. See [querying.md](querying.md) for strategies, `asOf` and the Cypher scope rule.

## Limits

- No tool changes state. Ingestions, workflow triggers, link reviews, transitions and administration are not available.
- A text result has at most 20 000 characters. A longer result ends with a `truncated` note. Use `limit` or a narrower filter.
- A failed request returns the HTTP status and the `detail` of the problem document. The result never contains the token.
- The token role limits the data. A `403` means the token has no access to the project.
