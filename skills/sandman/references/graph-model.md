# Graph model and Cypher

Call `get_schema` (or `GET /v1/schema`) for the full schema. This file shows the parts you need most.

## Nodes

| Label | Important properties |
|---|---|
| `Project` | `id` |
| `Ingestion` | one upload of artifacts |
| `Artifact` | `path`, `kind`, `format`, `deletedAt` |
| `ArtifactVersion` | `contentHash`, `sourceRevision`, `ingestedAt` |
| `Element` | `key`, `kind`, `name`, `text`, `startLine`, `endLine` |
| `TraceLink` | `active`, `approach`, `confidence`, `status` |
| `Inconsistency` | the finding, with `INVOLVES` relationships |
| `StatusChange` | one triage step of a finding |

An `Element` has one more label: `Requirement`, `TextUnit`, `ModelElement`, `CodeUnit`, `TestCase` or `Decision`.

## Rules

- An element is current if `(:Artifact)-[:CURRENT_VERSION]->(:ArtifactVersion)-[:HAS_ELEMENT]->(element)` matches.
- A trace link is current if `active = true` and both ends are current elements.
- Links use `(link)-[:SOURCE]->(element)` and `(link)-[:TARGET]->(element)`.
- Findings use `(:Inconsistency)-[:INVOLVES]->(element or link)` and `-[:HAS_STATUS_CHANGE]->(:StatusChange)`.
- Element keys have the form `art_<artifact id>#<local key>`.
- Anchor every `MATCH` with `{projectId: $projectId}`. The service sets `$projectId`.
- Queries over all versions also return old and deleted data. Avoid them unless the user asks for history.

## Code elements

Find code elements by part of a name.

```cypher
MATCH (a:Artifact {projectId: $projectId})-[:CURRENT_VERSION]->(:ArtifactVersion {projectId: $projectId})-[:HAS_ELEMENT]->(e:CodeUnit {projectId: $projectId})
WHERE toLower(e.name) CONTAINS $query
RETURN e.key AS key, e.kind AS kind, e.name AS name, a.path AS path
ORDER BY key
```

Set `"params": {"query": "cache"}`. Prefer the tool `search_code`.

Find code elements without a trace link.

```cypher
MATCH (a:Artifact {projectId: $projectId, kind: 'code'})-[:CURRENT_VERSION]->(:ArtifactVersion {projectId: $projectId})-[:HAS_ELEMENT]->(e:CodeUnit {projectId: $projectId})
WHERE NOT EXISTS { MATCH (l:TraceLink {projectId: $projectId, active: true})-[:SOURCE|TARGET]->(e) }
RETURN a.path AS path, e.key AS key, e.name AS name
ORDER BY path, key
```

## Trace links

List current trace links with the files that they connect.

```cypher
MATCH (l:TraceLink {projectId: $projectId, active: true})-[:SOURCE]->(s:Element), (l)-[:TARGET]->(t:Element)
MATCH (sa:Artifact {projectId: $projectId})-[:CURRENT_VERSION]->(:ArtifactVersion)-[:HAS_ELEMENT]->(s)
MATCH (ta:Artifact {projectId: $projectId})-[:CURRENT_VERSION]->(:ArtifactVersion)-[:HAS_ELEMENT]->(t)
RETURN sa.path AS source, s.name AS sourceName, ta.path AS target, t.name AS targetName,
       l.approach AS approach, l.confidence AS confidence, l.status AS status
ORDER BY source, target
```

List requirements without an active trace link.

```cypher
MATCH (:Artifact {projectId: $projectId})-[:CURRENT_VERSION]->(:ArtifactVersion {projectId: $projectId})-[:HAS_ELEMENT]->(r:Requirement {projectId: $projectId})
WHERE NOT EXISTS { MATCH (l:TraceLink {projectId: $projectId, active: true})-[:SOURCE|TARGET]->(r) }
RETURN r.key AS key, r.name AS name
ORDER BY key
```

## Findings

List the open findings and the elements that they involve.

```cypher
MATCH (i:Inconsistency {projectId: $projectId})
WHERE i.status IN ['OPEN', 'REOPENED']
OPTIONAL MATCH (i)-[:INVOLVES]->(x)
RETURN i.id AS id, i.type AS type, i.severity AS severity, i.status AS status, collect(x.key) AS involves
ORDER BY severity, id
```

Prefer the tools `list_inconsistencies` and `get_inconsistency`. They return evidence and history.

## Versions of one file

```cypher
MATCH (a:Artifact {projectId: $projectId, path: $path})-[:HAS_VERSION]->(v:ArtifactVersion)
RETURN v.id AS version, v.ingestedAt AS at, v.sourceRevision AS revision
ORDER BY at
```

Set `"params": {"path": "requirements/requirements.md"}`.

## Guard messages

| Message | Action |
|---|---|
| `pattern is not anchored to the project` | Add `{projectId: $projectId}` to the node pattern. |
| Clause not allowed | Remove `CALL`, `CREATE`, `MERGE`, `SET`, `DELETE`, `REMOVE`, `LOAD`, `SHOW`, `EXPLAIN`, `PROFILE`. |
| Syntax outside the supported subset | Rewrite the query in a plain form. |
| `truncated: true` | Add a filter or a smaller `LIMIT`. |
