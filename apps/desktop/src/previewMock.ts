import type { AppSettings, KeyInfo, Project, SettingsView, StackState } from "./api";

export function isPreviewMode(): boolean {
  if (typeof window === "undefined") return false;
  if ("__TAURI_INTERNALS__" in window) return false;
  return new URLSearchParams(window.location.search).has("preview");
}

const listeners = new Map<string, Set<(payload: any) => void>>();

export function previewListen<T>(event: string, cb: (payload: T) => void): () => void {
  let set = listeners.get(event);
  if (!set) { set = new Set(); listeners.set(event, set); }
  set.add(cb);
  return () => { set?.delete(cb); };
}

function emit(event: string, payload: unknown): void {
  listeners.get(event)?.forEach((cb) => cb(payload));
}

let mockSettings: AppSettings = {
  language: "en",
  theme: "system",
  fontSize: "normal",
  defaultCheckout: "/Users/dev/sandman",
};

let mockProjects: Project[] = [
  {
    id: "mediastore",
    name: "MediaStore",
    mode: "local",
    url: "http://127.0.0.1:8080",
    checkout: "/Users/dev/sandman",
    lastUsed: Date.now() - 120_000,
  },
  {
    id: "teastore",
    name: "TeaStore",
    mode: "remote",
    url: "https://sandman.se.kit.edu",
    lastUsed: Date.now() - 3_600_000,
  },
];

const mockTokens = new Set<string>(["mediastore", "teastore"]);
let mockStack: StackState = { state: "running", ready: true };
let mockSecretsPresent = true;

let mockKeys: KeyInfo[] = [
  {
    id: "key-1",
    label: "MediaStore OpenAI key",
    kind: "OPENAI_API_KEY",
    createdAt: Math.floor(Date.now() / 1000) - 86400 * 12,
    lastUsed: Math.floor(Date.now() / 1000) - 1800,
    hint: "9f2a",
  },
  {
    id: "key-2",
    label: "Lab OpenRouter key",
    kind: "OPENROUTER_API_KEY",
    createdAt: Math.floor(Date.now() / 1000) - 86400 * 30,
    lastUsed: Math.floor(Date.now() / 1000) - 7200,
    hint: "c41e",
  },
  {
    id: "key-3",
    label: "Local Ollama",
    kind: "SELFHOSTED_LLM_URL",
    createdAt: Math.floor(Date.now() / 1000) - 86400 * 5,
    lastUsed: 0,
    hint: "http://ollama:11434",
  },
];

interface MockHistoryEntry {
  at: string;
  actor: string;
  from: string | null;
  to: string;
  cause: string | null;
  reason: string | null;
}

interface MockInconsistency {
  id: string;
  title: string;
  severity: string;
  status: string;
  type: string;
  detector: string;
  description: string;
  involved: { role: string; element: { id: string; name: string; artifactPath: string; startLine: number; excerpt: string } }[];
  evidence: Record<string, unknown>;
  history: MockHistoryEntry[];
  allowedTransitions: string[];
}

let mockInconsistencies: MockInconsistency[] = [
  {
    id: "inc-01",
    title: "AudioWatermarking component missing from deployment architecture",
    severity: "error",
    status: "OPEN",
    type: "missing-model-element",
    detector: "ardoco-inconsistency",
    description: "The architecture documentation specifies an AudioWatermarking filter in the download pipeline, but no corresponding PCM component exists in the architecture model.",
    involved: [
      {
        role: "documented-entity",
        element: {
          id: "doc-watermark",
          name: "AudioWatermarking description",
          artifactPath: "docs/mediastore-sad.md",
          startLine: 42,
          excerpt: "Every downloaded audio track passes through the AudioWatermarking filter to embed user provenance tags.",
        },
      },
      {
        role: "code-implementation",
        element: {
          id: "code-watermark",
          name: "WatermarkingService.java",
          artifactPath: "src/main/java/org/mediastore/WatermarkingService.java",
          startLine: 18,
          excerpt: "public class WatermarkingService implements DownloadFilter { ... }",
        },
      },
    ],
    evidence: {
      similarity: 0.91,
      modelSearch: "0 matching components in mediastore.repository",
      sentenceIndex: 14,
    },
    history: [
      { at: "2026-12-27T18:10:00Z", actor: "system", from: null, to: "OPEN", cause: null, reason: "Detected during workflow wf-20261227-02" },
    ],
    allowedTransitions: ["ACCEPTED", "REJECTED", "DEFERRED", "RESOLVED"],
  },
  {
    id: "inc-02",
    title: "Requirement REQ-04 (Streaming Playback) has no linked test case",
    severity: "warning",
    status: "OPEN",
    type: "untested-requirement",
    detector: "coverage-rules",
    description: "Requirement REQ-04 is implemented by MediaAccessController and documented in the SAD, but no TestCase element traces back to it.",
    involved: [
      {
        role: "requirement",
        element: {
          id: "req-04",
          name: "REQ-04: Adaptive Streaming Playback",
          artifactPath: "requirements/functional.md",
          startLine: 28,
          excerpt: "The platform shall support chunked HTTP range streaming for audio files larger than 10 MB.",
        },
      },
    ],
    evidence: { outgoingTestLinks: 0, linkedCodeUnits: 2 },
    history: [
      { at: "2026-12-27T18:10:02Z", actor: "system", from: null, to: "OPEN", cause: null, reason: "Detected during workflow wf-20261227-02" },
    ],
    allowedTransitions: ["ACCEPTED", "REJECTED", "DEFERRED", "RESOLVED"],
  },
  {
    id: "inc-03",
    title: "Facade directly invokes FileStorage bypassing MediaManagement",
    severity: "error",
    status: "REOPENED",
    type: "architecture-violation",
    detector: "layer-conformance",
    description: "MediaFacade.java imports and invokes FileStorageBean directly, violating the architecture model boundary defined in MediaStore.repository.",
    involved: [
      {
        role: "source-code",
        element: {
          id: "code-facade",
          name: "MediaFacade.java",
          artifactPath: "src/main/java/org/mediastore/facade/MediaFacade.java",
          startLine: 89,
          excerpt: "byte[] data = fileStorage.readRawChunk(trackId);",
        },
      },
      {
        role: "architecture-component",
        element: {
          id: "arch-facade",
          name: "Facade",
          artifactPath: "model/mediastore.repository",
          startLine: 112,
          excerpt: "BasicComponent Facade requires MediaManagementInterface",
        },
      },
    ],
    evidence: { allowedTargets: ["MediaManagement", "UserManagement"], observedTarget: "FileStorage" },
    history: [
      { at: "2026-12-26T14:00:00Z", actor: "system", from: null, to: "OPEN", cause: null, reason: "Initial detection" },
      { at: "2026-12-26T16:30:00Z", actor: "alice", from: "OPEN", to: "DEFERRED", cause: "planned-change", reason: "Scheduled for Q1 refactor" },
      { at: "2026-12-27T18:10:03Z", actor: "system", from: "DEFERRED", to: "REOPENED", cause: null, reason: "Modified lines in MediaFacade.java" },
    ],
    allowedTransitions: ["ACCEPTED", "REJECTED", "DEFERRED", "RESOLVED"],
  },
  {
    id: "inc-04",
    title: "Cache eviction policy differs between SAD and TagWatermarking config",
    severity: "info",
    status: "ACCEPTED",
    type: "documentation-drift",
    detector: "llm-semantic-check",
    description: "Architecture docs state a 15-minute LRU cache TTL while CacheConfig.java configures a 30-minute window.",
    involved: [
      {
        role: "documentation",
        element: {
          id: "doc-cache",
          name: "Caching Section 3.2",
          artifactPath: "docs/mediastore-sad.md",
          startLine: 74,
          excerpt: "Rendered thumbnails and track metadata expire after 15 minutes.",
        },
      },
    ],
    evidence: { docTtlMinutes: 15, codeTtlMinutes: 30 },
    history: [
      { at: "2026-12-25T11:20:00Z", actor: "bob", from: "OPEN", to: "ACCEPTED", cause: "artifact-inconsistency", reason: "Will update SAD in next docs PR" },
    ],
    allowedTransitions: ["REOPENED", "RESOLVED"],
  },
];

const mockElements = [
  { id: "req-01", label: "Requirement", name: "REQ-01: User Authentication", artifactId: "a-req", artifactPath: "requirements/functional.md", excerpt: "Users authenticate via credentials or OAuth tokens." },
  { id: "req-02", label: "Requirement", name: "REQ-02: Audio Upload & Tagging", artifactId: "a-req", artifactPath: "requirements/functional.md", excerpt: "Authenticated users upload MP3/FLAC tracks with metadata." },
  { id: "req-04", label: "Requirement", name: "REQ-04: Adaptive Streaming", artifactId: "a-req", artifactPath: "requirements/functional.md", excerpt: "Chunked range streaming for files larger than 10 MB." },
  { id: "doc-auth", label: "TextUnit", name: "SAD §2.1 UserManagement", artifactId: "a-sad", artifactPath: "docs/mediastore-sad.md", excerpt: "UserManagement handles login, sessions, and RBAC." },
  { id: "doc-watermark", label: "TextUnit", name: "SAD §3.1 AudioWatermarking", artifactId: "a-sad", artifactPath: "docs/mediastore-sad.md", excerpt: "AudioWatermarking embeds provenance markers on download." },
  { id: "doc-cache", label: "Decision", name: "ADR-04: Metadata Caching", artifactId: "a-sad", artifactPath: "docs/mediastore-sad.md", excerpt: "Metadata cached in Redis with 15-minute TTL." },
  { id: "arch-facade", label: "ModelElement", name: "Facade", artifactId: "a-pcm", artifactPath: "model/mediastore.repository" },
  { id: "arch-user", label: "ModelElement", name: "UserManagement", artifactId: "a-pcm", artifactPath: "model/mediastore.repository" },
  { id: "arch-media", label: "ModelElement", name: "MediaManagement", artifactId: "a-pcm", artifactPath: "model/mediastore.repository" },
  { id: "arch-storage", label: "ModelElement", name: "FileStorage", artifactId: "a-pcm", artifactPath: "model/mediastore.repository", parentId: "arch-media" },
  { id: "code-facade", label: "CodeUnit", name: "MediaFacade.java", artifactId: "a-code", artifactPath: "src/main/java/org/mediastore/facade/MediaFacade.java" },
  { id: "code-auth", label: "CodeUnit", name: "UserServiceBean.java", artifactId: "a-code", artifactPath: "src/main/java/org/mediastore/user/UserServiceBean.java" },
  { id: "code-watermark", label: "CodeUnit", name: "WatermarkingService.java", artifactId: "a-code", artifactPath: "src/main/java/org/mediastore/WatermarkingService.java" },
  { id: "test-auth", label: "TestCase", name: "UserServiceBeanTest", artifactId: "a-test", artifactPath: "src/test/java/org/mediastore/UserServiceBeanTest.java" },
  { id: "test-upload", label: "TestCase", name: "MediaUploadIntegrationTest", artifactId: "a-test", artifactPath: "src/test/java/org/mediastore/MediaUploadIntegrationTest.java" },
];

let mockLinks = [
  { id: "lnk-01", sourceId: "req-01", targetId: "doc-auth", linkType: "TRACES_TO", approach: "lissa", confidence: 0.94, status: "confirmed", reviewedBy: "alice", rationale: "Both describe user login and token issuance." },
  { id: "lnk-02", sourceId: "doc-auth", targetId: "arch-user", linkType: "TRACES_TO", approach: "ardoco-sad-sam", confidence: 0.96, status: "confirmed", rationale: "Exact component name match in SAD section 2.1." },
  { id: "lnk-03", sourceId: "arch-user", targetId: "code-auth", linkType: "IMPLEMENTS", approach: "ardoco-sam-code", confidence: 0.91, status: "confirmed", rationale: "UserServiceBean implements IUserManagement." },
  { id: "lnk-04", sourceId: "code-auth", targetId: "test-auth", linkType: "VERIFIES", approach: "explicit-reference", confidence: 1.0, status: "confirmed", rationale: "Direct JUnit import and invocation." },
  { id: "lnk-05", sourceId: "req-02", targetId: "arch-media", linkType: "TRACES_TO", approach: "lissa", confidence: 0.82, status: "candidate", rationale: "Upload and tagging responsibilities align with MediaManagement." },
  { id: "lnk-06", sourceId: "doc-watermark", targetId: "code-watermark", linkType: "TRACES_TO", approach: "ardoco-sad-code", confidence: 0.89, status: "candidate", rationale: "AudioWatermarking filter maps to WatermarkingService." },
  { id: "lnk-07", sourceId: "arch-facade", targetId: "code-facade", linkType: "IMPLEMENTS", approach: "ardoco-sam-code", confidence: 0.93, status: "confirmed" },
  { id: "lnk-08", sourceId: "req-04", targetId: "code-facade", linkType: "TRACES_TO", approach: "lissa", confidence: 0.71, status: "candidate", rationale: "Range header handling appears in MediaFacade." },
  { id: "lnk-09", sourceId: "arch-media", targetId: "test-upload", linkType: "VERIFIES", approach: "lissa", confidence: 0.78, status: "candidate" },
  { id: "lnk-10", sourceId: "doc-cache", targetId: "arch-storage", linkType: "TRACES_TO", approach: "lissa", confidence: 0.42, status: "rejected", reviewedBy: "bob", reviewReason: "ADR-04 covers Redis metadata cache, not blob FileStorage." },
];

let mockWorkflows = [
  {
    id: "wf-20261227-02",
    status: "SUCCEEDED",
    createdAt: "2026-12-27T18:08:12Z",
    trigger: { kind: "ingest" },
    steps: [
      { skill: "extract", agent: "extraction-agent", status: "SUCCEEDED", attempts: 1 },
      { skill: "tlr", agent: "tlr-agent", status: "SUCCEEDED", attempts: 1 },
      { skill: "detect", agent: "inconsistency-agent", status: "SUCCEEDED", attempts: 1 },
    ],
  },
  {
    id: "wf-20261226-01",
    status: "SUCCEEDED",
    createdAt: "2026-12-26T13:55:40Z",
    trigger: { kind: "manual" },
    steps: [
      { skill: "extract", agent: "extraction-agent", status: "SUCCEEDED", attempts: 1 },
      { skill: "tlr", agent: "tlr-agent", status: "SUCCEEDED", attempts: 2 },
      { skill: "detect", agent: "inconsistency-agent", status: "SUCCEEDED", attempts: 1 },
    ],
  },
];

const mockScan = {
  root: "/Users/dev/repos/mediastore",
  classifierVersion: 2,
  fileCount: 18,
  kinds: {
    requirements: 2,
    "architecture-doc": 2,
    "architecture-model": 1,
    documentation: 3,
    code: 6,
    test: 3,
    build: 1,
  },
  ignored: {},
  review: {
    weak: 2,
    reviewed: false,
    fingerprint: "fp-demo-1",
    reviewedFingerprint: null,
  },
  rows: [
    { path: "requirements", name: "requirements", type: "dir", kind: "requirements", files: 2, weak: false, source: "heuristic", reason: "directory name matches requirements", depth: 0 },
    { path: "requirements/functional.md", name: "functional.md", type: "file", kind: "requirements", files: 1, weak: false, source: "heuristic", reason: "markdown in requirements/", depth: 1 },
    { path: "requirements/non-functional.md", name: "non-functional.md", type: "file", kind: "requirements", files: 1, weak: false, source: "heuristic", reason: "markdown in requirements/", depth: 1 },
    { path: "docs", name: "docs", type: "dir", kind: "mixed", files: 5, weak: true, source: "heuristic", reason: "contains architecture and general docs", depth: 0 },
    { path: "docs/mediastore-sad.md", name: "mediastore-sad.md", type: "file", kind: "architecture-doc", files: 1, weak: false, source: "heuristic", reason: "SAD filename pattern", depth: 1 },
    { path: "docs/adr-04-cache.md", name: "adr-04-cache.md", type: "file", kind: "architecture-doc", files: 1, weak: false, source: "heuristic", reason: "ADR filename pattern", depth: 1 },
    { path: "docs/notes.md", name: "notes.md", type: "file", kind: "documentation", files: 1, weak: true, source: "heuristic", reason: "generic filename in docs/ (low confidence)", depth: 1 },
    { path: "docs/migration-draft.md", name: "migration-draft.md", type: "file", kind: "documentation", files: 1, weak: true, source: "heuristic", reason: "unclear whether documentation or requirements", depth: 1 },
    { path: "docs/README.md", name: "README.md", type: "file", kind: "documentation", files: 1, weak: false, source: "heuristic", reason: "README markdown", depth: 1 },
    { path: "model", name: "model", type: "dir", kind: "architecture-model", files: 1, weak: false, source: "heuristic", reason: "PCM repository file", depth: 0 },
    { path: "model/mediastore.repository", name: "mediastore.repository", type: "file", kind: "architecture-model", files: 1, weak: false, source: "heuristic", reason: ".repository extension", depth: 1 },
    { path: "src", name: "src", type: "dir", kind: "mixed", files: 9, weak: false, source: "heuristic", reason: "main and test sources", depth: 0 },
    { path: "src/main", name: "main", type: "dir", kind: "code", files: 6, weak: false, source: "heuristic", reason: "Java production sources", depth: 1 },
    { path: "src/main/MediaFacade.java", name: "MediaFacade.java", type: "file", kind: "code", files: 1, weak: false, source: "heuristic", reason: ".java source file", depth: 2 },
    { path: "src/main/UserServiceBean.java", name: "UserServiceBean.java", type: "file", kind: "code", files: 1, weak: false, source: "heuristic", reason: ".java source file", depth: 2 },
    { path: "src/main/WatermarkingService.java", name: "WatermarkingService.java", type: "file", kind: "code", files: 1, weak: false, source: "heuristic", reason: ".java source file", depth: 2 },
    { path: "src/test", name: "test", type: "dir", kind: "test", files: 3, weak: false, source: "heuristic", reason: "JUnit test directory", depth: 1 },
    { path: "src/test/UserServiceBeanTest.java", name: "UserServiceBeanTest.java", type: "file", kind: "test", files: 1, weak: false, source: "heuristic", reason: "*Test.java pattern", depth: 2 },
    { path: "pom.xml", name: "pom.xml", type: "file", kind: "build", files: 1, weak: false, source: "heuristic", reason: "Maven build descriptor", depth: 0 },
  ],
  files: [
    { path: "docs/notes.md", kind: "documentation", source: "heuristic", reason: "generic filename", weak: true },
    { path: "docs/migration-draft.md", kind: "documentation", source: "heuristic", reason: "unclear kind", weak: true },
    { path: "src/main/MediaFacade.java", kind: "code", source: "heuristic", reason: ".java", weak: false },
  ],
  warnings: [],
};

function handleApi(method: string, path: string, query: [string, string][], body: any): { status: number; body: unknown } {
  const q = Object.fromEntries(query ?? []);

  if (method === "GET" && path.endsWith("/inconsistencies")) {
    const statuses = q.status ? q.status.split(",") : null;
    const filtered = mockInconsistencies.filter((i) =>
      (!statuses || statuses.includes(i.status)) &&
      (!q.severity || i.severity === q.severity),
    );
    const counts: Record<string, number> = {};
    for (const i of mockInconsistencies) {
      if (i.status === "OPEN" || i.status === "REOPENED") {
        counts[i.severity] = (counts[i.severity] ?? 0) + 1;
      }
    }
    return { status: 200, body: { items: filtered, counts, nextCursor: undefined } };
  }

  const incMatch = path.match(/^\/v1\/inconsistencies\/([^/]+)$/);
  if (method === "GET" && incMatch) {
    const found = mockInconsistencies.find((i) => i.id === incMatch[1]);
    return found ? { status: 200, body: found } : { status: 404, body: { detail: "Finding not found" } };
  }

  const transMatch = path.match(/^\/v1\/inconsistencies\/([^/]+)\/transitions$/);
  if (method === "POST" && transMatch) {
    const found = mockInconsistencies.find((i) => i.id === transMatch[1]);
    if (!found) return { status: 404, body: { detail: "Finding not found" } };
    const prev = found.status;
    found.status = body.to;
    found.history.push({
      at: new Date().toISOString(),
      actor: "preview-user",
      from: prev,
      to: body.to,
      cause: body.cause ?? null,
      reason: body.reason ?? null,
    });
    return { status: 200, body: found };
  }

  const linkRevMatch = path.match(/^\/v1\/projects\/[^/]+\/links\/([^/]+)\/review$/);
  if (method === "POST" && linkRevMatch) {
    const lnk = mockLinks.find((l) => l.id === linkRevMatch[1]);
    if (lnk) {
      lnk.status = body.status;
      lnk.reviewedBy = "preview-user";
      if (body.reason) lnk.reviewReason = body.reason;
    }
    return { status: 200, body: { ok: true } };
  }

  if (method === "GET" && path.endsWith("/trace-view")) {
    return {
      status: 200,
      body: {
        elements: mockElements,
        links: mockLinks,
        findings: mockInconsistencies.map((i) => ({
          id: i.id,
          title: i.title,
          severity: i.severity,
          status: i.status,
          type: i.type,
          description: i.description,
          evidence: i.evidence,
          involved: i.involved.map((v) => ({ id: v.element.id, role: v.role })),
        })),
        truncated: false,
      },
    };
  }

  const tvElMatch = path.match(/\/trace-view\/elements\/([^/]+)$/);
  if (method === "GET" && tvElMatch) {
    const eid = tvElMatch[1];
    const el = mockElements.find((e) => e.id === eid) ?? { id: eid, name: eid, label: "Element" };
    const links = mockLinks.filter((l) => l.sourceId === eid || l.targetId === eid);
    const findings = mockInconsistencies
      .filter((f) => f.involved.some((v) => v.element.id === eid))
      .map((f) => ({ id: f.id, title: f.title, severity: f.severity, status: f.status, description: f.description, evidence: f.evidence }));
    const neighbours = links.map((l) => {
      const out = l.sourceId === eid;
      const otherId = out ? l.targetId : l.sourceId;
      const other = mockElements.find((e) => e.id === otherId);
      return { relation: l.linkType ?? "TRACES_TO", direction: out ? "out" : "in", id: otherId, name: other?.name ?? otherId, label: other?.label };
    });
    return {
      status: 200,
      body: {
        element: { ...el, kind: el.label, text: (el as any).excerpt },
        links,
        findings,
        neighbours,
      },
    };
  }

  if (method === "GET" && path.endsWith("/workflows")) {
    return { status: 200, body: { items: mockWorkflows, nextCursor: undefined } };
  }

  if (method === "POST" && path.endsWith("/workflows")) {
    const wf = {
      id: `wf-${Date.now().toString().slice(-6)}`,
      status: "SUCCEEDED",
      createdAt: new Date().toISOString(),
      trigger: { kind: "manual" },
      steps: [
        { skill: "extract", agent: "extraction-agent", status: "SUCCEEDED", attempts: 1 },
        { skill: "tlr", agent: "tlr-agent", status: "SUCCEEDED", attempts: 1 },
        { skill: "detect", agent: "inconsistency-agent", status: "SUCCEEDED", attempts: 1 },
      ],
    };
    mockWorkflows = [wf, ...mockWorkflows];
    return { status: 200, body: wf };
  }

  const wfMatch = path.match(/^\/v1\/workflows\/([^/]+)$/);
  if (method === "GET" && wfMatch) {
    const wf = mockWorkflows.find((w) => w.id === wfMatch[1]) ?? mockWorkflows[0];
    return { status: 200, body: wf };
  }

  if (method === "POST" && path === "/v1/query/cypher") {
    const stmt: string = body?.cypher ?? "";
    const params = body?.params ?? {};
    if (stmt.includes("DISTINCT l.approach")) {
      const apps = [...new Set(mockLinks.map((l) => l.approach).filter(Boolean))].sort();
      return { status: 200, body: { columns: ["approach"], rows: apps.map((a) => [a]), truncated: false } };
    }
    if (stmt.includes("count(l)") && stmt.includes("TraceLink")) {
      const counts = new Map<string, number>();
      for (const l of mockLinks) counts.set(l.status, (counts.get(l.status) ?? 0) + 1);
      return {
        status: 200,
        body: { columns: ["status", "count"], rows: [...counts.entries()], truncated: false },
      };
    }
    if (stmt.includes("TraceLink")) {
      const byId = new Map(mockElements.map((e) => [e.id, e.name]));
      const filtered = mockLinks.filter((l) =>
        (!params.status || l.status === params.status) &&
        (!params.approach || l.approach === params.approach),
      );
      return {
        status: 200,
        body: {
          columns: ["id", "status", "approach", "linkType", "confidence", "source", "target"],
          rows: filtered.map((l) => [l.id, l.status, l.approach, l.linkType, l.confidence, byId.get(l.sourceId) ?? l.sourceId, byId.get(l.targetId) ?? l.targetId]),
          truncated: false,
        },
      };
    }
    // Graph explorer query
    const byId = new Map(mockElements.map((e) => [e.id, e.name]));
    const eid: string | undefined = params.eid;
    const matched = eid ? mockLinks.filter((l) => l.sourceId === eid || l.targetId === eid) : mockLinks;
    return {
      status: 200,
      body: {
        columns: ["a.id", "a.name", "type(r)", "b.id", "b.name"],
        rows: matched.map((l) => [l.sourceId, byId.get(l.sourceId) ?? l.sourceId, l.linkType ?? "TRACES_TO", l.targetId, byId.get(l.targetId) ?? l.targetId]),
        truncated: false,
      },
    };
  }

  if (method === "POST" && path === "/v1/query/nl") {
    const question: string = body?.question ?? "";
    return {
      status: 200,
      body: {
        answer: `Found 1 requirement without test coverage and 1 undocumented architecture bypass for "${question}". REQ-04 (Adaptive Streaming) is implemented in MediaFacade.java but lacks any linked TestCase.`,
        strategy: body?.strategy ?? "graphrag",
        classification: { strategy: "graphrag", confidence: 0.92 },
        asOf: { ingestionSeq: 4, ingestedAt: "2026-12-27T18:08:00Z", sourceRevision: "a4f91c2" },
        columns: ["Element", "Layer", "Status", "Finding"],
        rows: [
          ["REQ-04: Adaptive Streaming", "Requirement", "Untested", "inc-02"],
          ["MediaFacade.java", "CodeUnit", "Layer violation", "inc-03"],
        ],
        truncated: false,
        cypher: "MATCH (r:Requirement {projectId: $projectId})\nWHERE NOT (r)-[:TRACES_TO*1..3]-(:TestCase)\nRETURN r.name AS Element, 'Requirement' AS Layer",
        evidence: [
          { key: "requirements/functional.md#REQ-04", score: 0.94, path: ["REQ-04", "MediaFacade.java"] },
          { key: "docs/mediastore-sad.md#§3.1", score: 0.87, path: ["AudioWatermarking", "WatermarkingService.java"] },
        ],
        steps: [
          { tool: "classify_query", input: { question } },
          { tool: "run_cypher", input: { limit: 50 } },
        ],
        attempts: [],
        warnings: [],
      },
    };
  }

  return { status: 200, body: {} };
}

export async function mockCmd<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  switch (name) {
    case "load_app_settings":
      return { ...mockSettings } as T;
    case "save_app_settings":
      mockSettings = { ...(args.settings as AppSettings) };
      return undefined as T;
    case "list_projects":
      return [...mockProjects] as T;
    case "save_project": {
      const p = args.project as Project;
      const normalized: Project = {
        ...p,
        url: p.mode === "local" ? (p.url || "http://127.0.0.1:8080") : p.url,
        lastUsed: Date.now(),
      };
      mockProjects = [normalized, ...mockProjects.filter((x) => x.id !== normalized.id)];
      if (p.mode === "local") mockTokens.add(normalized.id);
      return null as T;
    }
    case "delete_project":
      mockProjects = mockProjects.filter((p) => p.id !== args.projectId);
      return undefined as T;
    case "forget_system":
      mockProjects = mockProjects.filter((p) => p.url !== args.url);
      return undefined as T;
    case "has_token":
      return mockTokens.has(String(args.projectId)) as T;
    case "check_token":
    case "set_token":
      mockTokens.add(String(args.projectId));
      return { status: 200, body: {} } as T;
    case "connect_system":
    case "login_connect":
      return {
        status: 200,
        body: {},
        username: String(args.username || "alice"),
        added: ["teastore"],
        updated: [],
        skipped: [],
        warning: null,
      } as T;
    case "stack_state":
      return { ...mockStack } as T;
    case "stack_up":
      emit("stack-log", "[preview] Starting SANDMAN Docker Compose stack...");
      emit("stack-log", "[preview] neo4j, query-service, orchestrator are healthy.");
      mockStack = { state: "running", ready: true };
      return { code: 0, hint: null } as T;
    case "stack_down":
      emit("stack-log", "[preview] Stopping local containers...");
      mockStack = { state: "stopped", ready: false };
      return { code: 0, hint: null } as T;
    case "secrets_state":
      return { present: mockSecretsPresent, missing: mockSecretsPresent ? [] : ["admin_bootstrap_password"] } as T;
    case "generate_secrets":
      mockSecretsPresent = true;
      return undefined as T;
    case "missing_tools":
      return [] as T;
    case "app_version":
      return "0.4.0-preview" as T;
    case "set_title":
    case "open_external":
    case "reveal_file":
    case "quit_app":
    case "save_defaults":
    case "write_local_settings":
      return undefined as T;
    case "get_defaults":
    case "read_local_settings":
      return { selfhostedLlmUrl: "http://ollama:11434", corenlpMode: "remote", keysSet: ["openaiApiKey"] } as SettingsView as T;
    case "admin_password":
      return "sandman-preview-admin-2026" as T;
    case "list_keys":
      return [...mockKeys] as T;
    case "get_key_value":
      return "sk-preview-demo-key-9f2a" as T;
    case "save_key": {
      const k: KeyInfo = {
        id: `key-${Date.now()}`,
        label: String(args.label || "Saved key"),
        kind: args.kind as KeyInfo["kind"],
        createdAt: Math.floor(Date.now() / 1000),
        lastUsed: 0,
        hint: String(args.value || "").slice(-4),
      };
      mockKeys = [k, ...mockKeys];
      return undefined as T;
    }
    case "rename_key":
      mockKeys = mockKeys.map((k) => (k.id === args.id ? { ...k, label: String(args.label) } : k));
      return undefined as T;
    case "delete_key":
      mockKeys = mockKeys.filter((k) => k.id !== args.id);
      return undefined as T;
    case "pick_folder":
      return "/Users/dev/repos/mediastore" as T;
    case "pick_files":
      return ["/Users/dev/repos/mediastore/docs/mediastore-sad.md", "/Users/dev/repos/mediastore/src/main/MediaFacade.java"] as T;
    case "pick_save":
      return `/tmp/${String(args.fileName || "export.csv")}` as T;
    case "classify_scan":
      return JSON.stringify(mockScan) as T;
    case "classify_rules": {
      const edits = (args.edits as { path: string; kind: string }[]) ?? [];
      const lines = edits.map((e) => `  - path: "${e.path}"\n    kind: ${e.kind}`).join("\n");
      const block = `# BEGIN SANDMAN MANAGED\nclassification:\n  overrides:\n${lines || "    []"}\n# END SANDMAN MANAGED`;
      const diff = edits.length ? `--- sandman.yaml\n+++ sandman.yaml\n@@ -1,2 +1,${edits.length * 2 + 3} @@\n+${block.replace(/\n/g, "\n+")}` : "";
      return JSON.stringify({ block, diff, written: !!args.write && edits.length > 0, warnings: [] }) as T;
    }
    case "ingest":
      emit("ingest-log", "[preview] Scanning selected repository files...");
      emit("ingest-log", "[preview] Uploaded 18 artifacts (revision: a4f91c2).");
      return 0 as T;
    case "ingest_cancel":
      return undefined as T;
    case "export_generic":
    case "export_benchmark":
      return { rows: 42, path: String(args.path || "/tmp/export.csv") } as T;
    case "api":
      return handleApi(
        String(args.method),
        String(args.path),
        (args.query as [string, string][]) ?? [],
        args.body,
      ) as T;
    default:
      return undefined as T;
  }
}
