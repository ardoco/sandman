import { formatNumber, Key, t } from "../i18n";
import { cmd, Ctx } from "../api";
import { cacheScan, CLASS_KINDS, classView, ClassFilter, ClassScan, ClassView, editList, initialOpen, setEdit, unreviewedMessage } from "../logic";
import { isPreviewMode } from "../previewMock";
import { badge, bindSlashFocus, clear, collapsible, emptyState, h, icon, progressBar, select, showError, toast } from "./dom";

export const shared: { dir: string } = { dir: "" };

interface Preview { block: string; diff: string; written: boolean; warnings: string[]; }

const KIND_COLOR: Record<string, string> = {
  requirements: "var(--layer-req)",
  "architecture-doc": "var(--layer-arch)",
  "architecture-model": "var(--layer-arch-model)",
  documentation: "var(--layer-doc)",
  code: "var(--layer-code)",
  test: "var(--layer-test)",
  build: "var(--layer-other)",
  other: "var(--muted)",
  ignored: "var(--border-strong)",
};

function kindLabel(k: string): string {
  const key = `class.kind.${k}` as Key;
  return t(key);
}

export async function renderClassification(root: HTMLElement, ctx: Ctx): Promise<() => void> {
  const id = ctx.project.id;
  let scan: ClassScan | undefined;
  let edits = new Map<string, string>();
  let open = new Set<string>();
  let filter: ClassFilter = "all";
  let preview: Preview | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const msg = h("div", {});
  const folder = h("div", { class: "muted mono" });
  const busy = progressBar(t("class.scanning"));
  const head = h("div", { class: "stack-sm" });
  const distSlot = h("div", {});
  const tree = h("div", { class: "ctree", role: "tree" });
  const yamlSlot = h("div", {});
  const stickySlot = h("div", { class: "sticky-bar", hidden: true });
  const search = h("input", { type: "search", class: "wide", placeholder: t("class.search") });

  let setFilter: (next: ClassFilter) => void = () => undefined;

  const choose = async () => {
    const p = await cmd<string | null>("pick_folder");
    if (p) { shared.dir = p; await load(); }
  };

  async function load(): Promise<void> {
    clear(msg);
    clear(folder, shared.dir || t("class.noFolder"));
    if (!shared.dir) {
      clear(head);
      clear(distSlot);
      clear(yamlSlot);
      clear(stickySlot);
      stickySlot.hidden = true;
      clear(
        tree,
        emptyState(
          "classification",
          t("class.emptyTitle"),
          t("class.emptyDesc"),
          h("button", { type: "button", onclick: () => void choose() }, icon("folder"), t("common.pickFolder")),
        ),
      );
      return;
    }
    busy.hidden = false;
    try {
      scan = JSON.parse(await cmd<string>("classify_scan", { projectId: id, dir: shared.dir }));
      cacheScan(id, shared.dir, scan!);
      edits = new Map();
      open = initialOpen(scan!.rows);
      preview = undefined;
      stickySlot.hidden = false;
      draw();
    } catch (e) {
      scan = undefined;
      stickySlot.hidden = true;
      clear(tree);
      clear(distSlot);
      showError(msg, e, () => void load());
    }
    busy.hidden = true;
  }

  function drawDistribution(): void {
    if (!scan) { clear(distSlot); return; }
    const entries = Object.entries(scan.kinds).filter(([, count]) => count > 0);
    const total = entries.reduce((sum, [, c]) => sum + c, 0);
    if (!total) { clear(distSlot); return; }

    const bar = h(
      "div",
      { class: "dist-bar", role: "img", "aria-label": t("class.distribution") },
      ...entries.map(([k, count]) => {
        const seg = h("div", {
          class: "dist-seg",
          title: `${kindLabel(k)}: ${formatNumber(count)}`,
        });
        seg.style.width = `${(count / total) * 100}%`;
        seg.style.background = KIND_COLOR[k] ?? "var(--layer-other)";
        return seg;
      }),
    );

    const legend = h(
      "div",
      { class: "dist-legend" },
      ...entries.map(([k, count]) => {
        const sw = h("span", { class: "dist-swatch" });
        sw.style.background = KIND_COLOR[k] ?? "var(--layer-other)";
        return h("span", { class: "dist-legend-item" }, sw, `${kindLabel(k)} (${formatNumber(count)})`);
      }),
    );

    clear(distSlot, h("div", { class: "card stack-sm" }, h("span", { class: "muted" }, t("class.distribution")), bar, legend));
  }

  function kindMenu(r: ClassView): HTMLSelectElement {
    const opts: [string, string][] = [...CLASS_KINDS, ...(r.effKind === "mixed" ? ["mixed"] : [])].map((k) => [k, kindLabel(k)]);
    const m = select(opts, r.effKind);
    m.setAttribute("aria-label", t("class.kindOf", { path: r.path }));
    m.addEventListener("change", () => {
      const scrollHost = root.closest<HTMLElement>(".workspace-body");
      const scrollTop = scrollHost?.scrollTop ?? 0;
      const targetPath = r.path;
      edits = setEdit(edits, scan!.rows, targetPath, m.value);
      draw();
      schedule();
      if (scrollHost) scrollHost.scrollTop = scrollTop;
      const nextSelect = tree.querySelector<HTMLSelectElement>(`.crow[data-path="${CSS.escape(targetPath)}"] select`);
      nextSelect?.focus({ preventScroll: true });
    });
    return m;
  }

  function rowEl(r: ClassView): HTMLElement {
    const toggle = r.type === "dir"
      ? h(
        "button",
        {
          type: "button",
          class: "ghost tree-toggle",
          "aria-expanded": r.isOpen,
          "aria-label": t(r.isOpen ? "class.closeRow" : "class.openRow", { path: r.path }),
          onclick: () => { r.isOpen ? open.delete(r.path) : open.add(r.path); draw(); },
        },
        icon(r.isOpen ? "chevron-down" : "chevron-right"),
      )
      : h("span", { class: "spacer" });
    const who = r.edited ? t("class.you") : r.source ?? "";
    const row = h(
      "div",
      {
        class: `crow${r.edited ? " edited" : ""}`,
        role: "treeitem",
        tabindex: "0",
        "data-path": r.path,
        title: r.reason ? `${r.source}: ${r.reason}` : "",
      },
      toggle,
      icon(r.type === "dir" ? "folder" : "file"),
      h(
        "span",
        { class: "cpath-wrap" },
        h("span", { class: "cpath" }, r.type === "dir" ? `${r.name}/` : r.name),
        r.reason ? h("span", { class: "crow-reason" }, r.reason) : null,
      ),
      r.stillWeak ? badge(t("class.needsReviewBadge"), "warn") : null,
      who ? h("span", { class: "muted" }, who) : null,
      r.type === "dir" ? h("span", { class: "muted tabular" }, t(r.files === 1 ? "class.filesOne" : "class.filesMany", { n: formatNumber(r.files) })) : null,
      kindMenu(r),
    );
    row.style.paddingLeft = `${10 + r.depth * 20}px`;
    return row;
  }

  function draw(): void {
    if (!scan) return;
    const left = scan.files.filter((f) => f.weak && ![...edits.keys()].some((e) => f.path === e || f.path.startsWith(`${e}/`)));
    const hasUnreviewed = scan.review.weak > 0 && left.length > 0 && !scan.review.reviewed;
    clear(
      head,
      hasUnreviewed
        ? h(
          "div",
          { class: "alert alert-warn", role: "status" },
          icon("findings"),
          h(
            "div",
            { class: "alert-body" },
            t("class.head", {
              count: formatNumber(scan.fileCount),
              version: scan.classifierVersion,
              review: unreviewedMessage(left),
            }),
          ),
          h(
            "div",
            { class: "alert-actions" },
            h("button", { type: "button", class: "secondary btn-sm", onclick: () => setFilter("weak") }, t("class.showUnreviewed")),
          ),
        )
        : h(
          "div",
          { class: "muted" },
          t("class.head", {
            count: formatNumber(scan.fileCount),
            version: scan.classifierVersion,
            review: scan.review.weak === 0 ? t("class.reviewNothing") : left.length === 0 ? t("class.reviewHandled") : t("class.reviewDone"),
          }),
        ),
      ...scan.warnings.map((w) => h("div", { class: "alert alert-warn" }, icon("findings"), h("div", { class: "alert-body" }, w))),
    );
    drawDistribution();
    const view = classView(scan.rows, edits, open, filter, search.value);
    clear(tree, ...(view.length ? view.map(rowEl) : [h("div", { class: "inline-band muted" }, t("class.noRows"))]));
    drawBlock();
  }

  function drawBlock(): void {
    const n = edits.size;
    clear(
      yamlSlot,
      collapsible(
        t("class.yamlDetails"),
        [
          h("p", { class: "caution" }, t("class.caution")),
          preview ? h("pre", {}, preview.block) : h("p", { class: "muted" }, n ? t("class.loadingPreview") : t("class.noChanges")),
          preview?.diff ? h("div", { class: "stack-sm" }, h("strong", {}, t("class.viewDiff")), h("pre", {}, preview.diff)) : null,
          ...(preview?.warnings ?? []).map((w) => h("div", { class: "alert alert-warn" }, icon("findings"), h("div", { class: "alert-body" }, w))),
        ],
        false,
      ),
    );

    const unsavedLabel = n === 1 ? t("class.unsavedChangesOne") : t("class.unsavedChangesMany", { count: formatNumber(n) });
    clear(
      stickySlot,
      n > 0 ? badge(unsavedLabel, "info") : h("span", { class: "muted" }, t("class.noChanges")),
      h(
        "div",
        { class: "row" },
        h("button", { type: "button", class: "secondary", disabled: !n, onclick: () => { edits = new Map(); preview = undefined; draw(); } }, t("class.reset")),
        h("button", { type: "button", class: "secondary", disabled: !n, onclick: () => void save(false) }, t("common.save")),
        h("button", { type: "button", disabled: !n, onclick: () => void save(true) }, t("class.saveGo"), icon("arrow-right")),
      ),
    );
  }

  async function call(write: boolean): Promise<Preview> {
    return JSON.parse(await cmd<string>("classify_rules", { projectId: id, dir: shared.dir, edits: editList(edits), write }));
  }

  function schedule(): void {
    clearTimeout(timer);
    if (!edits.size) { preview = undefined; drawBlock(); return; }
    drawBlock();
    timer = setTimeout(async () => {
      try { preview = await call(false); drawBlock(); } catch (e) { clear(msg); showError(msg, e); }
    }, 250);
  }

  async function save(next: boolean): Promise<void> {
    clear(msg);
    try {
      const r = await call(true);
      toast(t(r.written ? "class.savedYaml" : "class.nothingToWrite"), r.written ? "ok" : "info");
      await load();
      if (next) ctx.go("Ingest");
    } catch (e) { showError(msg, e); }
  }

  search.addEventListener("input", draw);
  tree.addEventListener("keydown", (ev) => {
    const el = (ev.target as HTMLElement).closest<HTMLElement>(".crow");
    if (!el || (ev.target as HTMLElement).tagName === "SELECT") return;
    const path = el.dataset.path!;
    const rows = [...tree.querySelectorAll<HTMLElement>(".crow")];
    const i = rows.indexOf(el);
    const move = (n: number) => { ev.preventDefault(); rows[i + n]?.focus(); };
    const setOpen = (v: boolean) => { ev.preventDefault(); v ? open.add(path) : open.delete(path); draw(); tree.querySelector<HTMLElement>(`[data-path="${CSS.escape(path)}"]`)?.focus(); };
    if (ev.key === "ArrowDown") move(1);
    else if (ev.key === "ArrowUp") move(-1);
    else if (ev.key === "ArrowRight") setOpen(true);
    else if (ev.key === "ArrowLeft") setOpen(false);
    else if (ev.key === "Enter") { ev.preventDefault(); el.querySelector("select")?.focus(); }
  });

  const unbindSlash = bindSlashFocus(search);

  const filterButtons: [ClassFilter, HTMLButtonElement][] = (
    [
      ["all", "class.filterAll"],
      ["weak", "class.filterWeak"],
      ["changed", "class.filterChanged"],
    ] as [ClassFilter, Key][]
  ).map(([val, key]) => [
    val,
    h("button", {
      type: "button",
      role: "tab",
      "aria-selected": val === filter ? "true" : "false",
      class: val === filter ? "active" : "",
      onclick: () => setFilter(val),
    }, t(key)),
  ]);

  setFilter = (next: ClassFilter) => {
    filter = next;
    filterButtons.forEach(([v, btn]) => {
      const active = v === filter;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });
    draw();
  };

  const toolbar = h(
    "div",
    { class: "row-between" },
    h("div", { class: "segmented", role: "tablist" }, ...filterButtons.map(([, b]) => b)),
    h("div", { class: "row flex-1" }, search, h("small", { class: "muted" }, t("class.searchHint"))),
  );

  clear(
    root,
    h(
      "div",
      { class: "page-header" },
      h("div", { class: "page-header-text" }, h("h1", {}, t("class.title")), h("p", { class: "page-subtitle" }, t("class.subtitle"))),
      h(
        "div",
        { class: "row" },
        h("button", { type: "button", class: "secondary btn-sm", onclick: () => void choose() }, icon("folder"), t("common.pickFolder")),
        h("button", { type: "button", class: "secondary btn-sm", onclick: () => void load() }, icon("refresh"), t("class.rescan")),
      ),
    ),
    folder,
    busy,
    head,
    distSlot,
    toolbar,
    msg,
    tree,
    h("small", { class: "muted" }, t("class.legend")),
    yamlSlot,
    stickySlot,
  );

  if (isPreviewMode() && !shared.dir) shared.dir = "/Users/dev/repos/mediastore";
  await load();
  return () => { clearTimeout(timer); unbindSlash(); };
}
