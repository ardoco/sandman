import { formatNumber, Key, t } from "../i18n";
import cytoscape from "cytoscape";
import { api, Ctx } from "../api";
import { columnLabel, columnOf, columnsLayout, COLUMNS, filterLinks, findingOpen, reviewable, worstSeverity } from "../logic";
import { badge, BadgeVariant, bindSlashFocus, clear, emptyState, h, icon, showError, toast } from "./dom";

interface El { id: string; label: string; name?: string; excerpt?: string; parentId?: string | null; artifactId?: string; artifactPath?: string; inferred?: boolean }
interface Link { id: string; sourceId: string; targetId: string; linkType?: string; approach?: string; confidence?: number; status: string; reviewedBy?: string; rationale?: string; reviewReason?: string }
interface Finding { id: string; title: string; severity: string; status: string; type?: string; description?: string; evidence?: unknown; role?: string; involved: { id: string; role?: string }[] }
interface View { elements: El[]; links: Link[]; findings: Finding[]; truncated: boolean }
interface Detail { element: Record<string, unknown>; links: Link[]; findings: Finding[]; neighbours: { relation: string; direction: string; id: string; name?: string; label?: string }[] }

const STATUSES = ["confirmed", "candidate", "rejected"] as const;
const AUTO_LINKED_ONLY = 1000;
const LAYER_VARS = ["--layer-req", "--layer-doc", "--layer-arch", "--layer-code", "--layer-test"] as const;
const LAYER_BG_VARS = ["--layer-req-bg", "--layer-doc-bg", "--layer-arch-bg", "--layer-code-bg", "--layer-test-bg"] as const;

function cssVar(name: string, fallback: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

function severityBadge(sev: string): BadgeVariant {
  const s = sev.toLowerCase();
  if (s === "error") return "bad";
  if (s === "warning") return "warn";
  if (s === "info") return "info";
  return "neutral";
}

export async function renderTraceView(root: HTMLElement, ctx: Ctx): Promise<() => void> {
  const id = ctx.project.id;
  const base = `/v1/projects/${id}/trace-view`;

  const layerColors = () => LAYER_VARS.map((v, i) => cssVar(v, ["#2563eb", "#0284c7", "#7c3aed", "#d97706", "#059669"][i]));
  const layerBgColors = () => LAYER_BG_VARS.map((v, i) => cssVar(v, ["#eff6ff", "#f0f9ff", "#f5f3ff", "#fffbeb", "#ecfdf5"][i]));
  const sevColors = (): Record<string, string> => ({
    error: cssVar("--bad", "#b91c1c"),
    warning: cssVar("--warn", "#b45309"),
    info: cssVar("--info", "#0369a1"),
  });

  const msg = h("div", {});
  const box = h("div", { class: "graph-canvas" });
  const colHeaders = h("div", { class: "tv-col-headers" });
  const emptyOverlay = h("div", {});
  const statsSlot = h("span", {});

  const sideTitle = h("h4", {}, t("traceview.select"));
  const sideBody = h("div", { class: "tv-side-body" }, h("p", { class: "muted" }, t("traceview.select")));
  const closeSide = () => {
    if (side.hidden) return;
    side.hidden = true;
    cy.elements().removeClass("faded");
    cy.resize();
  };
  const sideClose = h("button", {
    type: "button",
    class: "ghost icon-btn",
    "aria-label": t("traceview.closeInspector"),
    title: t("traceview.closeInspector"),
    onclick: closeSide,
  }, icon("x"));
  const side = h(
    "aside",
    { class: "tv-side", hidden: true },
    h("div", { class: "tv-side-head" }, sideTitle, sideClose),
    sideBody,
  );

  // Filter controls (tucked inside collapsible filter panel)
  const cols = COLUMNS.map(() => h("input", { type: "checkbox", checked: true, onchange: () => { updateFilterCount(); draw(); } }));
  const stat = STATUSES.map((s) => h("input", { type: "checkbox", checked: s !== "rejected", onchange: () => { updateFilterCount(); draw(); } }));
  const approachList = h("div", { class: "stack-sm" });
  const approachBoxes = new Map<string, HTMLInputElement>();
  const conf = h("input", { type: "number", min: 0, max: 1, step: 0.1, value: "0", onchange: () => { updateFilterCount(); draw(); } });
  const openOnly = h("input", { type: "checkbox", checked: true, onchange: () => { updateFilterCount(); draw(); } });
  const onlyLinked = h("input", { type: "checkbox", onchange: () => { updateFilterCount(); draw(); } });
  const search = h("input", {
    type: "search",
    class: "canvas-search",
    placeholder: t("traceview.search"),
    "aria-label": t("traceview.search"),
    oninput: () => mark(true),
  });

  const filterBtn = h("button", { type: "button", class: "secondary btn-sm", "aria-expanded": "false" }, icon("filter"), t("traceview.filters"));
  const legendBtn = h("button", { type: "button", class: "secondary btn-sm", "aria-pressed": "false" }, icon("layers"), t("traceview.legend"));

  const filterPanel = h(
    "div",
    { class: "filter-panel", hidden: true },
    h(
      "div",
      { class: "filter-group" },
      h("span", { class: "filter-group-title" }, t("traceview.layersLabel")),
      ...COLUMNS.map((_, i) => {
        const sw = h("span", { class: "dist-swatch" });
        sw.style.background = `var(${LAYER_VARS[i]})`;
        return h("label", { class: "check-row" }, cols[i], sw, h("span", {}, columnLabel(i)));
      }),
    ),
    h(
      "div",
      { class: "filter-group" },
      h("span", { class: "filter-group-title" }, t("traceview.statusLabel")),
      ...STATUSES.map((s, i) => h("label", { class: "check-row" }, stat[i], h("span", {}, t(`common.${s}` as Key)))),
    ),
    h(
      "div",
      { class: "filter-group" },
      h("span", { class: "filter-group-title" }, t("common.approach")),
      approachList,
    ),
    h(
      "div",
      { class: "filter-group" },
      h("span", { class: "filter-group-title" }, t("traceview.optionsLabel")),
      h("label", { class: "field" }, h("span", {}, t("traceview.minConf")), conf),
      h("label", { class: "check-row" }, openOnly, h("span", {}, t("traceview.openOnly"))),
      h("label", { class: "check-row" }, onlyLinked, h("span", {}, t("traceview.onlyLinked"))),
    ),
  );

  const legendStrip = h(
    "div",
    { class: "legend-strip", hidden: true },
    h(
      "div",
      { class: "legend-group" },
      h("strong", {}, t("traceview.legendLayers")),
      ...COLUMNS.map((_, i) => {
        const sw = h("span", { class: "dist-swatch" });
        sw.style.background = `var(${LAYER_VARS[i]})`;
        return h("span", { class: "dist-legend-item" }, sw, columnLabel(i));
      }),
    ),
    h(
      "div",
      { class: "legend-group" },
      h("strong", {}, t("traceview.legendEdges")),
      h("span", { class: "dist-legend-item" }, h("span", { class: "legend-line" }), t("traceview.edgeConfirmed")),
      h("span", { class: "dist-legend-item" }, h("span", { class: "legend-line dashed" }), t("traceview.edgeCandidate")),
      h("span", { class: "dist-legend-item" }, h("span", { class: "legend-line dotted" }), t("traceview.edgeRejected")),
    ),
    h(
      "div",
      { class: "legend-group" },
      h("strong", {}, t("traceview.legendSeverity")),
      badge(t("traceview.severityError"), "bad"),
      badge(t("traceview.severityWarning"), "warn"),
      badge(t("traceview.severityInfo"), "info"),
    ),
  );

  filterBtn.onclick = () => {
    const open = Boolean(filterPanel.hidden);
    filterPanel.hidden = !open;
    filterBtn.classList.toggle("active", open);
    filterBtn.setAttribute("aria-expanded", open ? "true" : "false");
    cy.resize();
  };
  legendBtn.onclick = () => {
    const open = Boolean(legendStrip.hidden);
    legendStrip.hidden = !open;
    legendBtn.classList.toggle("active", open);
    legendBtn.setAttribute("aria-pressed", open ? "true" : "false");
    cy.resize();
  };

  function selectedApproaches(): Set<string> {
    const chosen = new Set<string>();
    for (const [name, cb] of approachBoxes) if (cb.checked) chosen.add(name);
    return chosen;
  }

  function updateFilterCount(): void {
    let active = 0;
    if (cols.some((c) => !c.checked)) active++;
    if (!stat[0].checked || !stat[1].checked || stat[2].checked) active++;
    if (selectedApproaches().size > 0) active++;
    if ((Number(conf.value) || 0) > 0) active++;
    if (!openOnly.checked) active++;
    if (onlyLinked.checked) active++;
    clear(filterBtn, icon("filter"), active > 0 ? t("traceview.filtersActive", { n: active }) : t("traceview.filters"));
  }

  const toolbar = h(
    "div",
    { class: "canvas-toolbar" },
    search,
    filterBtn,
    h("button", { type: "button", class: "secondary btn-sm", onclick: () => cy.fit(undefined, 24) }, icon("fit"), t("traceview.fit")),
    h("button", { type: "button", class: "secondary icon-btn", title: t("traceview.zoomIn"), "aria-label": t("traceview.zoomIn"), onclick: () => cy.zoom({ level: cy.zoom() * 1.25, renderedPosition: { x: box.clientWidth / 2, y: box.clientHeight / 2 } }) }, icon("zoom-in")),
    h("button", { type: "button", class: "secondary icon-btn", title: t("traceview.zoomOut"), "aria-label": t("traceview.zoomOut"), onclick: () => cy.zoom({ level: cy.zoom() * 0.8, renderedPosition: { x: box.clientWidth / 2, y: box.clientHeight / 2 } }) }, icon("zoom-out")),
    legendBtn,
    h("div", { class: "canvas-stats-wrap" }, statsSlot, h("small", { class: "muted" }, t("traceview.hint"))),
  );

  const canvasWrap = h("div", { class: "tv-canvas-wrap" }, colHeaders, box);
  clear(root, toolbar, filterPanel, legendStrip, msg, emptyOverlay, h("div", { class: "tv-workspace" }, canvasWrap, side));

  const parentBg = cssVar("--tv-parent-bg", "#f1f5f9");
  const parentFg = cssVar("--tv-parent-fg", "#475569");
  const parentBorder = cssVar("--tv-parent-border", "#cbd5e1");
  const searchHighlight = cssVar("--warn", "#fbbf24");

  const cy = cytoscape({
    container: box,
    style: [
      {
        selector: "node",
        style: {
          shape: "round-rectangle",
          width: 236,
          height: 44,
          label: "data(label)",
          "text-wrap": "wrap",
          "text-max-width": "214px",
          "text-valign": "center",
          "font-size": 10.5,
          "font-family": "Inter, -apple-system, BlinkMacSystemFont, sans-serif",
          "background-color": "data(bg)",
          color: "data(fg)",
          "font-weight": 500,
          "border-width": "data(borderWidth)" as never,
          "border-color": "data(border)",
          "border-style": "data(borderStyle)" as never,
        },
      },
      {
        selector: "node:parent",
        style: {
          label: "data(label)",
          "text-valign": "top",
          "font-size": 9.5,
          "background-opacity": 0.45,
          "background-color": "data(bg)",
          color: "data(fg)",
          "border-width": 1,
          "border-color": "data(border)",
          "border-style": "solid",
        },
      },
      {
        selector: "edge",
        style: {
          "curve-style": "bezier",
          width: "data(width)",
          "line-style": "data(lineStyle)" as never,
          "line-color": "data(color)",
          "target-arrow-color": "data(color)",
          "target-arrow-shape": "triangle",
          "font-size": 8.5,
        },
      },
      { selector: "node:selected", style: { "underlay-color": cssVar("--accent", "#1d4ed8"), "underlay-opacity": 0.22, "underlay-padding": 5 } },
      { selector: "edge:selected, edge.hit", style: { label: "data(approach)" } },
      { selector: ".faded", style: { opacity: 0.14 } },
      { selector: ".search", style: { "underlay-color": searchHighlight, "underlay-opacity": 0.55, "underlay-padding": 5 } },
    ],
  });

  let view: View = { elements: [], links: [], findings: [], truncated: false };
  const label = (e: El, n: number) => (n ? `[${n}] ` : "") + (e.name || e.excerpt || e.id);

  function draw(): void {
    const keep = selectedApproaches();
    const links = filterLinks(view.links, {
      statuses: new Set(STATUSES.filter((_, i) => stat[i].checked)),
      approaches: keep,
      minConfidence: Number(conf.value) || 0,
    });
    const flagged = (eid: string) => view.findings.some((f) => (!openOnly.checked || findingOpen(f.status)) && f.involved.some((i) => i.id === eid));
    const linked = new Set(links.flatMap((l) => [l.sourceId, l.targetId]));
    const shown = view.elements.filter((e) => {
      const c = columnOf(e.label);
      return c >= 0 && cols[c].checked && (!onlyLinked.checked || linked.has(e.id) || flagged(e.id));
    });

    const colors = layerColors();
    const bgColors = layerBgColors();
    const sev = sevColors();
    const nodeFg = cssVar("--fg", "#121826");
    const edgeNeutral = cssVar("--border-strong", "#94a3b8");
    const pBg = cssVar("--tv-parent-bg", parentBg);
    const pFg = cssVar("--tv-parent-fg", parentFg);
    const pBorder = cssVar("--tv-parent-border", parentBorder);

    const colCounts = COLUMNS.map(() => 0);
    for (const e of shown) {
      const c = columnOf(e.label);
      if (c >= 0) colCounts[c]++;
    }
    clear(
      colHeaders,
      ...COLUMNS.map((_, i) => {
        if (!cols[i].checked) return null;
        const sw = h("span", { class: "dist-swatch" });
        sw.style.background = `var(${LAYER_VARS[i]})`;
        const cell = h("div", { class: "tv-col-header" }, sw, columnLabel(i), h("span", { class: "muted tabular" }, `(${formatNumber(colCounts[i])})`));
        cell.style.borderTopColor = `var(${LAYER_VARS[i]})`;
        return cell;
      }),
    );

    if (view.elements.length === 0) {
      clear(emptyOverlay, emptyState("traceview", t("traceview.emptyTitle"), t("traceview.emptyDesc")));
    } else {
      clear(emptyOverlay);
    }

    const pos = columnsLayout(shown);
    const ids = new Set(shown.map((e) => e.id));
    const visibleLinks = links.filter((l) => ids.has(l.sourceId) && ids.has(l.targetId));
    clear(statsSlot, badge(t("traceview.stats", { elements: formatNumber(shown.length), links: formatNumber(visibleLinks.length) }), "neutral"));

    const parents = new Map<string, string>();
    for (const e of shown) if (e.artifactId) parents.set(e.artifactId, e.artifactPath ?? e.artifactId);

    cy.batch(() => {
      cy.elements().remove();
      cy.add([...parents].map(([aid, path]) => ({
        group: "nodes" as const,
        data: { id: `a:${aid}`, label: path, bg: pBg, fg: pFg, border: pBorder, borderWidth: 1, borderStyle: "solid" },
      })));
      cy.add(shown.map((e) => {
        const w = worstSeverity(view.findings, e.id, openOnly.checked);
        const p = pos.get(e.id)!;
        const layerColor = colors[p.column] ?? "#2563eb";
        const bg = bgColors[p.column] ?? "#eff6ff";
        const hasSev = !!(w.severity && sev[w.severity]);
        return {
          group: "nodes" as const,
          data: {
            id: e.id,
            parent: e.artifactId ? `a:${e.artifactId}` : undefined,
            label: label(e, w.open),
            text: `${e.name ?? ""} ${e.excerpt ?? ""}`.toLowerCase(),
            bg,
            fg: nodeFg,
            border: hasSev ? sev[w.severity!] : layerColor,
            borderWidth: hasSev ? 3.5 : 2,
            borderStyle: e.inferred ? "dashed" : "solid",
          },
          position: { x: p.x, y: p.y },
        };
      }));
      const bad = new Set(view.findings.flatMap((f) => (findingOpen(f.status) ? f.involved.map((i) => i.id) : [])));
      cy.add(visibleLinks.map((l) => ({
        group: "edges" as const,
        data: {
          id: l.id,
          source: l.sourceId,
          target: l.targetId,
          approach: l.approach ?? "",
          width: (1.2 + 2.6 * (l.confidence ?? 0)) * (bad.has(l.id) ? 1.8 : 1),
          lineStyle: l.status === "confirmed" ? "solid" : l.status === "rejected" ? "dotted" : "dashed",
          color: bad.has(l.id) ? sev.error : edgeNeutral,
        },
      })));
    });
    cy.fit(undefined, 24);
    mark(false);
  }

  function mark(fit: boolean): void {
    const q = search.value.trim().toLowerCase();
    cy.nodes().removeClass("search");
    if (!q) return;
    const hit = cy.nodes().filter((n) => !n.isParent() && String(n.data("text")).includes(q));
    hit.addClass("search");
    if (fit && hit.length) cy.fit(hit, 48);
  }

  function focus(sel: cytoscape.Collection): void {
    cy.elements().addClass("faded");
    sel.union(sel.neighborhood()).union(sel.nodes().parent()).removeClass("faded");
  }

  const kv = (k: string, v: unknown) => h("p", {}, h("strong", {}, `${k}: `), typeof v === "string" ? v : JSON.stringify(v));
  const findingsList = (fs: Finding[]) => h(
    "div",
    { class: "stack-sm" },
    ...fs.map((f) => h(
      "div",
      { class: "involved-item stack-sm" },
      h("div", { class: "row" }, badge(f.severity, severityBadge(f.severity)), badge(f.status, "neutral")),
      h("strong", {}, f.title),
      f.description ? h("p", { class: "muted" }, f.description) : null,
      f.evidence ? h("pre", {}, typeof f.evidence === "string" ? f.evidence : JSON.stringify(f.evidence, null, 2)) : null,
    )),
  );

  function linkBlock(l: Link): HTMLElement {
    const reason = h("input", { type: "text", placeholder: t("links.reasonPlaceholder") });
    const blockErr = h("div", {});
    const submitReview = async (to: "confirmed" | "rejected") => {
      clear(blockErr);
      const why = reason.value.trim();
      if (to === "rejected" && !why) { showError(blockErr, t("links.reasonNeeded")); reason.focus(); return; }
      try {
        await api(id, "POST", `/v1/projects/${id}/links/${l.id}/review`, undefined, { status: to, reason: why || undefined });
        toast(t("links.updated"), "ok");
        await load();
      } catch (e) { showError(blockErr, e); }
    };

    return h(
      "div",
      { class: "involved-item stack-sm" },
      h("div", {}, t("traceview.linkLine", { approach: l.approach ?? "?", status: l.status, conf: (l.confidence ?? 0).toFixed(2) }) + (l.reviewedBy ? t("traceview.reviewedBy", { name: l.reviewedBy }) : "")),
      l.rationale ? h("p", { class: "muted" }, l.rationale) : null,
      l.reviewReason ? h("p", { class: "muted" }, t("traceview.review", { reason: l.reviewReason })) : null,
      reviewable(l.approach ?? "")
        ? h(
          "div",
          { class: "stack-sm" },
          reason,
          h(
            "div",
            { class: "row" },
            h("button", { type: "button", class: "secondary btn-sm", onclick: () => void submitReview("confirmed") }, icon("check"), t("links.confirm")),
            h("button", { type: "button", class: "ghost btn-sm", onclick: () => void submitReview("rejected") }, icon("x"), t("links.reject")),
          ),
          blockErr,
        )
        : badge(t("links.notReviewable"), "neutral"),
    );
  }

  async function detail(eid: string): Promise<Detail | undefined> {
    try { return await api<Detail>(id, "GET", `${base}/elements/${eid}`); } catch (e) { clear(msg); showError(msg, e); return undefined; }
  }

  function openSide(title: string, ...nodes: (Node | string | null | false)[]): void {
    sideTitle.textContent = title;
    clear(sideBody, ...nodes);
    if (side.hidden) {
      side.hidden = false;
      cy.resize();
    }
  }

  async function showNode(eid: string): Promise<void> {
    const d = await detail(eid);
    if (!d) return;
    const el = d.element;
    cy.$id(eid).select();
    openSide(
      String(el.name ?? el.key ?? eid),
      kv(t("traceview.kind"), el.kind ?? ""),
      kv(t("traceview.location"), `${el.artifactPath ?? el.path ?? ""}${el.startLine ? `:${el.startLine}` : ""}`),
      el.text ? h("pre", {}, String(el.text)) : null,
      h("h4", {}, t("traceview.links")),
      ...(d.links.length ? d.links.map(linkBlock) : [h("p", { class: "muted" }, t("common.none"))]),
      h("h4", {}, t("traceview.findings")),
      d.findings.length ? findingsList(d.findings) : h("p", { class: "muted" }, t("common.none")),
      h("h4", {}, t("traceview.neighbours")),
      d.neighbours.length
        ? h("ul", {}, ...d.neighbours.map((n) => h("li", {}, h("button", {
          type: "button",
          class: "link-btn",
          onclick: () => { const target = cy.$id(n.id); if (target.length) focus(target); void showNode(n.id); },
        }, `${n.direction === "out" ? "→" : "←"} ${n.relation} ${n.name ?? n.id}${n.label ? ` (${n.label})` : ""}`))))
        : h("p", { class: "muted" }, t("common.none")),
    );
  }

  async function showEdge(lid: string): Promise<void> {
    const l = view.links.find((x) => x.id === lid);
    if (!l) return;
    const d = await detail(l.sourceId);
    const full = d?.links.find((x) => x.id === lid) ?? l;
    openSide(t("traceview.link"), kv(t("traceview.type"), full.linkType ?? ""), linkBlock(full));
  }

  cy.on("tap", "node", (ev) => { if (ev.target.isParent()) return; focus(ev.target); void showNode(ev.target.id()); });
  cy.on("tap", "edge", (ev) => { focus(ev.target.connectedNodes().union(ev.target)); void showEdge(ev.target.id()); });
  cy.on("tap", (ev) => { if (ev.target === cy) cy.elements().removeClass("faded"); });

  const onEsc = (ev: KeyboardEvent) => {
    if (ev.key === "Escape" && !side.hidden && !document.querySelector(".modal")) closeSide();
  };
  document.addEventListener("keydown", onEsc);
  const unbindSlash = bindSlashFocus(search);

  async function load(): Promise<void> {
    try {
      view = await api<View>(id, "GET", base);
      const prevChecked = selectedApproaches();
      approachBoxes.clear();
      const names = [...new Set(view.links.map((l) => l.approach ?? ""))].sort();
      clear(
        approachList,
        ...(names.length
          ? names.map((n) => {
            const cb = h("input", {
              type: "checkbox",
              checked: prevChecked.has(n),
              onchange: () => { updateFilterCount(); draw(); },
            });
            approachBoxes.set(n, cb);
            return h("label", { class: "check-row" }, cb, h("span", { class: "mono" }, n || t("traceview.noApproach")));
          })
          : [h("small", { class: "muted" }, t("traceview.noApproaches"))]),
      );
      if (view.elements.length > AUTO_LINKED_ONLY) onlyLinked.checked = true;
      updateFilterCount();
      clear(
        msg,
        view.truncated
          ? h("div", { class: "alert alert-info" }, icon("info"), h("div", { class: "alert-body" }, t("traceview.truncated")))
          : null,
      );
      draw();
    } catch (e) { clear(msg); showError(msg, e, () => void load()); }
  }

  await load();
  return () => { document.removeEventListener("keydown", onEsc); unbindSlash(); cy.destroy(); };
}
