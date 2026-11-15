import { t } from "../i18n";
import { api, ApiError, cmd, Ctx } from "../api";
import { cacheScan, cachedScan, classSummary, ClassScan, dropScan, CANCELLED_EXIT, getSession, kindCounts, lastLines, needsReview, setStatus, statusLabel, unreviewedMessage, workflowActive } from "../logic";
import { autoRefresh, clear, field, h, progressBar, select, showError, toast } from "./dom";
import { shared } from "./classification";
import { book, logBegin, logEnd } from "./log";
import { renderWorkflow } from "./workflows";

export async function renderIngest(root: HTMLElement, ctx: Ctx): Promise<() => void> {
  const id = ctx.project.id;
  const session = getSession(id);
  let followed: string | undefined;
  let stopFollow: (() => void) | undefined;
  let scanSeq = 0;
  const chosen = h("div", { class: "muted" }, t("ingest.nothingPicked"));
  const preview = h("pre", {});
  const mode = select(["full", "partial"], "full");
  const revision = h("input", { type: "text", placeholder: t("ingest.revisionPlaceholder") });
  const progress = h("div", {});
  const workflow = h("div", { hidden: true }, h("h3", {}, t("ingest.workflow")), progress);
  const msg = h("div", {});
  const summary = h("div", {});
  const classBar = progressBar(t("ingest.classifying"));
  const runBar = progressBar(t("ingest.running"));
  const status = h("span", { class: "muted", role: "status" });
  const missingBox = h("div", { class: "notice", role: "alert", hidden: true });
  const cli = () => ctx.project.cliCommand?.trim() || "uv run --project <checkout> sandman";
  const refreshPreview = () => {
    const { paths, what } = session;
    const m = paths.length === 1 && what === "folder" ? mode.value : paths.length ? "partial" : mode.value;
    clear(preview, `${cli()} ingest --project ${id} --mode ${m}${revision.value ? ` --revision=${revision.value}` : ""} -- ${paths.length === 1 ? paths[0] : "<staged files>"}`);
  };
  const show = () => {
    const { paths, what } = session;
    if (!paths.length) return;
    chosen.className = "notice";
    clear(chosen, h("strong", {}, what === "folder" ? t("ingest.pickedFolder") : t("ingest.pickedFiles", { count: paths.length })), "\n", paths.join("\n"));
    chosen.style.whiteSpace = "pre-wrap";
    refreshPreview();
    void showSummary();
  };
  const set = (p: string[], kind: "folder" | "files") => {
    if (p.length === 1) dropScan(id, p[0]);
    session.paths = p;
    session.what = kind;
    show();
  };
  async function scanPicked(): Promise<ClassScan | undefined> {
    if (session.paths.length !== 1 || session.what !== "folder") return undefined;
    shared.dir = session.paths[0];
    const dir = session.paths[0];
    const scan: ClassScan = JSON.parse(await cmd<string>("classify_scan", { projectId: id, dir }));
    cacheScan(id, dir, scan);
    return scan;
  }
  const drawScan = (s: ClassScan) => clear(summary,
    h("div", {}, t("ingest.classDone", { count: s.fileCount, kinds: kindCounts(s.kinds) })),
    h("div", { class: "muted" }, classSummary(s) + " ", h("a", { href: "#", onclick: (e: Event) => { e.preventDefault(); ctx.go("Classification"); } }, t("ingest.openClassification"))));
  async function showSummary(): Promise<void> {
    const mine = ++scanSeq;
    clear(summary);
    if (session.paths.length !== 1 || session.what !== "folder") return;
    const hit = cachedScan(id, session.paths[0]);
    if (hit) { shared.dir = session.paths[0]; return drawScan(hit); }
    clear(summary, h("span", { class: "muted" }, t("ingest.classifying")), classBar);
    classBar.hidden = false;
    try {
      const s = await scanPicked();
      if (mine !== scanSeq || !s) return;
      drawScan(s);
    } catch (e) {
      if (mine === scanSeq) clear(summary, t("ingest.classUnavailable", { error: e instanceof Error ? e.message : String(e) }));
    }
  }
  function askReview(text: string): Promise<"review" | "anyway" | "cancel"> {
    return new Promise((resolve) => {
      const done = (v: "review" | "anyway" | "cancel") => { dlg.remove(); resolve(v); };
      const dlg = h("div", { class: "modal" }, h("div", { class: "dialog", role: "dialog" },
        h("p", {}, text),
        h("div", { class: "row" },
          h("button", { onclick: () => done("review") }, t("ingest.reviewNow")),
          h("button", { class: "secondary", onclick: () => done("anyway") }, t("ingest.anyway")),
          h("button", { class: "secondary", onclick: () => done("cancel") }, t("common.cancel")))));
      document.body.append(dlg);
    });
  }
  async function serverHasProject(): Promise<boolean> {
    try {
      const list = await api<{ id: string }[]>(id, "GET", "/v1/projects");
      return list.some((p) => p.id === id);
    } catch { return true; }
  }
  function showMissing(): void {
    const policy = select(["cloud-allowed", "local-only"], "cloud-allowed");
    const problem = h("small", { class: "field-error error" });
    const create = h("button", { onclick: async () => {
      create.disabled = true;
      clear(problem);
      try {
        await api(id, "PUT", `/v1/admin/projects/${id}`, undefined, { name: ctx.project.name, llmPolicy: policy.value });
        missingBox.hidden = true;
        toast(t("ingest.projectCreated", { project: id }));
      } catch (e) {
        clear(problem, e instanceof ApiError && e.status === 403 ? t("ingest.createForbidden", { project: id }) : e instanceof Error ? e.message : String(e));
        create.disabled = false;
      }
    } }, t("ingest.createProject"));
    clear(missingBox, h("div", { class: "error" }, t("err.ingest_project_missing", { project: id })),
      h("div", { class: "row" }, field(t("ingest.llmPolicy"), policy), create), problem);
    missingBox.hidden = false;
  }
  mode.addEventListener("change", refreshPreview);
  revision.addEventListener("input", refreshPreview);

  const cancel = h("button", { class: "secondary", hidden: true, onclick: () => void cmd("ingest_cancel", { projectId: id }) }, t("common.cancel"));
  async function start(): Promise<void> {
    if (session.status === "running") return;
    clear(msg);
    missingBox.hidden = true;
    if (!session.paths.length) return showError(msg, t("ingest.pickFirst"));
    setStatus(session, "running");
    let noReview = false;
    try {
      if (!(await serverHasProject())) { setStatus(session, "idle"); return showMissing(); }
      const s = await scanPicked();
      if (s && needsReview(s)) {
        const choice = await askReview(unreviewedMessage(s.files));
        if (choice !== "anyway") {
          setStatus(session, "idle");
          if (choice === "review") ctx.go("Classification");
          return;
        }
        noReview = true;
      }
    } catch (e) { setStatus(session, "failed"); return showError(msg, e); }
    stopFollow?.();
    logBegin("ingest-log", t("log.ingest", { project: id }));
    let exit: number | undefined;
    try {
      const before = await latestId();
      exit = await cmd<number>("ingest", { projectId: id, paths: session.paths, mode: mode.value, revision: revision.value || null, noReview });
      if (exit === CANCELLED_EXIT) setStatus(session, "cancelled", exit);
      else if (exit !== 0) {
        setStatus(session, "failed", exit);
        showError(msg, t("ingest.cliFailed", { code: exit, lines: lastLines(book.tail("ingest-log")) }));
      } else {
        setStatus(session, "done", exit);
        follow(before);
      }
    } catch (e) {
      setStatus(session, "failed");
      if ((e as { code?: string }).code === "ingest_project_missing") showMissing();
      else showError(msg, e);
    }
    logEnd("ingest-log", exit);
  }
  const run = h("button", { onclick: () => void start() }, t("ingest.run"));
  const render = () => {
    const running = session.status === "running";
    run.disabled = running;
    cancel.hidden = !running;
    runBar.hidden = !running;
    clear(status, statusLabel(session));
  };
  session.notify = render;

  async function latestId(): Promise<string | undefined> {
    const list = await api(id, "GET", `/v1/projects/${id}/workflows`, { limit: "20" }).catch(() => ({ items: [] }));
    return [...list.items].sort((a: any, b: any) => String(b.createdAt).localeCompare(String(a.createdAt)))[0]?.id;
  }
  function follow(before: string | undefined): void {
    workflow.hidden = false;
    let tries = 0;
    stopFollow = autoRefresh(async () => {
      if (!followed) {
        const now = await latestId();
        if (now && now !== before) followed = now;
        else return ++tries < 15;
      }
      const wf = await api(id, "GET", `/v1/workflows/${followed}`);
      clear(progress, renderWorkflow(wf));
      return workflowActive(wf.status);
    }, 2000);
  }

  clear(root,
    h("div", { class: "row" },
      h("button", { class: "secondary", onclick: async () => { const p = await cmd<string | null>("pick_folder"); if (p) set([p], "folder"); } }, t("common.pickFolder")),
      h("button", { class: "secondary", onclick: async () => { const p = await cmd<string[]>("pick_files"); if (p.length) set(p, "files"); } }, t("ingest.pickFiles"))),
    chosen, summary, field(t("ingest.mode"), mode, t("ingest.modeHint")), field(t("ingest.revision"), revision),
    h("div", { class: "muted" }, t("ingest.command")), preview,
    h("div", { class: "row" }, run, cancel, status), runBar, missingBox, msg, workflow);
  refreshPreview();
  show();
  render();
  return () => { stopFollow?.(); if (session.notify === render) session.notify = undefined; };
}
