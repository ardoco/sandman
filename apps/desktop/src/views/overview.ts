import { formatNumber, t } from "../i18n";
import { api, cmd, Ctx, cypher, hasToken, saveToken, StackState } from "../api";
import { stackLabel, totalFindings, workflowActive, workflowProgress } from "../logic";
import { autoRefresh, badge, BadgeVariant, clear, h, icon, IconName, isMacPlatform, showError, toast } from "./dom";
import { latestDetail, renderWorkflow, workflowStatusLabel } from "./workflows";

function wfBadgeVariant(status: string): BadgeVariant {
  if (status === "SUCCEEDED") return "ok";
  if (status === "RUNNING" || status === "PENDING") return "info";
  if (status === "FAILED" || status === "BLOCKED") return "bad";
  return "neutral";
}

function setupChecklist(ctx: Ctx, initialStack: StackState | null, onSaved: () => void): { el: HTMLElement; stop: () => void } {
  const p = ctx.project;
  const local = p.mode === "local";
  const msg = h("div", {});
  const openExt = (path: string) => cmd("open_external", { url: p.url.replace(/\/$/, "") + path }).catch((e) => showError(msg, e));

  const step1Item = h("li", { class: "checklist-item" });
  const step1Num = h("div", { class: "checklist-num" }, "1");
  const step1Status = h("div", { class: "row" });
  const startBtn = h("button", { type: "button", class: "btn-sm", onclick: () => void ctx.startStack?.() }, icon("play"), t("header.start"));

  const updateStackStep = (s: StackState | null) => {
    const running = s?.state === "running" || !!s?.ready;
    step1Item.classList.toggle("done", running);
    clear(step1Num, running ? icon("check") : "1");
    startBtn.hidden = running;
    clear(
      step1Status,
      badge(running ? t("overview.stackRuns") : t("overview.stackState", { state: stackLabel(s?.state ?? "unknown") }), running ? "ok" : "warn"),
      running ? null : startBtn,
    );
  };

  step1Item.append(
    step1Num,
    h(
      "div",
      { class: "checklist-content" },
      h("strong", { class: "checklist-title" }, t("overview.stepStart")),
      step1Status,
    ),
  );
  updateStackStep(initialStack);
  const unsub = ctx.onStackChange?.(updateStackStep) ?? (() => undefined);

  const copyBtn = h("button", {
    type: "button",
    class: "secondary btn-sm",
    onclick: async () => {
      clear(msg);
      try {
        await navigator.clipboard.writeText(await cmd<string>("admin_password", { projectId: p.id }));
        toast(t("overview.passwordCopied"), "ok");
      } catch (e) { showError(msg, e); }
    },
  }, icon("copy"), t("overview.copyPassword"));

  const step2Item = h(
    "li",
    { class: "checklist-item" },
    h("div", { class: "checklist-num" }, local ? "2" : "1"),
    h(
      "div",
      { class: "checklist-content" },
      h("strong", { class: "checklist-title" }, local ? t("overview.stepPassword") : t("overview.stepCreate")),
      local ? h("p", { class: "muted" }, t("overview.passwordFile")) : null,
      h(
        "div",
        { class: "row" },
        local ? copyBtn : null,
        local ? h("button", { type: "button", class: "secondary btn-sm", onclick: () => void openExt("/console/login") }, icon("external"), t("overview.openLogin")) : null,
        h("button", { type: "button", class: "secondary btn-sm", onclick: () => void openExt("/console/tokens") }, icon("external"), t("overview.openTokens")),
      ),
    ),
  );

  const tokenInput = h("input", { type: "password", autocomplete: "off", class: "flex-1", placeholder: t("overview.pastePlaceholder") });
  const connectBtn = h("button", {
    type: "submit",
  }, icon("check"), t("overview.saveCheck"));

  const tokenForm = h(
    "form",
    {
      class: "row",
      onsubmit: async (ev: Event) => {
        ev.preventDefault();
        clear(msg);
        if (!tokenInput.value.trim()) return showError(msg, t("overview.pasteFirst"));
        connectBtn.disabled = true;
        try {
          const r = await saveToken(p.id, tokenInput.value.trim());
          if (r.ok) {
            tokenInput.value = "";
            toast(r.message, "ok");
            onSaved();
            return;
          }
          showError(msg, r.message);
        } catch (e) { showError(msg, e); }
        connectBtn.disabled = false;
      },
    },
    tokenInput,
    connectBtn,
  );

  const step3Item = h(
    "li",
    { class: "checklist-item" },
    h("div", { class: "checklist-num" }, local ? "3" : "2"),
    h(
      "div",
      { class: "checklist-content" },
      h("strong", { class: "checklist-title" }, t("overview.stepPaste")),
      tokenForm,
    ),
  );

  const el = h(
    "div",
    { class: "stack" },
    h(
      "div",
      { class: "page-header" },
      h(
        "div",
        { class: "page-header-text" },
        h("h1", {}, t("overview.setupTitle", { name: p.name })),
        h("p", { class: "page-subtitle" }, t("overview.setupSubtitle")),
      ),
      badge(t("overview.noToken"), "warn"),
    ),
    h("ol", { class: "checklist" }, local ? step1Item : null, step2Item, step3Item),
    msg,
  );

  return { el, stop: unsub };
}

function formatSeverityBreakdown(counts: Record<string, number>): string {
  const parts: string[] = [];
  const err = counts.error ?? 0;
  const warn = counts.warning ?? 0;
  const info = counts.info ?? 0;
  if (err > 0) parts.push(err === 1 ? t("overview.sevErrorOne") : t("overview.sevErrorMany", { n: formatNumber(err) }));
  if (warn > 0) parts.push(warn === 1 ? t("overview.sevWarningOne") : t("overview.sevWarningMany", { n: formatNumber(warn) }));
  if (info > 0) parts.push(info === 1 ? t("overview.sevInfoOne") : t("overview.sevInfoMany", { n: formatNumber(info) }));
  return parts.length ? parts.join(" · ") : t("overview.allClear");
}

function quickAction(ic: IconName, title: string, desc: string, shortcut: string, onclick: () => void): HTMLButtonElement {
  return h(
    "button",
    { type: "button", class: "action-card", onclick },
    h("div", { class: "action-card-icon" }, icon(ic)),
    h(
      "div",
      { class: "action-card-text" },
      h("div", { class: "action-card-head" }, h("span", { class: "action-card-title" }, title), h("span", { class: "kbd-hint" }, shortcut)),
      h("span", { class: "action-card-desc" }, desc),
    ),
  );
}

export async function renderOverview(root: HTMLElement, ctx: Ctx, stack: StackState | null): Promise<() => void> {
  const p = ctx.project;
  const body = h("div", { class: "stack-lg" });
  clear(root, body);

  let stopSub: (() => void) | undefined;

  if (!(await hasToken(p.id))) {
    const setup = setupChecklist(ctx, stack, () => {
      stopSub?.();
      void renderOverview(root, ctx, stack);
    });
    stopSub = setup.stop;
    clear(body, setup.el);
    return () => { stopSub?.(); };
  }

  const kpiSlot = h("div", {});
  const workflowSlot = h("div", {});
  const errSlot = h("div", {});
  const modSymbol = isMacPlatform() ? "⌘" : "Ctrl+";

  const quickActions = h(
    "section",
    { class: "stack" },
    h("h2", {}, t("overview.quickActions")),
    h(
      "div",
      { class: "action-grid" },
      quickAction("ingest", t("overview.actionIngest"), t("overview.actionIngestDesc"), `${modSymbol}2`, () => ctx.go("Ingest")),
      quickAction("findings", t("overview.actionFindings"), t("overview.actionFindingsDesc"), `${modSymbol}4`, () => ctx.go("Findings")),
      quickAction("traceview", t("overview.actionTrace"), t("overview.actionTraceDesc"), `${modSymbol}6`, () => ctx.go("Trace viewer")),
      quickAction("ask", t("overview.actionAsk"), t("overview.actionAskDesc"), `${modSymbol}7`, () => ctx.go("Ask")),
    ),
  );

  clear(
    body,
    h(
      "div",
      { class: "page-header" },
      h("div", { class: "page-header-text" }, h("h1", {}, p.name), h("p", { class: "page-subtitle mono" }, p.mode === "local" && p.checkout ? p.checkout : p.url)),
      h("button", { type: "button", class: "secondary btn-sm", onclick: () => void load() }, icon("refresh"), t("common.refresh")),
    ),
    errSlot,
    kpiSlot,
    quickActions,
    workflowSlot,
  );

  async function load(): Promise<boolean> {
    clear(errSlot);
    try {
      const [f, wf, linkRes] = await Promise.all([
        api(p.id, "GET", `/v1/projects/${p.id}/inconsistencies`, { limit: "1" }),
        latestDetail(p.id),
        cypher(p.id, "MATCH (l:TraceLink {projectId: $projectId, active: true}) RETURN l.status AS status, count(l) AS count", {}, 10).catch(() => null),
      ]);
      const counts: Record<string, number> = f.counts ?? {};
      const total = totalFindings(counts);
      const wfProg = wf ? workflowProgress(wf) : null;

      let confirmedLinks = 0;
      let candidateLinks = 0;
      let totalLinks = 0;
      if (linkRes?.rows) {
        for (const row of linkRes.rows) {
          const st = String(row[0] ?? "");
          const cnt = Number(row[1] ?? 0);
          if (!Number.isNaN(cnt)) {
            if (st === "confirmed") confirmedLinks += cnt;
            else if (st === "candidate") candidateLinks += cnt;
            if (st !== "rejected") totalLinks += cnt;
          }
        }
      }

      clear(
        kpiSlot,
        h(
          "div",
          { class: "kpi-grid" },
          h(
            "button",
            { type: "button", class: "kpi-card", onclick: () => ctx.go("Findings") },
            h("div", { class: "kpi-card-head" }, h("span", { class: "kpi-label" }, t("overview.kpiFindings")), icon("arrow-right")),
            h("span", { class: "kpi-value" }, formatNumber(total)),
            h("span", { class: "kpi-sub" }, formatSeverityBreakdown(counts)),
          ),
          h(
            "button",
            { type: "button", class: "kpi-card", onclick: () => ctx.go("Trace links") },
            h("div", { class: "kpi-card-head" }, h("span", { class: "kpi-label" }, t("overview.kpiLinks")), icon("arrow-right")),
            h("span", { class: "kpi-value" }, formatNumber(totalLinks)),
            h("span", { class: "kpi-sub" }, totalLinks > 0 ? t("overview.linksBreakdown", { confirmed: formatNumber(confirmedLinks), candidate: formatNumber(candidateLinks) }) : t("overview.noLinksYet")),
          ),
          h(
            "button",
            { type: "button", class: "kpi-card", onclick: () => ctx.go("Workflows") },
            h("div", { class: "kpi-card-head" }, h("span", { class: "kpi-label" }, t("overview.kpiWorkflow")), icon("arrow-right")),
            h("div", { class: "row" }, wf ? badge(workflowStatusLabel(String(wf.status)), wfBadgeVariant(String(wf.status))) : h("span", { class: "kpi-value" }, "—")),
            h("span", { class: "kpi-sub mono" }, wf && wfProg ? `${wf.id} · ${t("workflows.stepsCount", { done: wfProg.done, total: wfProg.total })}` : t("overview.noWorkflowYet")),
          ),
        ),
      );

      clear(
        workflowSlot,
        h(
          "section",
          { class: "card stack" },
          h("div", { class: "row-between" }, h("h3", {}, t("overview.latest")), h("button", { type: "button", class: "ghost btn-sm", onclick: () => ctx.go("Workflows") }, t("tab.workflows"))),
          wf ? renderWorkflow(wf) : h("p", { class: "muted" }, t("overview.none")),
        ),
      );

      return !!wf && workflowActive(wf.status);
    } catch (e) {
      showError(errSlot, e, () => void load());
      return false;
    }
  }

  return autoRefresh(load);
}
