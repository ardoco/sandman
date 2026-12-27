import { formatNumber, Key, t } from "../i18n";
import { api, ApiError, Ctx } from "../api";
import { needsCause } from "../logic";
import { badge, BadgeVariant, bindSlashFocus, clear, collapsible, emptyState, field, fmt, h, icon, jsonView, select, showError, table } from "./dom";

const STATUS_OPTIONS: [string, Key][] = [
  ["OPEN,REOPENED", "findings.openAndReopened"],
  ["", "findings.allStatuses"],
  ["OPEN", "findings.status.OPEN"],
  ["REOPENED", "findings.status.REOPENED"],
  ["DEFERRED", "findings.status.DEFERRED"],
  ["ACCEPTED", "findings.status.ACCEPTED"],
  ["REJECTED", "findings.status.REJECTED"],
  ["RESOLVED", "findings.status.RESOLVED"],
];

const SEVERITY_OPTIONS: [string, Key][] = [
  ["", "common.any"],
  ["error", "findings.severity.error"],
  ["warning", "findings.severity.warning"],
  ["info", "findings.severity.info"],
];

const CAUSES = ["artifact-inconsistency", "extraction-error", "link-error", "detector-error", "planned-change", "intentional"] as const;
const PAGE = "100";

function severityVariant(sev: string): BadgeVariant {
  const s = sev.toLowerCase();
  if (s === "error") return "bad";
  if (s === "warning") return "warn";
  if (s === "info") return "info";
  return "neutral";
}

function statusVariant(st: string): BadgeVariant {
  if (st === "REOPENED") return "info";
  if (st === "RESOLVED" || st === "ACCEPTED") return "ok";
  return "neutral";
}

function severityLabel(sev: string): string {
  const k = `findings.severity.${sev.toLowerCase()}` as Key;
  return ["error", "warning", "info"].includes(sev.toLowerCase()) ? t(k) : sev;
}

function statusLabel(st: string): string {
  const valid = ["OPEN", "REOPENED", "ACCEPTED", "REJECTED", "DEFERRED", "RESOLVED"];
  return valid.includes(st) ? t(`findings.status.${st}` as Key) : st;
}

function transitionLabel(to: string): string {
  const valid = ["OPEN", "REOPENED", "ACCEPTED", "REJECTED", "DEFERRED", "RESOLVED"];
  return valid.includes(to) ? t(`findings.transition.${to}` as Key) : to;
}

export async function renderFindings(root: HTMLElement, ctx: Ctx): Promise<() => void> {
  const id = ctx.project.id;
  const status = select(STATUS_OPTIONS.map(([v, k]) => [v, t(k)]), "OPEN,REOPENED");
  status.setAttribute("aria-label", t("common.status"));
  const severity = select(SEVERITY_OPTIONS.map(([v, k]) => [v, t(k)]), "");
  severity.setAttribute("aria-label", t("common.severity"));
  const quickSearch = h("input", {
    type: "search",
    class: "filter-toolbar-search",
    placeholder: t("findings.searchPlaceholder"),
    "aria-label": t("findings.searchPlaceholder"),
  });
  const countSlot = h("span", { class: "filter-toolbar-count" });

  const list = h("div", { class: "stack" });
  const more = h("div", {});
  const inspector = h("aside", { class: "inspector-panel inspector-split" });

  let items: any[] = [];
  let cursor: string | undefined;
  let selectedId: string | undefined;

  const filterBar = h(
    "div",
    { class: "filter-toolbar" },
    status,
    severity,
    quickSearch,
    countSlot,
  );

  status.addEventListener("change", () => void load(true));
  severity.addEventListener("change", () => void load(true));
  quickSearch.addEventListener("input", () => renderTable());
  const unbindSlash = bindSlashFocus(quickSearch);

  clear(
    root,
    h(
      "div",
      { class: "page-header" },
      h("div", { class: "page-header-text" }, h("h1", {}, t("findings.title")), h("p", { class: "page-subtitle" }, t("findings.subtitle"))),
      h("button", { type: "button", class: "secondary btn-sm", onclick: () => void load(true) }, icon("refresh"), t("common.refresh")),
    ),
    filterBar,
    h("div", { class: "master-detail" }, h("div", { class: "stack" }, list, more), inspector),
  );

  function renderInspectorEmpty(): void {
    clear(inspector, h("div", { class: "inspector-body" }, emptyState("findings", t("findings.selectPrompt"), t("findings.selectPromptDesc"))));
  }

  function filteredItems(): any[] {
    const q = quickSearch.value.trim().toLowerCase();
    if (!q) return items;
    return items.filter((i) =>
      `${fmt(i.title)} ${fmt(i.type)} ${fmt(i.severity)} ${fmt(i.status)}`.toLowerCase().includes(q),
    );
  }

  function renderTable(): void {
    const visible = filteredItems();
    const q = quickSearch.value.trim();
    const countText = q
      ? t("findings.countFiltered", { shown: formatNumber(visible.length), total: formatNumber(items.length) })
      : items.length === 1
        ? t("findings.countOne")
        : t("findings.countMany", { n: formatNumber(items.length) });
    clear(countSlot, badge(countText, "neutral"));

    if (!visible.length) {
      clear(list, emptyState("findings", t("findings.none"), t("findings.noneDesc")));
      return;
    }
    const selIdx = visible.findIndex((i) => i.id === selectedId);
    clear(
      list,
      table(
        [t("common.severity"), t("common.status"), t("common.type"), t("common.title")],
        visible.map((i) => [
          badge(severityLabel(String(i.severity)), severityVariant(String(i.severity))),
          badge(statusLabel(String(i.status)), statusVariant(String(i.status))),
          h("span", { class: "mono muted nowrap" }, fmt(i.type)),
          h("strong", {}, fmt(i.title)),
        ]),
        (n) => {
          selectedId = visible[n].id;
          renderTable();
          void show(selectedId!);
        },
        selIdx,
      ),
    );
  }

  async function load(reset: boolean): Promise<void> {
    try {
      const r = await api(id, "GET", `/v1/projects/${id}/inconsistencies`, {
        status: status.value,
        severity: severity.value,
        limit: PAGE,
        cursor: reset ? undefined : cursor,
      });
      items = reset ? r.items : [...items, ...r.items];
      cursor = r.nextCursor;
      if (reset) {
        if (selectedId && !items.some((i) => i.id === selectedId)) selectedId = undefined;
        if (!selectedId && items.length) selectedId = items[0].id;
      }
      renderTable();
      clear(more, cursor ? h("button", { type: "button", class: "secondary", onclick: () => void load(false) }, t("common.loadMore")) : null);
      if (selectedId) void show(selectedId);
      else renderInspectorEmpty();
    } catch (e) {
      clear(list, more);
      showError(list, e, () => void load(true));
    }
  }

  async function show(fid: string): Promise<void> {
    clear(inspector, h("div", { class: "inspector-body" }, h("p", { class: "muted" }, t("findings.loading"))));
    try {
      const d = await api(id, "GET", `/v1/inconsistencies/${fid}`);
      const reason = h("input", { type: "text", class: "flex-1", placeholder: t("findings.reasonPlaceholder") });
      const cause = select(CAUSES.map((c): [string, string] => [c, t(`findings.cause.${c}` as Key)]), CAUSES[0]);
      const msg = h("div", {});

      const buttons = (d.allowedTransitions as string[]).map((to) => h("button", {
        type: "button",
        class: to === "RESOLVED" || to === "ACCEPTED" ? "btn-sm" : "secondary btn-sm",
        onclick: async () => {
          clear(msg);
          if (needsCause(to) && !reason.value.trim()) {
            showError(msg, t("findings.reasonRequired", { to: transitionLabel(to) }));
            reason.focus();
            return;
          }
          try {
            await api(id, "POST", `/v1/inconsistencies/${fid}/transitions`, undefined, {
              to,
              expectedStatus: d.status,
              reason: reason.value.trim() || undefined,
              cause: needsCause(to) ? cause.value : undefined,
            });
            await load(true);
            await show(fid);
          } catch (e) {
            showError(msg, e, e instanceof ApiError && e.status === 409 ? () => void show(fid) : undefined);
          }
        },
      }, transitionLabel(to)));

      const involvedEls = (d.involved ?? []).map((v: any) => {
        const loc = v.element ? `${v.element.artifactPath ?? ""}${v.element.startLine ? `:${v.element.startLine}` : ""}` : "";
        return h(
          "div",
          { class: "involved-item stack-sm" },
          h("div", { class: "row-between" }, h("strong", {}, fmt(v.element?.name ?? v.traceLink?.id)), badge(fmt(v.role), "neutral")),
          loc ? h("div", { class: "involved-path", title: loc }, loc) : null,
          v.element?.excerpt ? h("pre", {}, String(v.element.excerpt)) : null,
        );
      });

      const bodyEl = h(
        "div",
        { class: "inspector-body" },
        h(
          "div",
          { class: "stack-sm" },
          h(
            "div",
            { class: "row" },
            badge(severityLabel(String(d.severity)), severityVariant(String(d.severity))),
            badge(statusLabel(String(d.status)), statusVariant(String(d.status))),
            h("span", { class: "muted mono" }, `${fmt(d.type)} · ${fmt(d.detector)}`),
          ),
          h("h3", {}, fmt(d.title)),
          d.description ? h("p", {}, fmt(d.description)) : null,
        ),
        involvedEls.length ? h("div", { class: "stack-sm" }, h("h4", {}, t("findings.involved")), ...involvedEls) : null,
        d.evidence ? collapsible(t("findings.evidence"), jsonView(d.evidence), false) : null,
        d.history?.length
          ? collapsible(
            t("findings.history", { n: d.history.length }),
            d.history.map((e: any) =>
              h("div", { class: "muted" }, `${e.at} · ${e.actor}: ${fmt(e.from) || "—"} → ${e.to}${e.cause ? ` [${e.cause}]` : ""}${e.reason ? ` — ${e.reason}` : ""}`),
            ),
            false,
          )
          : null,
      );

      const footerEl = buttons.length
        ? h(
          "div",
          { class: "inspector-footer" },
          h("h4", {}, t("findings.actions")),
          field(t("findings.causeLabel"), cause),
          field(t("common.reason"), reason),
          h("div", { class: "row" }, ...buttons),
          msg,
        )
        : null;

      clear(inspector, bodyEl, footerEl);
    } catch (e) {
      const errWrap = h("div", { class: "inspector-body" });
      showError(errWrap, e, () => void show(fid));
      clear(inspector, errWrap);
    }
  }

  await load(true);
  return () => unbindSlash();
}
