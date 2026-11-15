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

Every MCP tool is read-only. The REST API also has calls that change state. Only the skill describes them. Tool and parameter names use `snake_case`. The server maps them to the REST fields.

| Tool | Use it to |
|---|---|
| `list_projects` | find the projects that the token may read |
| `get_schema` | read the graph model before you write Cypher |
| `ask` | ask a question in natural language. Parameters: `project_id`, `question`, `strategy`, `mode`, `as_of`, `as_of_revision` |
| `run_cypher` | run read-only Cypher in one project. Parameters: `project_id`, `cypher`, `params`, `limit`, `timeout_ms` |
| `list_trace_links` | list trace links. Parameters: `project_id`. Filters: `approach`, `min_confidence`, `include_rejected` |
| `list_inconsistencies` | list findings. Parameters: `project_id`. Filters: `status`, `type`, `severity`, `artifact_id`, `changed_since`, `limit`, `cursor` |
| `get_inconsistency` | read one finding with evidence and history. Parameters: `inconsistency_id` |
| `get_element` | read one element of the trace view. Parameters: `project_id`, `element_id` |
| `get_ingestion_impact` | read the impact of one ingestion. Parameters: `project_id`, `ingestion_id`, `depth`, `limit` |
| `list_workflows` | list the workflows of a project. Parameters: `project_id`. Filters: `status`, `limit`, `cursor` |
| `get_workflow` | read the state of one workflow. Parameters: `workflow_id` |
| `search_code` | find current code elements by part of a name. Parameters: `project_id`, `query`, `kind`, `limit` |
| `get_code_element` | read one code element by `key`. Parameters: `project_id`, `key`, `limit` |
| `code_overview` | count the code elements per artifact and kind, and the elements without a trace link. Parameters: `project_id` |

`ask` and `run_cypher` work in one project. Pass `project_id` every time. See [querying.md](querying.md) for strategies, `asOf` and the Cypher scope rule.

## Code tools

The code tools need no Cypher. They send fixed queries to `POST /v1/query/cypher` and read current elements only.

1. Call `search_code` with a part of a name. Set `kind` to `file`, `package`, `type` or `method` to narrow the result.
2. Copy the `key` of a result.
3. Call `get_code_element` with the key.

`get_code_element` returns the summary, the text, the parent, the children and the dependencies of the element. The text has at most 2000 characters. `linksAsSource` and `linksAsTarget` list the active trace links with the linked element, approach, confidence and status.

`code_overview` returns one row per code artifact. Each row has `path`, `format`, `elements`, `untraced` and the counts per `kind`.

`limit` is 1 to 200 and defaults to 50. No result contains embeddings.

## Install the skill

The skill `sandman` in `skills/sandman/` teaches an agent how to use SANDMAN. It prefers the MCP tools. It uses `curl` with the REST API if no MCP tools exist. It asks you before it changes state.

Copy the folder for your user:

```sh
mkdir -p ~/.claude/skills
cp -R /path/to/sandman/skills/sandman ~/.claude/skills/sandman
```

Link the folder if you want updates from the checkout:

```sh
ln -s /path/to/sandman/skills/sandman ~/.claude/skills/sandman
```

Use `.claude/skills/sandman` in a project instead of `~/.claude/skills/sandman` to install the skill for that project only.

The skill reads `SANDMAN_URL` and `SANDMAN_TOKEN` from the environment. It never prints the token. Export both variables before you start the agent.

## Limits

- No tool changes state. Ingestions, workflow triggers, link reviews, transitions and administration are not available.
- A text result has at most 20 000 characters. A longer result ends with a `truncated` note. Use `limit` or a narrower filter.
- A failed request returns the HTTP status and the `detail` of the problem document. The result never contains the token.
- The token role limits the data. A `403` means the token has no access to the project.
