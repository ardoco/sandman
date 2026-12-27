import { formatNumber, t } from "../i18n";
import { api, cmd, Ctx, hasToken, saveToken, StackState } from "../api";
import { stackLabel, totalFindings, workflowActive, workflowProgress } from "../logic";
import { autoRefresh, badge, BadgeVariant, clear, h, icon, IconName, showError, toast } from "./dom";
import { latestDetail, renderWorkflow } from "./workflows";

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

function quickAction(ic: IconName, title: string, desc: string, onclick: () => void): HTMLButtonElement {
  return h(
    "button",
    { type: "button", class: "action-card", onclick },
    h("div", { class: "action-card-icon" }, icon(ic)),
    h("div", { class: "action-card-text" }, h("span", { class: "action-card-title" }, title), h("span", { class: "action-card-desc" }, desc)),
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

  const quickActions = h(
    "section",
    { class: "stack" },
    h("h2", {}, t("overview.quickActions")),
    h(
      "div",
      { class: "action-grid" },
      quickAction("ingest", t("overview.actionIngest"), t("overview.actionIngestDesc"), () => ctx.go("Ingest")),
      quickAction("findings", t("overview.actionFindings"), t("overview.actionFindingsDesc"), () => ctx.go("Findings")),
      quickAction("traceview", t("overview.actionTrace"), t("overview.actionTraceDesc"), () => ctx.go("Trace viewer")),
      quickAction("ask", t("overview.actionAsk"), t("overview.actionAskDesc"), () => ctx.go("Ask")),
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
      const f = await api(p.id, "GET", `/v1/projects/${p.id}/inconsistencies`, { limit: "1" });
      const counts: Record<string, number> = f.counts ?? {};
      const total = totalFindings(counts);
      const critical = (counts.error ?? 0) + (counts.warning ?? 0);
      const wf = await latestDetail(p.id);
      const wfProg = wf ? workflowProgress(wf) : null;

      clear(
        kpiSlot,
        h(
          "div",
          { class: "kpi-grid" },
          h(
            "div",
            { class: "kpi-card" },
            h("span", { class: "kpi-label" }, t("overview.kpiFindings")),
            h("span", { class: "kpi-value" }, formatNumber(total)),
            h("span", { class: "kpi-sub" }, total === 0 ? t("overview.allClear") : Object.entries(counts).map(([k, v]) => `${k}: ${v}`).join(" · ")),
          ),
          h(
            "div",
            { class: "kpi-card" },
            h("span", { class: "kpi-label" }, t("overview.kpiCritical")),
            h("span", { class: "kpi-value" }, formatNumber(critical)),
            h("span", { class: "kpi-sub" }, critical > 0 ? badge(t("overview.openCount", { n: formatNumber(critical) }), counts.error ? "bad" : "warn") : badge(t("overview.allClear"), "ok")),
          ),
          h(
            "div",
            { class: "kpi-card" },
            h("span", { class: "kpi-label" }, t("overview.kpiWorkflow")),
            h("div", { class: "row" }, wf ? badge(wf.status, wfBadgeVariant(wf.status)) : h("span", { class: "kpi-value" }, "—")),
            h("span", { class: "kpi-sub" }, wf && wfProg ? t("workflows.line", { id: wf.id, status: wf.status, done: wfProg.done, total: wfProg.total }) : t("overview.noWorkflowYet")),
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
