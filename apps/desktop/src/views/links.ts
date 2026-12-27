import { formatNumber, Key, t } from "../i18n";
import { api, Ctx, cypher } from "../api";
import { reviewable } from "../logic";
import { badge, BadgeVariant, bindSlashFocus, clear, emptyState, fmt, h, icon, select, showError, table, toast } from "./dom";

const APPROACHES_QUERY = "MATCH (l:TraceLink {projectId: $projectId, active: true}) RETURN DISTINCT l.approach AS approach ORDER BY approach";

const LINK_STATUSES = ["candidate", "confirmed", "rejected"] as const;
const STEP = 200;
const MAX = 1000;

function linkBadgeVariant(status: string): BadgeVariant {
  if (status === "confirmed") return "ok";
  if (status === "rejected") return "bad";
  if (status === "candidate") return "info";
  return "neutral";
}

function linkStatusLabel(status: string): string {
  if (status === "confirmed" || status === "rejected" || status === "candidate") {
    return t(`common.${status}` as Key);
  }
  return status;
}

function formatConfidence(raw: unknown): string {
  if (raw === null || raw === undefined || raw === "") return "—";
  const n = Number(raw);
  return Number.isNaN(n) ? "—" : n.toFixed(2);
}

export async function renderLinks(root: HTMLElement, ctx: Ctx): Promise<() => void> {
  const id = ctx.project.id;
  const status = select([
    ["", t("links.allStatuses")],
    ...LINK_STATUSES.map((s): [string, string] => [s, t(`common.${s}` as Key)]),
  ], "");
  status.setAttribute("aria-label", t("common.status"));

  const approach = select([["", t("links.allApproaches")]], "");
  approach.setAttribute("aria-label", t("common.approach"));

  const quickSearch = h("input", {
    type: "search",
    class: "filter-toolbar-search",
    placeholder: t("links.searchPlaceholder"),
    "aria-label": t("links.searchPlaceholder"),
  });
  const countSlot = h("span", { class: "filter-toolbar-count" });

  const list = h("div", { class: "stack" });
  const more = h("div", {});
  const msg = h("div", {});
  let limit = STEP;
  let allRows: unknown[][] = [];

  const apply = () => { limit = STEP; void load(); };
  status.addEventListener("change", apply);
  approach.addEventListener("change", apply);
  quickSearch.addEventListener("input", () => drawTable());
  const unbindSlash = bindSlashFocus(quickSearch);

  const filterBar = h(
    "div",
    { class: "filter-toolbar" },
    status,
    approach,
    quickSearch,
    countSlot,
  );

  clear(
    root,
    h(
      "div",
      { class: "page-header" },
      h("div", { class: "page-header-text" }, h("h1", {}, t("links.title")), h("p", { class: "page-subtitle" }, t("links.subtitle"))),
      h("button", { type: "button", class: "secondary btn-sm", onclick: () => void load() }, icon("refresh"), t("common.refresh")),
    ),
    filterBar,
    msg,
    list,
    more,
  );

  void cypher(id, APPROACHES_QUERY).then((res) => {
    const names = res.rows.map((row) => String(row[0] ?? "")).filter(Boolean);
    const cur = approach.value;
    clear(approach, h("option", { value: "" }, t("links.allApproaches")), ...names.map((a) => h("option", { value: a }, a)));
    approach.value = cur;
  }).catch(() => undefined);

  function reviewCell(linkId: string, approachVal: string): HTMLElement {
    if (!reviewable(approachVal)) {
      return badge(t("links.notReviewable"), "neutral");
    }
    const container = h("div", { class: "stack-sm" });
    const inlineArea = h("div", {});
    const rowErr = h("div", {});
    let rejectOpen = false;

    const confirmBtn = h("button", {
      type: "button",
      class: "secondary btn-sm",
      onclick: async () => {
        clear(rowErr);
        confirmBtn.disabled = true;
        try {
          await api(id, "POST", `/v1/projects/${id}/links/${linkId}/review`, undefined, { status: "confirmed" });
          toast(t("links.updated"), "ok");
          await load();
        } catch (e) {
          confirmBtn.disabled = false;
          showError(rowErr, e);
        }
      },
    }, icon("check"), t("links.confirm"));

    const toggleReject = () => {
      rejectOpen = !rejectOpen;
      clear(rowErr);
      if (!rejectOpen) { clear(inlineArea); return; }
      const input = h("input", { type: "text", placeholder: t("links.reasonPlaceholder") });
      const submitBtn = h("button", { type: "submit", class: "danger-outline btn-sm" }, t("links.confirmReject"));
      const form = h(
        "form",
        {
          class: "reject-inline",
          onsubmit: async (ev: Event) => {
            ev.preventDefault();
            clear(rowErr);
            const why = input.value.trim();
            if (!why) {
              showError(rowErr, t("links.reasonNeeded"));
              input.focus();
              return;
            }
            submitBtn.disabled = true;
            try {
              await api(id, "POST", `/v1/projects/${id}/links/${linkId}/review`, undefined, { status: "rejected", reason: why });
              toast(t("links.updated"), "ok");
              await load();
            } catch (e) {
              submitBtn.disabled = false;
              showError(rowErr, e);
            }
          },
        },
        input,
        submitBtn,
        h("button", { type: "button", class: "ghost btn-sm", onclick: toggleReject }, t("links.cancelReject")),
      );
      clear(inlineArea, form);
      input.focus();
    };

    const rejectBtn = h("button", { type: "button", class: "ghost btn-sm", onclick: toggleReject }, icon("x"), t("links.reject"));
    container.append(h("div", { class: "row" }, confirmBtn, rejectBtn), inlineArea, rowErr);
    return container;
  }

  function drawTable(): void {
    const q = quickSearch.value.trim().toLowerCase();
    const visible = q
      ? allRows.filter((row) => `${fmt(row[1])} ${fmt(row[2])} ${fmt(row[3])} ${fmt(row[5])} ${fmt(row[6])}`.toLowerCase().includes(q))
      : allRows;
    const countText = q
      ? t("links.countFiltered", { shown: formatNumber(visible.length), total: formatNumber(allRows.length) })
      : allRows.length === 1
        ? t("links.countOne")
        : t("links.countMany", { n: formatNumber(allRows.length) });
    clear(countSlot, badge(countText, "neutral"));

    clear(
      list,
      visible.length
        ? table(
          [t("common.status"), t("common.approach"), t("links.colType"), t("links.colConf"), t("links.colSource"), t("links.colTarget"), t("links.colActions")],
          visible.map((row) => [
            badge(linkStatusLabel(fmt(row[1])), linkBadgeVariant(fmt(row[1]))),
            h("span", { class: "mono nowrap" }, fmt(row[2])),
            h("span", { class: "mono muted nowrap" }, fmt(row[3])),
            h("span", { class: "tabular" }, formatConfidence(row[4])),
            fmt(row[5]),
            fmt(row[6]),
            reviewCell(String(row[0]), String(row[2] ?? "")),
          ]),
        )
        : emptyState("links", t("links.emptyTitle"), t("links.emptyDesc")),
    );
  }

  async function load(): Promise<void> {
    clear(msg);
    const where = ["l.active = true"];
    const params: Record<string, unknown> = {};
    if (status.value) { where.push("l.status = $status"); params.status = status.value; }
    if (approach.value.trim()) { where.push("l.approach = $approach"); params.approach = approach.value.trim(); }
    try {
      const r = await cypher(
        id,
        `MATCH (l:TraceLink {projectId: $projectId})-[:SOURCE]->(s:Element {projectId: $projectId}) MATCH (l)-[:TARGET]->(t:Element {projectId: $projectId}) WHERE ${where.join(" AND ")} RETURN l.id AS id, l.status AS status, l.approach AS approach, l.linkType AS linkType, l.confidence AS confidence, s.name AS source, t.name AS target ORDER BY l.confidence DESC, l.id`,
        params,
        limit,
      );
      allRows = r.rows;
      drawTable();
      clear(
        more,
        r.truncated && limit < MAX
          ? h("button", { type: "button", class: "secondary", onclick: () => { limit = Math.min(limit + STEP, MAX); void load(); } }, t("common.loadMore"))
          : r.truncated
            ? h("p", { class: "muted" }, t("links.truncated", { max: MAX }))
            : null,
      );
    } catch (e) {
      allRows = [];
      clear(list, more, countSlot);
      showError(list, e, () => void load());
    }
  }

  await load();
  return () => unbindSlash();
}
