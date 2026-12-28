import { t } from "../i18n";
import { api, ApiError, cmd, Ctx } from "../api";
import { cacheScan, cachedScan, CANCELLED_EXIT, classSummary, ClassScan, dropScan, getSession, kindCounts, lastLines, needsReview, setStatus, statusLabel, unreviewedMessage, workflowActive } from "../logic";
import { autoRefresh, badge, clear, collapsible, field, h, icon, progressBar, select, showError, toast, trapFocus } from "./dom";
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
  const mode = select([
    ["full", t("ingest.modeFull")],
    ["partial", t("ingest.modePartial")],
  ], "full");
  const revision = h("input", { type: "text", placeholder: t("ingest.revisionPlaceholder") });
  const progress = h("div", {});
  const msg = h("div", {});
  const summary = h("div", {});
  const classBar = progressBar(t("ingest.classifying"));
  const runBar = progressBar(t("ingest.running"));
  const status = h("span", { class: "muted", role: "status" });
  const missingBox = h("div", { class: "alert alert-warn stack-sm", role: "alert", hidden: true });
  const pickHint = h("small", { class: "muted" }, t("ingest.pickFirst"));
  const pickFolderBtn = h("button", {
    type: "button",
    class: "btn-sm",
    onclick: async () => { const p = await cmd<string | null>("pick_folder"); if (p) set([p], "folder"); },
  }, icon("folder"), t("common.pickFolder"));
  const pickFilesBtn = h("button", {
    type: "button",
    class: "secondary btn-sm",
    onclick: async () => { const p = await cmd<string[]>("pick_files"); if (p.length) set(p, "files"); },
  }, icon("file"), t("ingest.pickFiles"));

  const cli = () => ctx.project.cliCommand?.trim() || "uv run --project <checkout> sandman";
  const refreshPreview = () => {
    const { paths, what } = session;
    const m = paths.length === 1 && what === "folder" ? mode.value : paths.length ? "partial" : mode.value;
    clear(preview, `${cli()} ingest --project ${id} --mode ${m}${revision.value ? ` --revision=${revision.value}` : ""} -- ${paths.length === 1 ? paths[0] : "<staged files>"}`);
  };

  const syncSelectionState = () => {
    const hasSelection = session.paths.length > 0;
    const running = session.status === "running";
    pickFolderBtn.className = hasSelection ? "secondary btn-sm" : "btn-sm";
    run.disabled = running || !hasSelection;
    pickHint.hidden = hasSelection;
    cancel.hidden = !running;
    runBar.hidden = !running;
    clear(status, statusLabel(session));
  };

  const show = () => {
    const { paths, what } = session;
    if (!paths.length) return;
    clear(
      chosen,
      h("div", { class: "row" }, badge(what === "folder" ? t("ingest.pickedFolder") : t("ingest.pickedFiles", { count: paths.length }), "info")),
      h("pre", {}, paths.join("\n")),
    );
    syncSelectionState();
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
    const dir = session.paths[0];
    shared.dir = dir;
    const scan: ClassScan = JSON.parse(await cmd<string>("classify_scan", { projectId: id, dir }));
    cacheScan(id, dir, scan);
    return scan;
  }

  const drawScan = (s: ClassScan) => {
    const reviewNeeded = needsReview(s);
    clear(
      summary,
      h(
        "div",
        { class: "row-between inline-band" },
        h(
          "div",
          { class: "stack-sm" },
          h("div", { class: "row" }, badge(reviewNeeded ? t("class.needsReviewBadge") : t("class.reviewDone"), reviewNeeded ? "warn" : "ok"), h("span", {}, t("ingest.classDone", { count: s.fileCount, kinds: kindCounts(s.kinds) }))),
          h("small", { class: "muted" }, classSummary(s)),
        ),
        h("button", { type: "button", class: "secondary btn-sm", onclick: () => ctx.go("Classification") }, icon("classification"), t("ingest.openClassification")),
      ),
    );
  };

  async function showSummary(): Promise<void> {
    const mine = ++scanSeq;
    clear(summary);
    if (session.paths.length !== 1 || session.what !== "folder") return;
    const hit = cachedScan(id, session.paths[0]);
    if (hit) { shared.dir = session.paths[0]; return drawScan(hit); }
    clear(summary, h("div", { class: "stack-sm" }, h("span", { class: "muted" }, t("ingest.classifying")), classBar));
    classBar.hidden = false;
    try {
      const s = await scanPicked();
      if (mine !== scanSeq || !s) return;
      drawScan(s);
    } catch (e) {
      if (mine === scanSeq) clear(summary, h("p", { class: "muted" }, t("ingest.classUnavailable", { error: e instanceof Error ? e.message : String(e) })));
    }
  }

  function askReview(text: string): Promise<"review" | "anyway" | "cancel"> {
    return new Promise((resolve) => {
      const prev = document.activeElement as HTMLElement | null;
      const titleId = "dlg-ingest-review";
      let untrap: (() => void) | undefined;
      const done = (v: "review" | "anyway" | "cancel") => {
        untrap?.();
        document.removeEventListener("keydown", onEsc);
        backdrop.remove();
        prev?.focus?.();
        resolve(v);
      };
      const onEsc = (ev: KeyboardEvent) => {
        if (ev.key === "Escape") { ev.preventDefault(); done("cancel"); }
      };
      const reviewBtn = h("button", { type: "button", onclick: () => done("review") }, t("ingest.reviewNow"));
      const dlg = h(
        "div",
        { class: "dialog", role: "dialog", "aria-modal": "true", "aria-labelledby": titleId, onclick: (e: Event) => e.stopPropagation() },
        h("h3", { id: titleId }, t("ingest.reviewModalTitle")),
        h("p", { class: "muted" }, text),
        h(
          "div",
          { class: "dialog-actions" },
          h("button", { type: "button", class: "ghost", onclick: () => done("cancel") }, t("common.cancel")),
          h("button", { type: "button", class: "secondary", onclick: () => done("anyway") }, t("ingest.anyway")),
          reviewBtn,
        ),
      );
      const backdrop = h("div", { class: "modal", onclick: () => done("cancel") }, dlg);
      untrap = trapFocus(dlg);
      document.addEventListener("keydown", onEsc);
      document.body.append(backdrop);
      reviewBtn.focus();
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
    const create = h("button", { type: "button", class: "btn-sm", onclick: async () => {
      create.disabled = true;
      clear(problem);
      try {
        await api(id, "PUT", `/v1/admin/projects/${id}`, undefined, { name: ctx.project.name, llmPolicy: policy.value });
        missingBox.hidden = true;
        toast(t("ingest.projectCreated", { project: id }), "ok");
      } catch (e) {
        clear(problem, e instanceof ApiError && e.status === 403 ? t("ingest.createForbidden", { project: id }) : e instanceof Error ? e.message : String(e));
        create.disabled = false;
      }
    } }, t("ingest.createProject"));
    clear(
      missingBox,
      h("div", { class: "alert-body stack-sm" },
        h("div", {}, t("err.ingest_project_missing", { project: id })),
        h("div", { class: "row" }, field(t("ingest.llmPolicy"), policy), create),
        problem,
      ),
    );
    missingBox.hidden = false;
  }

  mode.addEventListener("change", refreshPreview);
  revision.addEventListener("input", refreshPreview);

  const cancel = h("button", { type: "button", class: "secondary", hidden: true, onclick: () => void cmd("ingest_cancel", { projectId: id }) }, t("common.cancel"));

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
        workflowCard.hidden = false;
        follow(before);
      }
    } catch (e) {
      setStatus(session, "failed");
      if ((e as { code?: string }).code === "ingest_project_missing") showMissing();
      else showError(msg, e);
    }
    logEnd("ingest-log", exit);
  }

  const run = h("button", { type: "button", disabled: true, onclick: () => void start() }, icon("ingest"), t("ingest.run"));
  session.notify = syncSelectionState;

  async function latestId(): Promise<string | undefined> {
    const list = await api(id, "GET", `/v1/projects/${id}/workflows`, { limit: "20" }).catch(() => ({ items: [] }));
    return [...list.items].sort((a: any, b: any) => String(b.createdAt).localeCompare(String(a.createdAt)))[0]?.id;
  }

  function follow(before: string | undefined): void {
    let tries = 0;
    followed = undefined;
    workflowCard.hidden = false;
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

  const mainCard = h(
    "section",
    { class: "card stack" },
    h(
      "div",
      { class: "row-between" },
      h("h3", {}, t("ingest.sourceTitle")),
      h("div", { class: "row" }, pickFolderBtn, pickFilesBtn),
    ),
    chosen,
    summary,
    h(
      "div",
      { class: "section-divider stack" },
      h("h3", {}, t("ingest.optionsTitle")),
      field(t("ingest.mode"), mode, t("ingest.modeHint")),
      field(t("ingest.revision"), revision),
      h("div", { class: "row" }, run, cancel, status, pickHint),
      runBar,
      missingBox,
      msg,
    ),
  );

  const workflowCard = h(
    "section",
    { class: "card stack", hidden: true },
    h("h3", {}, t("ingest.workflow")),
    progress,
  );

  clear(
    root,
    h(
      "div",
      { class: "page-header" },
      h("div", { class: "page-header-text" }, h("h1", {}, t("ingest.title")), h("p", { class: "page-subtitle" }, t("ingest.subtitle"))),
    ),
    h(
      "div",
      { class: "form-shell" },
      mainCard,
      collapsible(t("ingest.command"), preview, false),
      workflowCard,
    ),
  );

  refreshPreview();
  if (!session.paths.length && shared.dir) set([shared.dir], "folder");
  else show();
  syncSelectionState();
  return () => { stopFollow?.(); if (session.notify === syncSelectionState) session.notify = undefined; };
}
