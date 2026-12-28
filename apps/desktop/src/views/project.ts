import { cmd, Ctx, Lifecycle, ManagedStatus, Project, StackState } from "../api";
import { listenEvent } from "../events";
import { Key, localizeError, t } from "../i18n";
import { lastLines, stackActive, stackLabel, windowTitle } from "../logic";
import { badge, BadgeVariant, clear, h, icon, IconName, isMacPlatform, progressBar, showError, toast, trapFocus } from "./dom";
import { dockerBox } from "./docker";
import { book, logBegin, logEnd, logPanel } from "./log";
import { renderAsk } from "./ask";
import { renderClassification } from "./classification";
import { renderFindings } from "./findings";
import { renderExport } from "./export";
import { renderGraph } from "./graph";
import { renderIngest } from "./ingest";
import { renderLinks } from "./links";
import { renderOverview } from "./overview";
import { renderTraceView } from "./traceview";
import { renderKeys } from "./keys";
import { renderAppSettings } from "./appsettings";
import { renderWorkflows } from "./workflows";

interface NavItemDef {
  id: string;
  key: Key;
  icon: IconName;
  shortcut: string;
}

interface NavGroupDef {
  labelKey: Key;
  items: NavItemDef[];
}

const NAV_GROUPS: NavGroupDef[] = [
  {
    labelKey: "nav.groupProject",
    items: [
      { id: "Overview", key: "tab.overview", icon: "overview", shortcut: "1" },
      { id: "Ingest", key: "tab.ingest", icon: "ingest", shortcut: "2" },
      { id: "Classification", key: "tab.classification", icon: "classification", shortcut: "3" },
    ],
  },
  {
    labelKey: "nav.groupAnalysis",
    items: [
      { id: "Findings", key: "tab.findings", icon: "findings", shortcut: "4" },
      { id: "Trace links", key: "tab.traceLinks", icon: "links", shortcut: "5" },
      { id: "Trace viewer", key: "tab.traceViewer", icon: "traceview", shortcut: "6" },
      { id: "Ask", key: "tab.ask", icon: "ask", shortcut: "7" },
      { id: "Graph", key: "tab.graph", icon: "graph", shortcut: "8" },
    ],
  },
  {
    labelKey: "nav.groupOutput",
    items: [
      { id: "Workflows", key: "tab.workflows", icon: "workflows", shortcut: "9" },
      { id: "Export", key: "tab.export", icon: "export", shortcut: "0" },
    ],
  },
];

const SHORTCUT_MAP: Record<string, string> = Object.fromEntries(
  NAV_GROUPS.flatMap((g) => g.items.map((it) => [it.shortcut, it.id])),
);

const CANVAS_TABS = new Set(["Trace viewer", "Graph"]);

function stackBadgeVariant(s: StackState | null): BadgeVariant {
  if (!s) return "neutral";
  if (s.state === "running") return "ok";
  if (s.state === "starting" || s.state === "partial") return "warn";
  if (s.state === "remote") return "info";
  return "neutral";
}

export async function renderProject(root: HTMLElement, project: Project, leave: () => void, initialTab?: string): Promise<void> {
  const local = project.mode === "local";
  const isMac = isMacPlatform();
  const modSymbol = isMac ? "⌘" : "Ctrl+";

  let stack: StackState | null = null;
  let cleanup: (() => void) | void = undefined;
  let tab = initialTab || "Overview";
  let collapsed = false;
  let drawerOpen = false;
  let stackBusy = false;
  let missing: string[] = [];
  const stackSubscribers = new Set<(s: StackState | null) => void>();

  const shell = h("div", { class: "app-shell" });
  const sidebarNav = h("nav", { class: "sidebar-nav", "aria-label": t("nav.mainNavigation") });
  const sidebarFooter = h("div", { class: "sidebar-footer" });
  const collapseBtn = h("button", { type: "button", class: "ghost icon-btn" }, icon("sidebar"));

  const statusSlot = h("span", {});
  const stackToggleBtn = h("button", { type: "button", class: "btn-sm" });
  const outputToggleBtn = h("button", { type: "button", class: "secondary btn-sm" });
  stackToggleBtn.hidden = outputToggleBtn.hidden = !local;

  const missingSlot = h("div", {});
  const updateBox = h("div", { class: "alert alert-info", hidden: true });
  const busy = progressBar(t("header.working"));
  const workspaceBody = h("main", { class: "workspace-body" });
  const viewContainer = h("div", { class: "view-container" });
  const docker = local ? dockerBox(() => updateStackControls()) : null;
  const logs = await logPanel();
  workspaceBody.append(busy, ...(docker ? [docker.el] : []), updateBox, missingSlot, viewContainer, logs.el);

  const logPre = h("pre", { class: "log" });
  const drawerHeadTitle = h("span", {});
  const drawerCloseBtn = h("button", { type: "button", class: "ghost icon-btn" }, icon("x"));
  const stackDrawer = h(
    "section",
    { class: "stack-drawer", hidden: true },
    h("div", { class: "stack-drawer-head" }, h("span", { class: "row" }, icon("terminal"), drawerHeadTitle), drawerCloseBtn),
    logPre,
  );

  const setDrawer = (open: boolean) => {
    drawerOpen = open;
    stackDrawer.hidden = !open;
    clear(outputToggleBtn, icon("terminal"), open ? t("topbar.hideOutput") : t("topbar.stackOutput"));
  };
  drawerCloseBtn.onclick = () => setDrawer(false);
  outputToggleBtn.onclick = () => setDrawer(!drawerOpen);

  collapseBtn.onclick = () => {
    collapsed = !collapsed;
    shell.classList.toggle("sidebar-collapsed", collapsed);
    const lbl = t(collapsed ? "nav.expandSidebar" : "nav.collapseSidebar");
    collapseBtn.setAttribute("aria-label", lbl);
    collapseBtn.title = lbl;
  };

  function updateStackControls(): void {
    if (!local) {
      clear(statusSlot, badge(t("mode.remote"), "info"));
      return;
    }
    const text = stack
      ? `${stackLabel(stack.state)}${stack.ready ? ` · ${t("stack.ready")}` : ""}`
      : stackLabel("unknown");
    clear(statusSlot, badge(text, stackBadgeVariant(stack)));

    const isRunning = stack?.state === "running" || stack?.state === "starting" || stack?.state === "partial";
    stackToggleBtn.disabled = stackBusy || (!isRunning && !(docker?.ready() ?? true));
    if (stackBusy) {
      clear(stackToggleBtn, icon(isRunning ? "stop" : "play"), isRunning ? t("topbar.stopping") : t("topbar.starting"));
      stackToggleBtn.className = "secondary btn-sm";
    } else if (isRunning) {
      clear(stackToggleBtn, icon("stop"), t("header.stop"));
      stackToggleBtn.className = "secondary btn-sm";
      stackToggleBtn.onclick = () => void run("stack_down");
    } else {
      clear(stackToggleBtn, icon("play"), t("header.start"));
      stackToggleBtn.className = "btn-sm";
      stackToggleBtn.onclick = () => void run("stack_up");
    }
  }

  async function run(command: "stack_up" | "stack_down"): Promise<void> {
    clear(logPre);
    busy.hidden = false;
    stackBusy = true;
    updateStackControls();
    logBegin("stack-log", t(command === "stack_up" ? "log.start" : "log.stop", { project: project.name }));
    let exit: number | undefined;
    try {
      const r = await cmd<Lifecycle>(command, { projectId: project.id });
      exit = r.code;
      if (r.code === 0) {
        toast(t("common.done"), "ok");
      } else {
        setDrawer(true);
        const tail = lastLines(book.tail("stack-log"));
        toast(`${r.hint ? localizeError(r.hint) : t("project.commandFailed", { code: r.code })}${tail ? `\n${tail}` : ""}`, "error");
      }
    } catch (e) {
      setDrawer(true);
      toast(String(e instanceof Error ? e.message : e), "error");
    } finally {
      logEnd("stack-log", exit);
      busy.hidden = true;
      stackBusy = false;
      await refresh();
    }
  }

  async function checkManaged(): Promise<void> {
    const s = await cmd<ManagedStatus>("managed_update_status", { id: project.id }).catch(() => null);
    if (s?.status !== "outdated") return;
    const bar = progressBar(t("update.button"));
    const button = h("button", { type: "button", class: "btn-sm", onclick: async () => {
      button.disabled = true;
      bar.hidden = false;
      try {
        await cmd("update_managed_project", { id: project.id });
        clear(updateBox, h("div", { class: "alert-body" }, t(stackActive(stack?.state) ? "update.restart" : "update.done")));
      } catch (e) { button.disabled = false; bar.hidden = true; toast(String(e instanceof Error ? e.message : e), "error"); }
    } }, t("update.button"));
    updateBox.hidden = false;
    clear(updateBox, icon("info"), h("div", { class: "alert-body" }, t("update.project", { installed: s.installed, app: s.app }), bar), h("div", { class: "alert-actions" }, button));
  }

  async function refresh(): Promise<void> {
    if (!local) {
      updateStackControls();
      return;
    }
    try { stack = await cmd<StackState>("stack_state", { projectId: project.id }); } catch { stack = null; }
    updateStackControls();
    stackSubscribers.forEach((cb) => cb(stack));
    void cmd("set_title", { title: windowTitle(project.name, local ? (stack?.state ?? "unknown") : null) }).catch(() => undefined);
  }

  const ctx: Ctx = {
    project,
    go: (nextTab) => void select(nextTab),
    startStack: () => run("stack_up"),
    onStackChange: (cb) => {
      stackSubscribers.add(cb);
      return () => { stackSubscribers.delete(cb); };
    },
  };

  function syncActiveNav(): void {
    shell.querySelectorAll<HTMLButtonElement>(".nav-item[data-tab]").forEach((b) => {
      const active = b.dataset.tab === tab;
      b.classList.toggle("active", active);
      if (active) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });
  }

  async function select(nextTab: string): Promise<void> {
    tab = nextTab;
    cleanup?.();
    cleanup = undefined;
    syncActiveNav();
    workspaceBody.classList.toggle("canvas-mode", CANVAS_TABS.has(nextTab));
    const view = h("div", { class: CANVAS_TABS.has(nextTab) ? "stack flex-1" : "stack" });
    if (CANVAS_TABS.has(nextTab)) view.style.minHeight = "0";
    clear(viewContainer, view);
    try {
      switch (nextTab) {
        case "Overview": cleanup = await renderOverview(view, ctx, stack); break;
        case "Ingest": cleanup = await renderIngest(view, ctx); break;
        case "Classification": cleanup = await renderClassification(view, ctx); break;
        case "Workflows": cleanup = await renderWorkflows(view, ctx); break;
        case "Findings": cleanup = await renderFindings(view, ctx); break;
        case "Trace links": cleanup = await renderLinks(view, ctx); break;
        case "Trace viewer": cleanup = await renderTraceView(view, ctx); break;
        case "Ask": renderAsk(view, ctx); break;
        case "Graph": cleanup = await renderGraph(view, ctx); break;
        case "Export": await renderExport(view, ctx); break;
        case "Keys": await renderKeys(view); break;
        case "Settings": await renderAppSettings(view, { ctx }); break;
      }
    } catch (e) {
      showError(view, e, () => void select(nextTab));
    }
  }

  async function confirmClose(): Promise<boolean> {
    if (!local) return true;
    await refresh();
    if (!stack || stack.state === "stopped") return true;
    return new Promise((resolve) => {
      const prev = document.activeElement as HTMLElement | null;
      const titleId = "dlg-stack-running";
      const command = project.managed ? `docker compose -f ${project.checkout}/deploy/docker-compose.yml down` : `make -C ${project.checkout} down`;
      let untrap: (() => void) | undefined;
      const done = (v: boolean) => {
        untrap?.();
        document.removeEventListener("keydown", onEsc);
        backdrop.remove();
        prev?.focus?.();
        resolve(v);
      };
      const onEsc = (ev: KeyboardEvent) => {
        if (ev.key === "Escape") { ev.preventDefault(); done(false); }
      };
      const stopBtn = h("button", {
        type: "button",
        onclick: async () => {
          stopBtn.disabled = true;
          await cmd("stack_down", { projectId: project.id }).catch(() => undefined);
          done(true);
        },
      }, icon("stop"), t("project.stopContainers"));
      const keepBtn = h("button", {
        type: "button",
        class: "secondary",
        onclick: () => {
          void navigator.clipboard?.writeText(command);
          done(true);
        },
      }, icon("copy"), t("project.keepRunning"));
      const cancelBtn = h("button", { type: "button", class: "ghost", onclick: () => done(false) }, t("common.cancel"));

      const dlg = h(
        "div",
        { class: "dialog", role: "dialog", "aria-modal": "true", "aria-labelledby": titleId, onclick: (e: Event) => e.stopPropagation() },
        h("h3", { id: titleId }, t("project.stackRunningTitle")),
        h("p", { class: "muted" }, t("project.stackRunning")),
        h("pre", {}, command),
        h("div", { class: "dialog-actions" }, cancelBtn, keepBtn, stopBtn),
      );
      const backdrop = h("div", { class: "modal", onclick: () => done(false) }, dlg);
      untrap = trapFocus(dlg);
      document.addEventListener("keydown", onEsc);
      document.body.append(backdrop);
      stopBtn.focus();
    });
  }

  const unStack = await listenEvent<string>("stack-log", (line) => {
    logPre.append(line + "\n");
    logPre.scrollTop = logPre.scrollHeight;
  });
  const unClose = await listenEvent("close-requested", async () => {
    if (await confirmClose()) await cmd("quit_app");
  });
  const timer = setInterval(() => void refresh(), 5000);

  const onKey = (e: KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key in SHORTCUT_MAP) {
      e.preventDefault();
      void select(SHORTCUT_MAP[e.key]);
    } else if (e.key === "Escape" && drawerOpen && !document.querySelector(".modal")) {
      setDrawer(false);
    }
  };
  document.addEventListener("keydown", onKey);

  const teardown = () => {
    clearInterval(timer);
    docker?.stop();
    logs.stop();
    unStack();
    unClose();
    cleanup?.();
    document.removeEventListener("keydown", onKey);
    void cmd("set_title", { title: "SANDMAN" }).catch(() => undefined);
  };

  const topbarLeft = h("div", { class: "topbar-left" });
  const topbarRight = h("div", { class: "topbar-right" }, statusSlot, stackToggleBtn, outputToggleBtn);
  const topbar = h("header", { class: "topbar" }, topbarLeft, topbarRight);

  const sidebarTop = h(
    "div",
    { class: "sidebar-top" },
    h("div", { class: "sidebar-brand" }, h("img", { src: "/logo.png", alt: "", class: "logo" }), h("span", { class: "sidebar-brand-text" }, "SANDMAN")),
    collapseBtn,
  );
  const sidebar = h("aside", { class: "sidebar" }, sidebarTop, sidebarNav, sidebarFooter);
  const workspaceCol = h("div", { class: "workspace-col" }, topbar, workspaceBody, stackDrawer);
  shell.append(sidebar, workspaceCol);

  const relabel = () => {
    const colLabel = t(collapsed ? "nav.expandSidebar" : "nav.collapseSidebar");
    collapseBtn.setAttribute("aria-label", colLabel);
    collapseBtn.title = colLabel;
    sidebarNav.setAttribute("aria-label", t("nav.mainNavigation"));
    drawerHeadTitle.textContent = t("topbar.stackOutput");
    drawerCloseBtn.setAttribute("aria-label", t("common.close"));
    setDrawer(drawerOpen);

    clear(
      topbarLeft,
      h("span", { class: "topbar-project" }, project.name),
      badge(t(`mode.${project.mode}`), project.mode === "local" ? "info" : "neutral"),
    );

    clear(
      sidebarNav,
      ...NAV_GROUPS.map((group) =>
        h(
          "div",
          { class: "nav-group" },
          h("div", { class: "nav-group-label" }, t(group.labelKey)),
          ...group.items.map((item) => {
            const label = t(item.key);
            return h(
              "button",
              {
                type: "button",
                class: "nav-item",
                "data-tab": item.id,
                title: `${label} (${modSymbol}${item.shortcut})`,
                onclick: () => void select(item.id),
              },
              icon(item.icon),
              h("span", { class: "nav-label" }, label),
              h("span", { class: "shortcut" }, `${modSymbol}${item.shortcut}`),
            );
          }),
        ),
      ),
    );

    clear(
      sidebarFooter,
      h(
        "button",
        { type: "button", class: "nav-item", "data-tab": "Keys", title: t("common.keys"), onclick: () => void select("Keys") },
        icon("keys"),
        h("span", { class: "nav-label" }, t("common.keys")),
      ),
      h(
        "button",
        { type: "button", class: "nav-item", "data-tab": "Settings", title: t("common.settings"), onclick: () => void select("Settings") },
        icon("settings"),
        h("span", { class: "nav-label" }, t("common.settings")),
      ),
      h(
        "button",
        {
          type: "button",
          class: "nav-item",
          title: t("header.switchProject"),
          onclick: async () => { if (await confirmClose()) { teardown(); leave(); } },
        },
        icon("switch"),
        h("span", { class: "nav-label" }, t("header.switchProject")),
      ),
    );

    syncActiveNav();
    clear(
      missingSlot,
      missing.length
        ? h(
          "div",
          { class: "alert alert-warn", role: "alert" },
          icon("findings"),
          h("div", { class: "alert-body" }, t(missing.length > 1 ? "project.missingMany" : "project.missingOne", { names: missing.join(", ") })),
        )
        : null,
    );
    updateStackControls();
  };

  ctx.onLanguage = relabel;
  clear(root, shell);
  relabel();

  if (local) {
    const names = project.managed ? ["docker", "sh"] : project.cliCommand ? ["make", "docker"] : ["make", "docker", "uv"];
    missing = await cmd<string[]>("missing_tools", { names }).catch(() => []);
    if (missing.length) relabel();
  }
  await refresh();
  if (project.managed) void checkManaged();
  await select(tab);
}
