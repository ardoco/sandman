# Files

- [SANDMAN CLI](cli.md) - The sandman CLI (tools/cli) classifies and ingests project snapshots, lists and waits for workflows, exports trace links or inconsistencies, reports change impact, and runs the offline evaluation harness; online commands use the query-service API behind the edge proxy.
- [Desktop app](desktop-app.md) - The Tauri 2 desktop app in apps/desktop. It works on one SANDMAN project at a time, controls the local Docker Compose stack, ingests through the sandman CLI, and calls the REST API from the Rust side with a keychain token.
- [LLM Gateway (Bifrost)](llm-gateway.md) - The Bifrost llm-gateway as the only egress path for LLM calls — provider and per-component virtual-key configuration in deploy/gateway/config.json, cloud and Ollama-only keys, budgets and rate limits, the local Ollama profile, and how a project's llmPolicy selects keys and routes.
- [MCP server and agent skill](mcp-server-and-skill.md) - The read-only sandman-mcp server (14 tools, stdio or local streamable-http) that wraps the query-service REST API, how it authenticates and bounds results, the fixed code-query tools, and the skills/sandman agent skill.
