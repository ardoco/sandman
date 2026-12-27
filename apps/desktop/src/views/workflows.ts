import { Key, t } from "../i18n";
import { api, Ctx } from "../api";
import { latestWorkflow, workflowActive, workflowProgress } from "../logic";
import { autoRefresh, badge, BadgeVariant, clear, emptyState, field, h, icon, select, showError, table } from "./dom";

const KNOWN_STATUSES = new Set(["SUCCEEDED", "RUNNING", "PENDING", "FAILED", "BLOCKED", "CANCELED"]);

export function workflowStatusLabel(status: string): string {
  return KNOWN_STATUSES.has(status) ? t(`workflows.status.${status}` as Key) : status;
}

function wfBadgeVariant(status: string): BadgeVariant {
  if (status === "SUCCEEDED") return "ok";
  if (status === "RUNNING" || status === "PENDING") return "info";
  if (status === "FAILED" || status === "BLOCKED") return "bad";
  return "neutral";
}

function formatAttempts(n: number): string {
  return n === 1 ? t("workflows.attemptsOne") : t("workflows.attemptsMany", { n });
}

export function renderWorkflow(wf: any): HTMLElement {
  const p = workflowProgress(wf);
  const st = String(wf.status ?? "");
  const isActive = workflowActive(st);
  return h(
    "div",
    { class: "stack-sm" },
    h(
      "div",
      { class: "row-between" },
      h("div", { class: "row" }, h("strong", { class: "mono" }, String(wf.id ?? "")), badge(workflowStatusLabel(st), wfBadgeVariant(st))),
      h("span", { class: "muted tabular" }, t("workflows.stepsCount", { done: p.done, total: p.total })),
    ),
    h("progress", { max: "100", value: String(p.percent) }),
    isActive ? h("small", { class: "muted" }, p.label) : null,
    (wf.steps ?? []).length
      ? h(
        "div",
        { class: "workflow-steps" },
        ...(wf.steps ?? []).map((s: any) =>
          h(
            "div",
            { class: "workflow-step" },
            h("div", { class: "row" }, badge(workflowStatusLabel(String(s.status)), wfBadgeVariant(String(s.status))), h("strong", {}, String(s.skill)), h("span", { class: "muted" }, `(${s.agent})`)),
            h("small", { class: "muted tabular" }, formatAttempts(Number(s.attempts ?? 0))),
          ),
        ),
      )
      : null,
  );
}

export async function latestDetail(projectId: string): Promise<any | undefined> {
  const list = await api(projectId, "GET", `/v1/projects/${projectId}/workflows`, { limit: "20" });
  const wf = latestWorkflow<any>(list.items);
  return wf ? api(projectId, "GET", `/v1/workflows/${wf.id}`) : undefined;
}

const WORKFLOW_TYPES: [string, Key][] = [
  ["full", "workflows.typeFull"],
  ["extract", "workflows.typeExtract"],
  ["tlr", "workflows.typeTlr"],
  ["detect", "workflows.typeDetect"],
];

export async function renderWorkflows(root: HTMLElement, ctx: Ctx): Promise<() => void> {
  const id = ctx.project.id;
  const detail = h("div", {});
  const body = h("div", { class: "stack" });
  const more = h("div", {});
  const type = select(WORKFLOW_TYPES.map(([v, k]) => [v, t(k)]), "full");
  const msg = h("div", {});
  let items: any[] = [];
  let cursor: string | undefined;
  let selected: string | undefined;
  let pages = 1;

  const runBtn = h("button", {
    type: "button",
    onclick: async () => {
      clear(msg);
      runBtn.disabled = true;
      try {
        const wf = await api(id, "POST", `/v1/projects/${id}/workflows`, undefined, { type: type.value });
        selected = wf.id;
        refresh.kick();
      } catch (e) { showError(msg, e); }
      runBtn.disabled = false;
    },
  }, icon("play"), t("workflows.run"));

  const triggerCard = h(
    "div",
    { class: "card row-end" },
    field(t("workflows.typeLabel"), type),
    runBtn,
  );

  clear(
    root,
    h(
      "div",
      { class: "page-header" },
      h("div", { class: "page-header-text" }, h("h1", {}, t("workflows.title")), h("p", { class: "page-subtitle" }, t("workflows.subtitle"))),
      h("button", { type: "button", class: "secondary btn-sm", onclick: () => refresh.kick() }, icon("refresh"), t("common.refresh")),
    ),
    triggerCard,
    msg,
    h("div", { class: "master-detail" }, h("div", { class: "stack" }, body, more), detail),
  );

  async function load(): Promise<boolean> {
    try {
      let list = await api(id, "GET", `/v1/projects/${id}/workflows`, { limit: "20" });
      items = list.items;
      cursor = list.nextCursor;
      for (let n = 1; n < pages && cursor; n++) {
        list = await api(id, "GET", `/v1/projects/${id}/workflows`, { limit: "20", cursor });
        items = [...items, ...list.items];
        cursor = list.nextCursor;
      }
      if (!selected && items.length) selected = items[0].id;
      draw();
      const current = selected ? items.find((w) => w.id === selected) : undefined;
      if (selected) {
        const wf = await api(id, "GET", `/v1/workflows/${selected}`);
        clear(detail, h("div", { class: "inspector-panel" }, h("h3", {}, t("workflows.stepsTitle")), renderWorkflow(wf)));
      } else {
        clear(detail, h("div", { class: "inspector-panel muted" }, t("workflows.selectHint")));
      }
      return items.some((w) => workflowActive(w.status)) || (!!current && workflowActive(current.status));
    } catch (e) {
      clear(body, more);
      showError(body, e, () => refresh.kick());
      return false;
    }
  }

  function draw(): void {
    const selIdx = items.findIndex((w) => w.id === selected);
    clear(
      body,
      items.length
        ? table(
          [t("workflows.colId"), t("common.status"), t("workflows.colTrigger"), t("workflows.colCreated")],
          items.map((w) => [
            h("span", { class: "mono" }, String(w.id ?? "")),
            badge(workflowStatusLabel(String(w.status ?? "")), wfBadgeVariant(String(w.status ?? ""))),
            String(w.trigger?.kind ?? "—"),
            h("span", { class: "muted tabular" }, String(w.createdAt ?? "")),
          ]),
          (i) => { selected = items[i].id; refresh.kick(); },
          selIdx,
        )
        : emptyState("workflows", t("workflows.emptyTitle"), t("workflows.emptyDesc")),
    );
    clear(
      more,
      cursor
        ? h("button", {
          type: "button",
          class: "secondary",
          onclick: async () => {
            const next = await api(id, "GET", `/v1/projects/${id}/workflows`, { limit: "20", cursor }).catch((e) => { showError(msg, e); return undefined; });
            if (!next) return;
            items = [...items, ...next.items];
            cursor = next.nextCursor;
            pages += 1;
            draw();
          },
        }, t("common.loadMore"))
        : null,
    );
  }

  const refresh = autoRefresh(load);
  return refresh;
}
