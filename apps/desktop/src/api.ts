import { invoke } from "@tauri-apps/api/core";
import { localizeError } from "./i18n";
import { ConnectResult, KeyKind, loginMessage, problemMessage, tokenMessage } from "./logic";
import { isPreviewMode, mockCmd } from "./previewMock";

export interface Project {
  id: string;
  name: string;
  mode: "local" | "remote";
  url: string;
  checkout?: string;
  cliCommand?: string;
  managed?: boolean;
  lastUsed: number;
}

export interface SettingsInput {
  openaiApiKey?: string;
  openrouterApiKey?: string;
  selfhostedLlmUrl?: string;
  selfhostedLlmKey?: string;
  corenlpMode?: string;
}
export interface SettingsView {
  selfhostedLlmUrl: string;
  corenlpMode: string;
  keysSet: string[];
}
export interface AppSettings {
  language: "system" | "en" | "de";
  theme: "system" | "light" | "dark";
  fontSize: "small" | "normal" | "large";
  defaultCheckout: string;
}
export const loadAppSettings = () => cmd<AppSettings>("load_app_settings");
export const saveAppSettings = (settings: AppSettings) => cmd<void>("save_app_settings", { settings });

export interface Lifecycle {
  code: number;
  hint: string | null;
}
export interface StackState {
  state: "stopped" | "starting" | "running" | "partial" | "remote";
  ready: boolean;
}

export interface DockerStatus {
  state: "notInstalled" | "notRunning" | "ready";
  platform: string;
  hint: string;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function cmd<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  if (isPreviewMode()) return mockCmd<T>(name, args);
  try {
    return await invoke<T>(name, args);
  } catch (e) {
    const err = new Error(localizeError(String(e))) as Error & { code?: string };
    err.code = String(e).split("\u001f")[1] || undefined;
    throw err;
  }
}

export async function api<T = any>(
  projectId: string,
  method: "GET" | "POST" | "PUT",
  path: string,
  query?: Record<string, string | undefined>,
  body?: unknown,
): Promise<T> {
  const pairs = Object.entries(query ?? {}).filter((kv): kv is [string, string] => !!kv[1]);
  const r = await cmd<{ status: number; body: unknown }>("api", { projectId, method, path, query: pairs, body });
  if (r.status >= 400) throw new ApiError(r.status, problemMessage(r.status, r.body));
  return r.body as T;
}

export const CALLS = {
  me: { method: "GET", path: "/v1/auth/me", reads: ["username", "globalRoles", "disabled"] },
  queryCypher: { method: "POST", path: "/v1/query/cypher", body: ["projectId", "cypher", "params", "limit"], reads: ["columns", "rows", "truncated"] },
  queryNl: { method: "POST", path: "/v1/query/nl", body: ["projectId", "question", "strategy", "mode", "asOf", "asOfRevision"], reads: ["columns", "rows", "truncated", "answer", "strategy", "classification", "evidence", "steps", "cypher", "attempts", "asOf", "warnings"] },
  listInconsistencies: { method: "GET", path: "/v1/projects/{projectId}/inconsistencies", query: ["status", "severity", "limit", "cursor"], reads: ["items", "counts", "nextCursor"] },
  getInconsistency: { method: "GET", path: "/v1/inconsistencies/{inconsistencyId}", reads: ["title", "severity", "status", "type", "detector", "description", "involved", "evidence", "history", "allowedTransitions"] },
  transitionInconsistency: { method: "POST", path: "/v1/inconsistencies/{inconsistencyId}/transitions", body: ["to", "expectedStatus", "reason", "cause"] },
  reviewTraceLink: { method: "POST", path: "/v1/projects/{projectId}/links/{linkId}/review", body: ["status", "reason"] },
  getTraceView: { method: "GET", path: "/v1/projects/{projectId}/trace-view", reads: ["elements", "links", "findings", "truncated"] },
  getTraceViewElement: { method: "GET", path: "/v1/projects/{projectId}/trace-view/elements/{elementId}", reads: ["element", "links", "findings", "neighbours"] },
  listWorkflows: { method: "GET", path: "/v1/projects/{projectId}/workflows", query: ["limit", "cursor"], reads: ["items", "nextCursor"] },
  createWorkflow: { method: "POST", path: "/v1/projects/{projectId}/workflows", body: ["type"] },
  listProjects: { method: "GET", path: "/v1/projects" },
  putProject: { method: "PUT", path: "/v1/admin/projects/{projectId}", body: ["name", "llmPolicy"], reads: ["id", "name"] },
  getWorkflow: { method: "GET", path: "/v1/workflows/{workflowId}", reads: ["id", "status", "steps", "createdAt", "trigger"] },
} as const;

export const cypher = (projectId: string, statement: string, params: Record<string, unknown> = {}, limit = 200) =>
  api<{ columns: string[]; rows: unknown[][]; truncated: boolean }>(projectId, "POST", "/v1/query/cypher", undefined, {
    projectId,
    cypher: statement,
    params,
    limit,
  });

export interface Ctx {
  project: Project;
  go: (tab: string) => void;
  onLanguage?: () => void;
  startStack?: () => Promise<void>;
  onStackChange?: (cb: (s: StackState | null) => void) => () => void;
}

export interface ManagedStatus {
  status: "up_to_date" | "outdated" | "newer";
  installed: string;
  app: string;
}
export interface AppUpdate {
  latest: string;
  url: string;
  newer: boolean;
}

export const createManagedProject = (project: Project) => cmd<Project>("create_managed_project", { project });

export const hasToken = (projectId: string) => cmd<boolean>("has_token", { projectId });

export async function saveToken(projectId: string, token: string): Promise<{ ok: boolean; message: string }> {
  const r = await cmd<{ status: number; body: unknown }>("check_token", { projectId, token });
  return { ok: r.status === 200, message: tokenMessage(r.status, r.body) };
}

export async function connectSystem(url: string, token: string): Promise<{ ok: true; result: ConnectResult } | { ok: false; message: string }> {
  const r = await cmd<ConnectResult & { status: number; body: unknown }>("connect_system", { url, token });
  return r.status === 200 ? { ok: true, result: r } : { ok: false, message: tokenMessage(r.status, r.body) };
}

export async function loginConnect(url: string, username: string, password: string): Promise<{ ok: true; result: ConnectResult } | { ok: false; message: string }> {
  const r = await cmd<ConnectResult & { status: number; body: unknown }>("login_connect", { url, username, password });
  return r.status === 200 ? { ok: true, result: r } : { ok: false, message: loginMessage(r.status, r.body) };
}

export interface KeyInfo {
  id: string;
  label: string;
  kind: KeyKind;
  createdAt: number;
  lastUsed: number;
  hint: string;
}
export interface SecretsState {
  present: boolean;
  missing: string[];
}
