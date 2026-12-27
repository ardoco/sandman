import { t } from "../i18n";
import { api, cmd, Ctx } from "../api";
import { listenEvent } from "../events";
import { classSummary, ClassScan, lastLines, needsReview, unreviewedMessage, workflowActive } from "../logic";
import { autoRefresh, badge, clear, collapsible, field, h, icon, select, showError, trapFocus } from "./dom";
import { shared } from "./classification";
import { renderWorkflow } from "./workflows";

const CANCELLED = 130;

export async function renderIngest(root: HTMLElement, ctx: Ctx): Promise<() => void> {
  const id = ctx.project.id;
  let paths: string[] = [];
  let what = "folder";
  let running = false;
  let followed: string | undefined;
  let stopFollow: (() => void) | undefined;

  const chosen = h("div", { class: "muted" }, t("ingest.nothingPicked"));
  const preview = h("pre", {});
  const mode = select([
    ["full", t("ingest.modeFull")],
    ["partial", t("ingest.modePartial")],
  ], "full");
  const revision = h("input", { type: "text", placeholder: t("ingest.revisionPlaceholder") });
  const log = h("pre", { class: "log" });
  const logDetails = collapsible(t("ingest.cliLog"), log, false);
  const progress = h("div", {});
  const msg = h("div", {});
  const summary = h("div", {});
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
    const m = paths.length === 1 && what === "folder" ? mode.value : paths.length ? "partial" : mode.value;
    clear(preview, `${cli()} ingest --project ${id} --mode ${m}${revision.value ? ` --revision=${revision.value}` : ""} -- ${paths.length === 1 ? paths[0] : "<staged files>"}`);
  };

  const syncSelectionState = () => {
    const hasSelection = paths.length > 0;
    pickFolderBtn.className = hasSelection ? "secondary btn-sm" : "btn-sm";
    run.disabled = running || !hasSelection;
    pickHint.hidden = hasSelection;
  };

  const set = (p: string[], kind: string) => {
    paths = p;
    what = kind;
    clear(
      chosen,
      h("div", { class: "row" }, badge(kind === "folder" ? t("ingest.pickedFolder") : t("ingest.pickedFiles", { count: p.length }), "info")),
      h("pre", {}, p.join("\n")),
    );
    syncSelectionState();
    refreshPreview();
    void showSummary();
  };

  async function scanPicked(): Promise<ClassScan | undefined> {
    if (paths.length !== 1 || what !== "folder") return undefined;
    shared.dir = paths[0];
    return JSON.parse(await cmd<string>("classify_scan", { projectId: id, dir: paths[0] }));
  }

  async function showSummary(): Promise<void> {
    clear(summary);
    try {
      const s = await scanPicked();
      if (s) {
        const reviewNeeded = needsReview(s);
        clear(
          summary,
          h(
            "div",
            { class: "row-between inline-band" },
            h(
              "div",
              { class: "row" },
              badge(reviewNeeded ? t("class.needsReviewBadge") : t("class.reviewDone"), reviewNeeded ? "warn" : "ok"),
              h("span", {}, t("ingest.classification", { summary: classSummary(s) })),
            ),
            h("button", { type: "button", class: "secondary btn-sm", onclick: () => ctx.go("Classification") }, icon("classification"), t("ingest.openClassification")),
          ),
        );
      }
    } catch (e) {
      clear(summary, h("p", { class: "muted" }, t("ingest.classUnavailable", { error: e instanceof Error ? e.message : String(e) })));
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

  mode.addEventListener("change", refreshPreview);
  revision.addEventListener("input", refreshPreview);

  const cancel = h("button", { type: "button", class: "secondary", hidden: true, onclick: () => void cmd("ingest_cancel", { projectId: id }) }, t("common.cancel"));
  const run = h("button", {
    type: "button",
    disabled: true,
    onclick: async () => {
      clear(msg);
      if (!paths.length) return showError(msg, t("ingest.pickFirst"));
      let noReview = false;
      try {
        const s = await scanPicked();
        if (s && needsReview(s)) {
          const choice = await askReview(unreviewedMessage(s.files));
          if (choice === "review") return ctx.go("Classification");
          if (choice === "cancel") return;
          noReview = true;
        }
      } catch (e) { return showError(msg, e); }

      running = true;
      syncSelectionState();
      clear(run, icon("ingest"), t("ingest.running"));
      cancel.hidden = false;
      clear(log);
      logDetails.open = true;
      stopFollow?.();
      try {
        const before = await latestId();
        const code = await cmd<number>("ingest", { projectId: id, paths, mode: mode.value, revision: revision.value || null, noReview });
        if (code === CANCELLED) log.append(`\n${t("ingest.cancelled")}\n`);
        else if (code !== 0) {
          log.append(`\n${t("ingest.exitCode", { code })}\n`);
          showError(msg, t("ingest.cliFailed", { code, lines: lastLines((log.textContent ?? "").split("\n").filter(Boolean)) }));
        } else {
          log.append(`\n${t("common.done")}\n`);
          workflowCard.hidden = false;
          follow(before);
        }
      } catch (e) {
        logDetails.open = true;
        showError(msg, e);
      }
      running = false;
      clear(run, icon("ingest"), t("ingest.run"));
      cancel.hidden = true;
      syncSelectionState();
    },
  }, icon("ingest"), t("ingest.run"));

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
      h("div", { class: "row" }, run, cancel, pickHint),
      h("small", { class: "muted" }, t("ingest.startsAfter")),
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
      logDetails,
      workflowCard,
    ),
  );

  syncSelectionState();
  refreshPreview();
  const un = await listenEvent<string>("ingest-log", (line) => {
    log.append(line + "\n");
    log.scrollTop = log.scrollHeight;
  });
  clear(progress, h("p", { class: "muted" }, t("ingest.startsAfter")));
  if (shared.dir) set([shared.dir], "folder");
  return () => { stopFollow?.(); un(); };
}
