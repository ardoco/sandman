# REST API

Use the REST API if no MCP tools exist, or if the user wants a change of state. The API has 35 operations. Each section names the `operationId`.

## Rules

- Set `SANDMAN_URL` (default `http://127.0.0.1:8080`) and `SANDMAN_TOKEN` in the environment. Never write the literal token in a command.
- Authenticate with `Authorization: Bearer $SANDMAN_TOKEN`. This is the only way for agents.
- Warning: The cookie login (`login`, `logout`) is for the console. Do not call it. Do not call `loginToken`, because it needs a password.
- Each operation has a mark. **READ** operations run without asking. **CHANGE** operations change state. Ask the user and wait for a clear "yes" first.
- A project id matches `^[a-z0-9][a-z0-9-]{1,62}$`.
- The minimum role is `viewer`, `triager`, `maintainer` or `admin`. A role that is too low gives `403`.
- Add `-sS` to `curl` and `--fail-with-body` to see error documents. Never add `-v`, because it prints the token.

## Account

### me (READ, any role)

```sh
curl -sS -H "Authorization: Bearer $SANDMAN_TOKEN" "$SANDMAN_URL/v1/auth/me"
```

### listTokens (READ, any role)

```sh
curl -sS -H "Authorization: Bearer $SANDMAN_TOKEN" "$SANDMAN_URL/v1/auth/tokens"
```

### createToken (CHANGE, any role)

Body: `name` (required), `projectId`, `maxRole` (`viewer`, `triager`, `maintainer`), `expiresAt`. The response shows the new token once. Do not print it. Tell the user to read it from the console.

```sh
curl -sS -X POST -H "Authorization: Bearer $SANDMAN_TOKEN" -H 'Content-Type: application/json' \
  -d '{"name":"ci-readonly","projectId":"demo","maxRole":"viewer"}' "$SANDMAN_URL/v1/auth/tokens"
```

### revokeToken (CHANGE, any role)

```sh
curl -sS -X DELETE -H "Authorization: Bearer $SANDMAN_TOKEN" "$SANDMAN_URL/v1/auth/tokens/$TOKEN_ID"
```

### login and loginToken and logout (not for agents)

`login` and `logout` use the console cookie. `loginToken` exchanges a password for a token. Do not use them. Ask the user to create a token in the console. The example below shows the call shape only.

```sh
# Do not run. Cookie login for the console.
curl -sS -X POST -H 'Content-Type: application/json' -d '{"username":"USER","password":"PASSWORD"}' "$SANDMAN_URL/v1/auth/login"
# Do not run. Password exchange.
curl -sS -X POST -H 'Content-Type: application/json' -d '{"username":"USER","password":"PASSWORD","name":"agent"}' "$SANDMAN_URL/v1/auth/login-token"
# Do not run. Ends the console session.
curl -sS -X POST -H "Authorization: Bearer $SANDMAN_TOKEN" "$SANDMAN_URL/v1/auth/logout"
```

## Administration (role admin)

All operations in this section are CHANGE operations, except `listUsers`.

### listUsers (READ, admin)

```sh
curl -sS -H "Authorization: Bearer $SANDMAN_TOKEN" "$SANDMAN_URL/v1/admin/users"
```

### createUser (CHANGE, admin)

Body: `username`, `password` (12 characters or more), `globalRoles` (`["admin"]`, `["projectCreator"]`).

```sh
curl -sS -X POST -H "Authorization: Bearer $SANDMAN_TOKEN" -H 'Content-Type: application/json' \
  -d '{"username":"alice","password":"CHOOSE-A-LONG-PASSWORD"}' "$SANDMAN_URL/v1/admin/users"
```

### updateUser (CHANGE, admin)

Body: `disabled`, `password`, `globalRoles`.

```sh
curl -sS -X PATCH -H "Authorization: Bearer $SANDMAN_TOKEN" -H 'Content-Type: application/json' \
  -d '{"disabled":true}' "$SANDMAN_URL/v1/admin/users/alice"
```

### putProject (CHANGE, admin)

Body: `name` and `llmPolicy` (`cloud-allowed` or `local-only`), both required.

```sh
curl -sS -X PUT -H "Authorization: Bearer $SANDMAN_TOKEN" -H 'Content-Type: application/json' \
  -d '{"name":"Demo","llmPolicy":"local-only"}' "$SANDMAN_URL/v1/admin/projects/demo"
```

### putMember (CHANGE, admin)

Body: `role` (`viewer`, `triager`, `maintainer`).

```sh
curl -sS -X PUT -H "Authorization: Bearer $SANDMAN_TOKEN" -H 'Content-Type: application/json' \
  -d '{"role":"viewer"}' "$SANDMAN_URL/v1/admin/projects/demo/members/alice"
```

### deleteMember (CHANGE, admin)

```sh
curl -sS -X DELETE -H "Authorization: Bearer $SANDMAN_TOKEN" "$SANDMAN_URL/v1/admin/projects/demo/members/alice"
```

## Projects and queries

### listProjects (READ, any role)

```sh
curl -sS -H "Authorization: Bearer $SANDMAN_TOKEN" "$SANDMAN_URL/v1/projects"
```

### getSchema (READ, viewer)

```sh
curl -sS -H "Authorization: Bearer $SANDMAN_TOKEN" "$SANDMAN_URL/v1/schema"
```

### queryNl (READ, viewer)

Body: `projectId` and `question` (required), `strategy` (`auto`, `cypher`, `graphrag`, `explore`), `mode` (`answer`, `cypher-only`), `execute`, and one of `asOf` or `asOfRevision`.

```sh
curl -sS -X POST -H "Authorization: Bearer $SANDMAN_TOKEN" -H 'Content-Type: application/json' \
  -d '{"projectId":"demo","question":"untraced requirements","strategy":"auto"}' "$SANDMAN_URL/v1/query/nl"
```

### queryCypher (READ, viewer)

Body: `cypher` (required), `projectId`, `params`, `limit` (1 to 1000), `timeoutMs` (100 to 30 000). The call only reads. See `graph-model.md`.

```sh
curl -sS -X POST -H "Authorization: Bearer $SANDMAN_TOKEN" -H 'Content-Type: application/json' \
  -d '{"projectId":"demo","cypher":"MATCH (r:Requirement {projectId: $projectId}) RETURN r.key AS key LIMIT 10"}' \
  "$SANDMAN_URL/v1/query/cypher"
```

## Ingestions (role maintainer)

### checkIngestion (READ, maintainer)

This call changes nothing. Body: a manifest with `mode` (`full` or `partial`) and `files` (required), and optional `sourceRevision`, `classifierVersion`, `kindRules`. The answer lists the hashes that the server does not know.

```sh
curl -sS -X POST -H "Authorization: Bearer $SANDMAN_TOKEN" -H 'Content-Type: application/json' \
  -d @manifest.json "$SANDMAN_URL/v1/projects/demo/ingestions/check"
```

### createIngestion (CHANGE, maintainer)

Send a multipart form. The part `manifest` has the type `application/json`. The part `archive` holds the files that the check reported as missing. Prefer the `sandman ingest` command, which builds both parts.

```sh
curl -sS -X POST -H "Authorization: Bearer $SANDMAN_TOKEN" \
  -F 'manifest=@manifest.json;type=application/json' -F 'archive=@missing.tar;type=application/octet-stream' \
  "$SANDMAN_URL/v1/projects/demo/ingestions"
```

### getIngestionImpact (READ, viewer)

Query: `depth` (1 to 4, default 2), `limit` (1000 at most).

```sh
curl -sS -H "Authorization: Bearer $SANDMAN_TOKEN" "$SANDMAN_URL/v1/projects/demo/ingestions/$INGESTION_ID/impact?depth=2&limit=100"
```

## Findings

### listInconsistencies (READ, viewer)

Query: `status` (comma separated), `type`, `severity`, `artifactId`, `changedSince`, `limit`, `cursor`.

```sh
curl -sS -H "Authorization: Bearer $SANDMAN_TOKEN" "$SANDMAN_URL/v1/projects/demo/inconsistencies?status=OPEN,REOPENED&limit=50"
```

### getInconsistency (READ, viewer)

```sh
curl -sS -H "Authorization: Bearer $SANDMAN_TOKEN" "$SANDMAN_URL/v1/inconsistencies/$INCONSISTENCY_ID"
```

### transitionInconsistency (CHANGE, triager)

Body: `to` and `expectedStatus` (required), `reason`, `cause`. Status values: `OPEN`, `DEFERRED`, `ACCEPTED`, `REJECTED`, `RESOLVED`, `REOPENED`. Causes: `extraction-error`, `link-error`, `detector-error`, `artifact-inconsistency`, `planned-change`, `intentional`. If the status differs from `expectedStatus`, the call answers `409`.

```sh
curl -sS -X POST -H "Authorization: Bearer $SANDMAN_TOKEN" -H 'Content-Type: application/json' \
  -d '{"to":"ACCEPTED","expectedStatus":"OPEN","cause":"intentional","reason":"Planned change"}' \
  "$SANDMAN_URL/v1/inconsistencies/$INCONSISTENCY_ID/transitions"
```

### listSuggestions (READ, viewer)

```sh
curl -sS -H "Authorization: Bearer $SANDMAN_TOKEN" "$SANDMAN_URL/v1/inconsistencies/$INCONSISTENCY_ID/suggestions"
```

### createSuggestion (CHANGE, triager)

The call has no body. It runs a model, records the result and can answer `501` if the feature is off. It needs severity `warning` or `error` and status `OPEN` or `REOPENED`.

```sh
curl -sS -X POST -H "Authorization: Bearer $SANDMAN_TOKEN" "$SANDMAN_URL/v1/inconsistencies/$INCONSISTENCY_ID/suggestions"
```

## Trace links

### reviewTraceLink (CHANGE, triager)

Body: `status` (`confirmed`, `rejected`, `candidate`) and optional `reason`.

```sh
curl -sS -X POST -H "Authorization: Bearer $SANDMAN_TOKEN" -H 'Content-Type: application/json' \
  -d '{"status":"confirmed","reason":"Checked in the code"}' "$SANDMAN_URL/v1/projects/demo/links/$LINK_ID/review"
```

### getTraceView (READ, viewer)

```sh
curl -sS -H "Authorization: Bearer $SANDMAN_TOKEN" "$SANDMAN_URL/v1/projects/demo/trace-view"
```

### getTraceViewElement (READ, viewer)

```sh
curl -sS -H "Authorization: Bearer $SANDMAN_TOKEN" "$SANDMAN_URL/v1/projects/demo/trace-view/elements/$ELEMENT_ID"
```

### exportTraceLinks (READ, viewer)

Query: `format` (`csv` default, or `json`), `approach`, `minConfidence` (0 to 1), `includeRejected`.

```sh
curl -sS -H "Authorization: Bearer $SANDMAN_TOKEN" "$SANDMAN_URL/v1/projects/demo/export/tracelinks?format=json&minConfidence=0.5"
```

### exportInconsistencies (READ, viewer)

Query: `format` (`json` default, or `csv`).

```sh
curl -sS -H "Authorization: Bearer $SANDMAN_TOKEN" "$SANDMAN_URL/v1/projects/demo/export/inconsistencies?format=csv"
```

## Workflows and requests

### listWorkflows (READ, viewer)

Query: `status`, `limit`, `cursor`.

```sh
curl -sS -H "Authorization: Bearer $SANDMAN_TOKEN" "$SANDMAN_URL/v1/projects/demo/workflows?limit=20"
```

### getWorkflow (READ, viewer)

```sh
curl -sS -H "Authorization: Bearer $SANDMAN_TOKEN" "$SANDMAN_URL/v1/workflows/$WORKFLOW_ID"
```

### createWorkflow (CHANGE, maintainer)

Body: `type` (`full`, `extract`, `tlr`, `detect`; required), `params`, `force`. A workflow can call a language model and cost money.

```sh
curl -sS -X POST -H "Authorization: Bearer $SANDMAN_TOKEN" -H 'Content-Type: application/json' \
  -d '{"type":"detect"}' "$SANDMAN_URL/v1/projects/demo/workflows"
```

### createRequest (CHANGE, maintainer)

Body: `text` (required). The request starts agent work in natural language.

```sh
curl -sS -X POST -H "Authorization: Bearer $SANDMAN_TOKEN" -H 'Content-Type: application/json' \
  -d '{"text":"Check the trace links of the cache"}' "$SANDMAN_URL/v1/projects/demo/requests"
```

### decideWorkflowApproval (CHANGE, maintainer)

Body: `decision` (`approve` or `reject`; required) and optional `reason`. Show the user what the workflow plans before you ask.

```sh
curl -sS -X POST -H "Authorization: Bearer $SANDMAN_TOKEN" -H 'Content-Type: application/json' \
  -d '{"decision":"approve","reason":"User approved"}' "$SANDMAN_URL/v1/workflows/$WORKFLOW_ID/approval"
```
