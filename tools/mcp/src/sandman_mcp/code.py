CURRENT = (
    "(:Artifact {projectId: $projectId})-[:CURRENT_VERSION]->"
    "(:ArtifactVersion {projectId: $projectId})-[:HAS_ELEMENT]->"
)
TEXT_CHARS = 2000
MAX_LIMIT = 200

SEARCH = """
MATCH (a:Artifact {projectId: $projectId})-[:CURRENT_VERSION]->(:ArtifactVersion {projectId: $projectId})
      -[:HAS_ELEMENT]->(e:CodeUnit {projectId: $projectId})
WHERE ($kind IS NULL OR e.kind = $kind)
  AND (toLower(e.name) CONTAINS $query OR toLower(e.qualifiedName) CONTAINS $query)
RETURN e.key AS key, e.kind AS kind, e.name AS name, e.qualifiedName AS qualifiedName, a.path AS path,
       e.startLine AS startLine, e.endLine AS endLine
ORDER BY e.qualifiedName, e.key
"""

GET = f"""
MATCH (a:Artifact {{projectId: $projectId}})-[:CURRENT_VERSION]->(:ArtifactVersion {{projectId: $projectId}})
      -[:HAS_ELEMENT]->(e:CodeUnit {{projectId: $projectId, key: $key}})
OPTIONAL MATCH (p:Element {{projectId: $projectId}})-[:CONTAINS]->(e)
WITH a, e, head(collect(p.key)) AS parentKey, head(collect(p.name)) AS parentName
OPTIONAL MATCH (e)-[:CONTAINS]->(c:Element {{projectId: $projectId}})
WITH a, e, parentKey, parentName, c ORDER BY c.key LIMIT $limit
WITH a, e, parentKey, parentName,
     collect(CASE WHEN c IS NULL THEN null ELSE {{key: c.key, kind: c.kind, name: c.name}} END) AS children
OPTIONAL MATCH (e)-[:DEPENDS_ON]->(d:Element {{projectId: $projectId}})
WITH a, e, parentKey, parentName, children, d ORDER BY d.key LIMIT $limit
WITH a, e, parentKey, parentName, children,
     collect(CASE WHEN d IS NULL THEN null ELSE {{key: d.key, kind: d.kind, name: d.name}} END) AS dependsOn
OPTIONAL MATCH (s:Element {{projectId: $projectId}})-[:DEPENDS_ON]->(e)
WITH a, e, parentKey, parentName, children, dependsOn, s ORDER BY s.key LIMIT $limit
WITH a, e, parentKey, parentName, children, dependsOn,
     collect(CASE WHEN s IS NULL THEN null ELSE {{key: s.key, kind: s.kind, name: s.name}} END) AS dependedOnBy
OPTIONAL MATCH (t:TraceLink {{projectId: $projectId, active: true}})-[:SOURCE]->(e),
               (t)-[:TARGET]->(o:Element {{projectId: $projectId}}),
               {CURRENT}(o)
WITH a, e, parentKey, parentName, children, dependsOn, dependedOnBy, t, o ORDER BY t.confidence DESC, o.key LIMIT $limit
WITH a, e, parentKey, parentName, children, dependsOn, dependedOnBy,
     collect(CASE WHEN t IS NULL THEN null ELSE {{key: o.key, kind: o.kind, name: o.name, approach: t.approach,
             confidence: t.confidence, status: t.status}} END) AS linksAsSource
OPTIONAL MATCH (u:TraceLink {{projectId: $projectId, active: true}})-[:TARGET]->(e),
               (u)-[:SOURCE]->(q:Element {{projectId: $projectId}}),
               {CURRENT}(q)
WITH a, e, parentKey, parentName, children, dependsOn, dependedOnBy, linksAsSource, u, q
     ORDER BY u.confidence DESC, q.key LIMIT $limit
RETURN e.key AS key, e.kind AS kind, e.name AS name, e.qualifiedName AS qualifiedName, a.path AS path,
       e.startLine AS startLine, e.endLine AS endLine, e.summary AS summary,
       CASE WHEN e.text IS NULL THEN null ELSE substring(e.text, 0, {TEXT_CHARS}) END AS text,
       parentKey, parentName, children, dependsOn, dependedOnBy, linksAsSource,
       collect(CASE WHEN u IS NULL THEN null ELSE {{key: q.key, kind: q.kind, name: q.name, approach: u.approach,
               confidence: u.confidence, status: u.status}} END) AS linksAsTarget
"""

OVERVIEW = f"""
MATCH (a:Artifact {{projectId: $projectId, kind: 'code'}})-[:CURRENT_VERSION]->
      (v:ArtifactVersion {{projectId: $projectId}})
OPTIONAL MATCH (v)-[:HAS_ELEMENT]->(e:CodeUnit {{projectId: $projectId}})
OPTIONAL MATCH (t:TraceLink {{projectId: $projectId, active: true}})-[:SOURCE]->(e),
               (t)-[:TARGET]->(o:Element {{projectId: $projectId}}),
               {CURRENT}(o)
OPTIONAL MATCH (u:TraceLink {{projectId: $projectId, active: true}})-[:TARGET]->(e),
               (u)-[:SOURCE]->(q:Element {{projectId: $projectId}}),
               {CURRENT}(q)
WITH a, e, count(DISTINCT t) + count(DISTINCT u) AS links
WITH a, e.kind AS kind, count(e) AS n, sum(CASE WHEN e IS NOT NULL AND links = 0 THEN 1 ELSE 0 END) AS untraced
WITH a, sum(n) AS elements, sum(untraced) AS untraced,
     collect(CASE WHEN kind IS NULL THEN null ELSE {{kind: kind, count: n}} END) AS kinds
RETURN a.path AS path, a.format AS format, elements, untraced, kinds
ORDER BY path
"""
