import cytoscape from "cytoscape";
import { Ctx, cypher } from "../api";
import { formatNumber, t } from "../i18n";
import { badge, bindSlashFocus, clear, emptyState, h, icon, showError } from "./dom";

function cssVar(name: string, fallback: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

export async function renderGraph(root: HTMLElement, ctx: Ctx): Promise<() => void> {
  const id = ctx.project.id;
  const msg = h("div", {});
  const emptyOverlay = h("div", {});
  const statsSlot = h("span", {});
  const search = h("input", { type: "search", class: "canvas-search", placeholder: t("graph.searchPlaceholder"), "aria-label": t("graph.searchPlaceholder") });
  const box = h("div", { class: "graph-canvas" });

  const sideTitle = h("h4", {}, t("graph.inspectorTitle"));
  const sideBody = h("div", { class: "tv-side-body" }, h("p", { class: "muted" }, t("graph.selectPrompt")));
  const closeSide = () => {
    if (side.hidden) return;
    side.hidden = true;
    cy.resize();
  };
  const sideClose = h("button", {
    type: "button",
    class: "ghost icon-btn",
    "aria-label": t("common.close"),
    onclick: closeSide,
  }, icon("x"));
  const side = h(
    "aside",
    { class: "tv-side", hidden: true },
    h("div", { class: "tv-side-head" }, sideTitle, sideClose),
    sideBody,
  );

  const toolbar = h(
    "div",
    { class: "canvas-toolbar" },
    search,
    h("button", { type: "button", class: "secondary btn-sm", onclick: () => cy.fit(undefined, 28) }, icon("fit"), t("graph.fit")),
    h("button", { type: "button", class: "secondary icon-btn", title: t("graph.zoomIn"), "aria-label": t("graph.zoomIn"), onclick: () => cy.zoom({ level: cy.zoom() * 1.25, renderedPosition: { x: box.clientWidth / 2, y: box.clientHeight / 2 } }) }, icon("zoom-in")),
    h("button", { type: "button", class: "secondary icon-btn", title: t("graph.zoomOut"), "aria-label": t("graph.zoomOut"), onclick: () => cy.zoom({ level: cy.zoom() * 0.8, renderedPosition: { x: box.clientWidth / 2, y: box.clientHeight / 2 } }) }, icon("zoom-out")),
    h("button", { type: "button", class: "secondary btn-sm", onclick: () => void resetGraph() }, icon("refresh"), t("graph.reset")),
    h("div", { class: "canvas-stats-wrap" }, statsSlot, h("small", { class: "muted" }, t("graph.legendHint"))),
  );

  clear(root, toolbar, msg, emptyOverlay, h("div", { class: "tv-workspace" }, box, side));

  const accent = cssVar("--accent-btn", "#1d4ed8");
  const fg = cssVar("--fg", "#121826");
  const edgeColor = cssVar("--border-strong", "#94a3b8");
  const warnColor = cssVar("--warn", "#fbbf24");

  const cy = cytoscape({
    container: box,
    style: [
      {
        selector: "node",
        style: {
          label: "data(label)",
          "font-size": 10.5,
          "font-family": "Inter, -apple-system, BlinkMacSystemFont, sans-serif",
          color: fg,
          "text-valign": "bottom",
          "text-margin-y": 5,
          width: 28,
          height: 28,
          "background-color": accent,
          "border-width": 2,
          "border-color": accent,
        },
      },
      {
        selector: "node:selected",
        style: {
          "border-width": 3,
          "border-color": warnColor,
          "underlay-color": accent,
          "underlay-opacity": 0.25,
          "underlay-padding": 6,
        },
      },
      {
        selector: "edge",
        style: {
          label: "data(type)",
          "font-size": 8.5,
          color: edgeColor,
          "text-rotation": "autorotate",
          width: 1.4,
          "curve-style": "bezier",
          "line-color": edgeColor,
          "target-arrow-color": edgeColor,
          "target-arrow-shape": "triangle",
        },
      },
      { selector: ".search", style: { "underlay-color": warnColor, "underlay-opacity": 0.65, "underlay-padding": 6 } },
    ],
    layout: { name: "cose" },
  });

  const seen = new Set<string>();

  function updateStats(): void {
    const nCount = cy.nodes().length;
    const eCount = cy.edges().length;
    clear(statsSlot, badge(t("graph.stats", { nodes: formatNumber(nCount), edges: formatNumber(eCount) }), "neutral"));
    if (nCount === 0) {
      clear(emptyOverlay, emptyState("graph", t("graph.emptyTitle"), t("graph.emptyDesc")));
    } else {
      clear(emptyOverlay);
    }
  }

  function inspectNode(nodeId: string): void {
    const node = cy.getElementById(nodeId);
    if (!node.length) return;
    node.select();
    const name = String(node.data("label") ?? nodeId);
    const connected = node.connectedEdges().map((edge) => {
      const out = edge.source().id() === nodeId;
      const other = out ? edge.target() : edge.source();
      return {
        direction: out ? "→" : "←",
        type: String(edge.data("type") ?? ""),
        otherId: other.id(),
        otherLabel: String(other.data("label") ?? other.id()),
      };
    });

    const expandBtn = h("button", {
      type: "button",
      class: "btn-sm",
      onclick: async () => {
        expandBtn.disabled = true;
        clear(expandBtn, icon("plus"), t("graph.expanding"));
        await expand(nodeId);
        inspectNode(nodeId);
      },
    }, icon("plus"), t("graph.expandNeighbors"));

    sideTitle.textContent = name;
    clear(
      sideBody,
      h("div", { class: "stack-sm" }, h("small", { class: "muted" }, t("graph.nameLabel")), h("strong", {}, name)),
      h("div", { class: "stack-sm" }, h("small", { class: "muted" }, t("graph.idLabel")), h("code", {}, nodeId)),
      h("div", { class: "row" }, expandBtn),
      h("h4", {}, t("graph.connections", { n: connected.length })),
      connected.length
        ? h("ul", {}, ...connected.map((c) => h("li", {}, h("button", {
          type: "button",
          class: "link-btn",
          onclick: () => {
            const target = cy.getElementById(c.otherId);
            if (target.length) cy.animate({ center: { eles: target }, duration: 200 });
            inspectNode(c.otherId);
          },
        }, `${c.direction} ${c.type} · ${c.otherLabel}`))))
        : h("p", { class: "muted" }, t("common.none")),
    );
    if (side.hidden) {
      side.hidden = false;
      cy.resize();
    }
  }

  async function expand(elementId: string | null): Promise<void> {
    clear(msg);
    try {
      const r = await cypher(
        id,
        elementId
          ? `MATCH (a:Element {id: $eid, projectId: $projectId})-[r]-(b:Element {projectId: $projectId}) RETURN a.id, a.name, type(r), b.id, b.name LIMIT 100`
          : `MATCH (a:Element {projectId: $projectId})-[r]->(b:Element {projectId: $projectId}) RETURN a.id, a.name, type(r), b.id, b.name LIMIT 100`,
        elementId ? { eid: elementId } : {},
      );
      let added = 0;
      for (const [a, an, rel, b, bn] of r.rows as string[][]) {
        for (const [nid, name] of [[a, an], [b, bn]]) {
          if (!cy.getElementById(nid).length) {
            cy.add({ data: { id: nid, label: name || nid } });
            added++;
          }
        }
        const eid = `${a}|${rel}|${b}`;
        if (!seen.has(eid)) {
          seen.add(eid);
          cy.add({ data: { id: eid, source: a, target: b, type: rel } });
          added++;
        }
      }
      if (added > 0) cy.layout({ name: "cose", animate: false }).run();
      updateStats();
    } catch (e) {
      showError(msg, e, () => void expand(elementId));
    }
  }

  async function resetGraph(): Promise<void> {
    seen.clear();
    cy.elements().remove();
    side.hidden = true;
    await expand(null);
  }

  search.addEventListener("input", () => {
    const q = search.value.trim().toLowerCase();
    cy.nodes().removeClass("search");
    if (!q) return;
    const hit = cy.nodes().filter((n) => String(n.data("label") ?? "").toLowerCase().includes(q) || n.id().toLowerCase().includes(q));
    hit.addClass("search");
    if (hit.length) cy.fit(hit, 56);
  });

  cy.on("tap", "node", (ev) => inspectNode(ev.target.id()));
  cy.on("dbltap", "node", (ev) => { void expand(ev.target.id()).then(() => inspectNode(ev.target.id())); });

  const onEsc = (ev: KeyboardEvent) => {
    if (ev.key === "Escape" && !side.hidden && !document.querySelector(".modal")) closeSide();
  };
  document.addEventListener("keydown", onEsc);
  const unbindSlash = bindSlashFocus(search);

  await expand(null);
  return () => { document.removeEventListener("keydown", onEsc); unbindSlash(); cy.destroy(); };
}
